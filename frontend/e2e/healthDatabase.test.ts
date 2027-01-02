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
function observe(sql: string) {
  const result = spawnSync(
    "docker",
    [
      "exec",
      project + "-db-1",
      "sh",
      "/migrator-psql.sh",
      "-qAt",
      "-c",
      "SET ROLE mira_owner",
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
