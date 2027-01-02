import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { after, before, test } from "node:test";
import { withHealthDatabase } from "./healthDatabase.ts";

const project = "mira-app-test-" + randomUUID().replaceAll("-", "");
const composeEnv = {
  ...process.env,
  MIRA_DB_PORT: "0",
  MIRA_DB_PASSWORD: randomUUID(),
  MIRA_DB_ADMIN_PASSWORD: randomUUID(),
  MIRA_DB_MIGRATOR_PASSWORD: randomUUID(),
  MIRA_DB_IMPORTER_PASSWORD: randomUUID(),
};

function compose(...args: string[]) {
  const result = spawnSync(
    "docker",
    [
      "compose",
      "--env-file",
      ".env.example",
      "-f",
      "compose.yaml",
      "-p",
      project,
      ...args,
    ],
    { env: composeEnv, timeout: 90000, stdio: "ignore" },
  );
  assert.equal(result.status, 0, "Isolated database " + args[0] + " failed");
}

// Observe committed state independently of the connection under test.
function observe(sql: string, asOwner = true) {
  const result = spawnSync(
    "docker",
    [
      "exec",
      project + "-db-1",
      "sh",
      "/migrator-psql.sh",
      "-qAt",
      ...(asOwner ? ["-c", "SET ROLE mira_owner"] : []),
      "-c",
      sql,
    ],
    { encoding: "utf8", timeout: 10000 },
  );
  assert.equal(result.status, 0, "Observer failed");
  return result.stdout.trim();
}

before(() => {
  process.env.MIRA_TEST_PROJECT = project;
  compose("up", "-d", "--wait", "--wait-timeout", "60", "db");
  observe("CREATE TABLE public.health_probe (value int)");
});

after(() => compose("down", "-v"));

test("reports a denied role as setup failure before starting any operation", async () => {
  function membership(sql: string) {
    const result = spawnSync(
      "docker",
      ["exec", project + "-db-1", "sh", "/role-psql.sh", "postgres", "-c", sql],
      { stdio: "ignore", timeout: 10000 },
    );
    assert.equal(result.status, 0, "Could not change isolated test membership");
  }
  membership("REVOKE mira_owner FROM mira_migrator");
  let started = false;
  try {
    await assert.rejects(
      withHealthDatabase(async (run) => {
        started = true;
        await run("SELECT 1");
      }),
      { message: "Health fixture setup failed" },
    );
    assert.equal(started, false);
  } finally {
    membership(
      "GRANT mira_owner TO mira_migrator WITH INHERIT FALSE, SET TRUE",
    );
  }
});

test("rejects timeouts that could disable or exceed the server limit", async () => {
  for (const timeout of [0, -1, 0.1, 20_001, NaN]) {
    await assert.rejects(
      withHealthDatabase(async () => {}, timeout),
      /Invalid health fixture timeout/,
    );
  }
});

test("rolls back a blocked operation on the server before releasing the blocker", async () => {
  const rows = "SELECT value FROM public.health_probe WHERE value IN (21,22)";
  const write =
    "INSERT INTO public.health_probe VALUES (21); SELECT pg_advisory_xact_lock(71); INSERT INTO public.health_probe VALUES (22)";
  let pid = "";
  await withHealthDatabase(async (holder) => {
    const blocker = await holder("SELECT pg_backend_pid()");
    await holder("SELECT pg_advisory_lock(71)");
    await assert.rejects(
      withHealthDatabase(async (run) => {
        pid = await run("SELECT pg_backend_pid()");
        assert.match(pid, /^\d+$/);
        const blocked = run(write);
        try {
          const waiting = `SELECT count(*) FROM pg_stat_activity a
          WHERE a.pid=${pid} AND xact_start IS NOT NULL AND wait_event_type='Lock'
          AND ${blocker}=ANY(pg_blocking_pids(a.pid))
          AND EXISTS (SELECT FROM pg_locks WHERE pid=a.pid AND granted AND locktype='transactionid')
          AND EXISTS (SELECT FROM pg_locks WHERE pid=a.pid AND NOT granted)`;
          const until = Date.now() + 1500;
          while (observe(waiting, false) !== "1") {
            assert.ok(
              Date.now() < until,
              "Server did not observe a blocked writer",
            );
          }
        } catch (error) {
          await blocked.catch(() => {});
          throw error;
        }
        await blocked;
      }, 2500),
      {
        message:
          "Health fixture operation 2: statement cancelled, transaction rolled back",
      },
    );
    assert.equal(
      observe(`SELECT count(*) FROM pg_stat_activity WHERE pid=${pid}`, false),
      "0",
    );
    assert.equal(
      observe(`SELECT count(*) FROM pg_locks WHERE pid=${pid}`),
      "0",
    );
    assert.equal(observe(rows), "");
    assert.equal(await holder("SELECT pg_advisory_unlock(71)"), "t");
  });
  assert.equal(observe(rows), "");
  await withHealthDatabase(async (run) => {
    await run(write);
  });
  assert.equal(observe(rows + " ORDER BY value"), "21\n22");
});

test("refuses a project outside the isolated application fixture", async () => {
  process.env.MIRA_TEST_PROJECT = "manual-project";
  try {
    await assert.rejects(
      withHealthDatabase(async () => {}),
      /Missing isolated health project/,
    );
  } finally {
    process.env.MIRA_TEST_PROJECT = project;
  }
});

test("rejects overlapping operations without mixing their results", async () => {
  await withHealthDatabase(async (run) => {
    const first = run("SELECT 1");
    await assert.rejects(
      run("SELECT 2"),
      /Concurrent health fixture operation/,
    );
    assert.equal(await first, "1");
  });
});

test("keeps the fixture role and returns only committed results across operations", async () => {
  let pid = "";
  await withHealthDatabase(async (run) => {
    pid = await run("SELECT pg_backend_pid()");
    assert.match(pid, /^\d+$/);
    assert.equal(
      await run("SELECT session_user, current_user"),
      "mira_migrator|mira_owner",
    );
    assert.equal(await run("SELECT 1 WHERE false"), "");
    assert.equal(await run("SELECT generate_series(1,2)"), "1\n2");
    assert.equal(await run("SELECT pg_backend_pid()"), pid);
  });
  assert.equal(
    observe("SELECT count(*) FROM pg_stat_activity WHERE pid=" + pid),
    "0",
  );
});

test("identifies a failed operation without exposing its SQL or the server error", async () => {
  await assert.rejects(
    withHealthDatabase(async (run) => {
      await run("INSERT INTO public.health_probe VALUES (11)");
      assert.equal(
        observe("SELECT value FROM public.health_probe WHERE value=11"),
        "11",
      );
      await run(
        "INSERT INTO public.health_probe VALUES (12); SELECT 'private-test-input'::int",
      );
    }),
    (error: Error) => {
      assert.equal(
        error.message,
        "Health fixture operation 2: SQL failed, transaction rolled back",
      );
      assert.doesNotMatch(
        error.stack ?? "",
        /private-test-input|INSERT|SELECT|mira_migrator/,
      );
      assert.equal(error.cause, undefined);
      return true;
    },
  );
  assert.equal(
    observe("SELECT value FROM public.health_probe WHERE value IN (11,12)"),
    "11",
  );
});

test("reports an unconfirmed outcome when the server connection is lost", async () => {
  await assert.rejects(
    withHealthDatabase(async (run) => {
      await run("RESET ROLE; SELECT pg_terminate_backend(pg_backend_pid())");
    }),
    {
      message:
        "Health fixture operation 1: connection lost, commit unconfirmed",
    },
  );
});

test("closes the session when a browser assertion fails", async () => {
  let pid = "";
  const failure = new Error("Browser assertion");
  await assert.rejects(
    withHealthDatabase(async (run) => {
      pid = await run("SELECT pg_backend_pid()");
      throw failure;
    }),
    (error) => error === failure,
  );
  assert.equal(
    observe("SELECT count(*) FROM pg_stat_activity WHERE pid=" + pid),
    "0",
  );
});
