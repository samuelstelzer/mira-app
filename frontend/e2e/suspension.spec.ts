import { test as base, expect, type Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { execFile, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { createConnection, createServer } from "node:net";
import { once } from "node:events";

const sam = "Sam.a+Table@example.test",
  jo = "Jo@example.test",
  empty = "Empty@example.test";
const password = "Café at the table ";
const start = Date.UTC(2026, 11, 29, 17);
const {
  MIRA_TEST_PROJECT: project,
  MIRA_TEST_CLOCK: clock,
  MIRA_TEST_OPERATOR: operator,
  MIRA_DB_PORT: port,
  MIRA_TEST_NERA: nera,
} = process.env;
if (
  !project ||
  !/^mira-app-test-[a-f0-9]{32}$/.test(project) ||
  !clock ||
  !operator ||
  !port ||
  !nera
)
  throw Error("Missing isolated suspension fixture");
const db = [
  "compose",
  "--env-file",
  ".env.example",
  "-f",
  "compose.yaml",
  "-p",
  project,
  "exec",
  "-T",
  "db",
  "sh",
  "/migrator-psql.sh",
  "-qAt",
];
type Query = (statement: string) => Promise<string>;
// Poll through one independent psql session so the browser request can
// progress while we observe both transactions waiting on the same lock.
const test = base.extend<{}, { sql: Query }>({
  sql: [
    async ({}, use) => {
      const shell = spawn("docker", db, { cwd: ".." });
      const closed = once(shell, "close");
      const lines = createInterface({ input: shell.stdout })[
        Symbol.asyncIterator
      ]();
      const sql: Query = async (statement) => {
        shell.stdin.write(statement + ";\n\\echo query_done\n");
        const rows: string[] = [];
        for (;;) {
          const line = await lines.next();
          if (line.done) throw Error("Isolated psql session ended");
          if (line.value === "query_done") return rows.join("\n");
          rows.push(line.value);
        }
      };
      try {
        await sql("SET ROLE mira_owner");
        await use(sql);
      } finally {
        shell.stdin.end();
        await closed;
      }
    },
    { scope: "worker" },
  ],
});
function run(email: string, args: string[], dbPort = port) {
  return promisify(execFile)(
    process.execPath,
    ["backend/app/account-access.ts", ...args],
    {
      cwd: "..",
      env: {
        ...process.env,
        MIRA_DB_PASSWORD: "",
        MIRA_TEST_OPERATOR: "",
        MIRA_DB_MIGRATOR_PASSWORD: operator,
        MIRA_ACCOUNT_EMAIL: email,
        MIRA_DB_PORT: dbPort,
      },
      timeout: 15000,
    },
  );
}
async function inspect(email: string, state = "aktiv") {
  const { stdout, stderr } = await run(email, ["inspect"]);
  expect(stderr).toBe("");
  const [address, id, version, status, ...rest] = stdout.trim().split(" ");
  expect([address, status, ...rest]).toEqual([
    email.trim().replace("@EXAMPLE.test", "@example.test"),
    state,
  ]);
  expect(id).toMatch(/^[a-f0-9-]{36}$/);
  expect(version).toMatch(/^\d+$/);
  return [id, version] as [string, string];
}
async function session(page: Page) {
  return (await (await page.request.get("/api/session")).json()).signOutId;
}
function attempt(page: Page, email = sam, secret = password) {
  return page.request.post("/api/session", {
    headers: {
      origin: new URL(page.url()).origin,
      "X-Mira-Request": "sign-in",
    },
    data: { email, password: secret },
  });
}
async function login(page: Page, email = sam, name = "Nera") {
  await page.goto("/");
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  return session(page);
}
test.beforeEach(async ({ sql }) => {
  writeFileSync(String(clock), String(start));
  await sql("TRUNCATE app.sign_in_failures, app.sign_in_sessions");
});

test("rechecks a lost commit reply and reports a disconnected inspection", async () => {
  const target = await inspect(sam);
  // Cut the first connection after PostgreSQL commits but before the CLI sees
  // the result. A fresh inspection must be able to use a second connection.
  let dropped = 0;
  const relay = createServer((client) => {
    const database = createConnection(Number(port), "127.0.0.1");
    client.on("error", () => database.destroy());
    database.on("error", () => client.destroy());
    client.on("close", () => database.destroy());
    client.pipe(database);
    database.on("data", (data: Buffer) => {
      if (dropped === 0 && data.includes("COMMIT\0")) {
        dropped++;
        client.destroy();
      } else client.write(data);
    });
    database.on("end", () => client.end());
  });
  relay.listen(0, "127.0.0.1");
  await once(relay, "listening");
  try {
    const address = relay.address();
    if (!address || typeof address === "string")
      throw Error("Missing test port");
    const via = String(address.port);
    const result = await run(sam, ["suspend", ...target], via);
    expect(dropped).toBe(1);
    expect(result.stdout.trim()).toBe(
      [sam, ...(await inspect(sam, "gesperrt")), "gesperrt"].join(" "),
    );
    dropped = 0;
    await expect(run(sam, ["inspect"], via)).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringMatching(
        /^Zustand ungewiss\. Vor jeder weiteren Änderung mit inspect nachprüfen\.\r?\n$/,
      ),
    });
    expect(dropped).toBe(1);
  } finally {
    relay.close();
    await run(sam, ["restore", ...(await inspect(sam, "gesperrt"))]);
  }
});

for (const first of ["suspension", "sign-in"]) {
  test(`serializes a verified password with suspension when ${first} wins`, async ({
    page,
    sql,
  }) => {
    const target = await inspect(sam);
    await page.goto("/");
    await page.getByLabel("E-Mail-Adresse").waitFor();
    // Hold the final account lock until both transactions are queued in order.
    await sql(
      `BEGIN; SELECT pg_advisory_xact_lock(hashtextextended('${target[0]}',1))`,
    );
    const locks = () =>
      sql(
        "SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND NOT granted",
      );
    let holding = true;
    try {
      const suspend = () => run(sam, ["suspend", ...target]);
      let suspended = first === "suspension" ? suspend() : undefined;
      let pending = first === "sign-in" ? attempt(page) : undefined;
      await expect.poll(locks).toBe("1");
      suspended ??= suspend();
      pending ??= attempt(page);
      await expect.poll(locks).toBe("2");
      await sql("COMMIT");
      holding = false;
      await suspended;
      const result = await pending;
      expect(await session(page)).toBeUndefined();
      if (first === "sign-in") {
        expect(result.status()).toBe(200);
        expect(
          await sql(
            `SELECT last_active_at='-infinity' FROM app.sign_in_sessions WHERE account_id='${target[0]}'`,
          ),
        ).toBe("t");
        return;
      }
      expect(result.status()).toBe(401);
      expect(await result.json()).toEqual({ code: "invalid_credentials" });
      for (let i = 0; i < 3; i++)
        expect((await attempt(page)).status()).toBe(401);
      expect((await attempt(page)).status()).toBe(429);
    } finally {
      if (holding) await sql("ROLLBACK");
      await run(sam, ["restore", ...(await inspect(sam, "gesperrt"))]);
    }
  });
}

test("keeps an empty account empty across suspension", async ({ page }) => {
  const first = await login(page, empty, "Noch keine Figur");
  await run(empty, ["suspend", ...(await inspect(empty))]);
  expect(await session(page)).toBeUndefined();
  await run(empty, ["restore", ...(await inspect(empty, "gesperrt"))]);
  expect(await session(page)).toBeUndefined();
  expect(await login(page, empty, "Noch keine Figur")).not.toBe(first);
});

test("keeps registration separate and applies identical password failures and pauses", async ({
  page,
  baseURL,
  sql,
}) => {
  test.slow(
    true,
    "Starts separate approval and access commands across 15 password attempts",
  );
  const approval = async (action: string) =>
    promisify(execFile)(
      process.execPath,
      ["backend/app/registration-approval.ts", action],
      {
        cwd: "..",
        env: {
          ...process.env,
          MIRA_DB_PASSWORD: "",
          MIRA_TEST_OPERATOR: "",
          MIRA_DB_MIGRATOR_PASSWORD: operator,
          MIRA_REGISTRATION_EMAIL: sam,
        },
      },
    );
  await approval("approve");
  await approval("withdraw");
  await login(page);
  await run(sam, ["suspend", ...(await inspect(sam))]);
  await approval("approve");
  await page.reload();
  await page.getByLabel("E-Mail-Adresse").waitFor();
  expect(await session(page)).toBeUndefined();
  const request = await page.request.post("/api/registration-links", {
    headers: { origin: String(baseURL), "X-Mira-Request": "registration-link" },
    data: { email: sam, language: "de" },
  });
  expect(request.status()).toBe(202);
  expect(await request.json()).toEqual({ accepted: true });
  await sql(`INSERT INTO app.registration_links(token_digest,email,approval_id,issued_at,expires_at,consumed_at)
    SELECT encode(sha256(convert_to('registration:https://127.0.0.1:14173:'||repeat('b',64),'UTF8')),'hex'),
    email,id,'2026-12-29 16:00Z','2026-12-30 16:00Z','2026-12-29 16:01Z' FROM app.registration_approvals WHERE email='${sam}'`);
  await page.goto("/#register=" + "b".repeat(64));
  await expect(page.getByText("Link ungültig")).toBeVisible();
  expect(await session(page)).toBeUndefined();
  const medians: number[] = [];
  for (const [email, secret] of [
    [sam, password],
    [jo, "wrong"],
    ["Missing@example.test", password],
  ] as const) {
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const before = performance.now();
      const response = await attempt(page, email, secret);
      times.push(performance.now() - before);
      expect(response.status()).toBe(i === 4 ? 429 : 401);
      expect(await response.json()).toEqual(
        i === 4
          ? { code: "paused", retryAfterSeconds: 900 }
          : { code: "invalid_credentials" },
      );
    }
    medians.push(Math.round(times.sort((a, b) => a - b)[2] ?? 0));
  }
  console.log("Median milliseconds for suspended, wrong and unknown", medians);
  expect(Math.max(...medians)).toBeLessThan(5 * Math.min(...medians));
  await approval("withdraw");
  await run(sam, ["restore", ...(await inspect(sam, "gesperrt"))]);
  expect((await attempt(page)).status()).toBe(429);
  writeFileSync(String(clock), String(start + 900000));
  await login(page);
  expect(await sql("SELECT count(*) FROM app.registration_links")).toBe("1");
});

test("revokes only the verified account, rolls back failures and rejects stale retries", async ({
  page,
  browser,
  baseURL,
  sql,
}) => {
  test.slow(
    true,
    "Runs each operator decision and inspection in a fresh process",
  );
  const phone = await browser.newPage({
    locale: "de-DE",
    viewport: { width: 360, height: 720 },
    hasTouch: true,
  });
  const other = await browser.newPage({ locale: "de-DE" });
  const desktopId = await login(page);
  const peer = await page.context().newPage();
  await peer.goto("/");
  await expect(peer.getByRole("heading", { name: "Nera" })).toBeVisible();
  const mobileId = await login(phone);
  const otherId = await login(other, jo, "Sora");
  const target = await inspect("  Sam.a+Table@EXAMPLE.test ");
  const otherTarget = await inspect(jo);
  const suspend = ["suspend", ...target];
  for (const [id] of [target, otherTarget]) {
    for (const suspended of [true, false]) {
      const forged = await page.request.patch("/api/accounts/" + id, {
        headers: { origin: String(baseURL), "X-Mira-Session": desktopId },
        data: { suspended },
      });
      expect(forged.status()).toBe(404);
    }
  }
  for (const email of [
    "Shared",
    "Unknown@example.test",
    "sam.a+Table@example.test",
    jo,
  ])
    await expect(run(email, suspend)).rejects.toMatchObject({
      code: 1,
      stdout: "",
    });
  const live = () =>
    sql(
      `SELECT count(*) FROM app.sign_in_sessions WHERE account_id='${target[0]}' AND last_active_at<>'-infinity'`,
    );
  expect(await live()).toBe("2");
  await sql(`CREATE FUNCTION app.stop_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture failure'; END $$;
  CREATE TRIGGER stop_revoke BEFORE UPDATE ON app.sign_in_sessions FOR EACH ROW WHEN (NEW.last_active_at='-infinity') EXECUTE FUNCTION app.stop_change();`);
  await expect(run(sam, suspend)).rejects.toMatchObject({
    code: 1,
    stdout: expect.stringContaining("aktiv"),
  });
  await sql("DROP TRIGGER stop_revoke ON app.sign_in_sessions");
  expect(await inspect(sam)).toEqual(target);
  expect(await session(page)).toBe(desktopId);
  expect(await session(phone)).toBe(mobileId);

  // Discard the first reply. A failed independent read cannot confirm either state.
  await run(sam, suspend);
  await expect(run(sam, ["inspect"], "1")).rejects.toMatchObject({
    code: 1,
    stderr: expect.stringContaining("ungewiss"),
  });
  const blocked = await inspect(sam, "gesperrt");
  expect((await run(sam, suspend)).stdout.trim()).toBe(
    [sam, ...blocked, "gesperrt"].join(" "),
  );
  expect(await live()).toBe("0");
  const denied = async () => {
    for (const [device, id] of [
      [page, desktopId],
      [phone, mobileId],
    ] as const) {
      expect(await session(device)).toBeUndefined();
      const response = await device.request.get("/api/character", {
        headers: { "X-Mira-Session": id, "X-Mira-Character": String(nera) },
      });
      expect(response.status()).toBe(401);
      expect(await response.json()).toEqual({ code: "session_changed" });
    }
  };
  await denied();
  for (const device of [page, phone]) await device.keyboard.press("PageDown");
  for (const tab of [page, peer, phone])
    await expect(tab.locator("body")).not.toContainText("Nera");
  expect(await session(other)).toBe(otherId);
  await other.reload();
  await expect(other.getByRole("heading", { name: "Sora" })).toBeVisible();
  await sql(
    "CREATE TRIGGER stop_restore BEFORE UPDATE ON app.accounts FOR EACH ROW EXECUTE FUNCTION app.stop_change()",
  );
  const restore = ["restore", ...blocked];
  await expect(run(sam, restore)).rejects.toMatchObject({
    code: 1,
    stdout: expect.stringContaining("gesperrt"),
  });
  await sql(
    "DROP TRIGGER stop_restore ON app.accounts; DROP FUNCTION app.stop_change()",
  );
  expect(await inspect(sam, "gesperrt")).toEqual(blocked);
  await run(sam, restore);
  await denied();
  expect(await live()).toBe("0");
  const fresh = await login(page);
  const freshPhone = await login(phone);
  expect(fresh).not.toBe(desktopId);
  expect(freshPhone).not.toBe(mobileId);
  await expect(run(sam, suspend)).rejects.toMatchObject({
    code: 1,
    stdout: expect.stringContaining("aktiv"),
  });
  await run(sam, restore);
  expect(await session(page)).toBe(fresh);
  expect(await session(phone)).toBe(freshPhone);
  expect(await inspect(jo)).toEqual(otherTarget);
  await other.close();
  await phone.close();
});
