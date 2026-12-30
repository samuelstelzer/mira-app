import { test, expect, type Page, type Browser } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { once } from "node:events";
import { execFileSync, spawn } from "node:child_process";

const sam = "Sam.a+Table@example.test",
  jo = "Jo@example.test",
  original = "Café at the table ",
  next = " Café sous la lune ";
const path = "/api/password",
  session = "/api/session";
const project = process.env.MIRA_TEST_PROJECT,
  clock = process.env.MIRA_TEST_CLOCK;
if (
  !clock ||
  !project ||
  !/^mira-app-test-[a-f0-9]{32}$/.test(project) ||
  process.env.MIRA_TEST_CASE !== "password"
)
  throw Error("Missing isolated password fixture");
const psql = [
  "compose",
  "--env-file",
  ".env.example",
  "-f",
  "compose.yaml",
  "-p",
  String(project),
  "exec",
  "-T",
  "db",
  "sh",
  "/migrator-psql.sh",
  "-qAt",
  "-c",
  "SET ROLE mira_owner",
];
function sql(statement: string) {
  return execFileSync("docker", [...psql, "-c", statement], {
    cwd: "..",
    encoding: "utf8",
  }).trim();
}
function at(seconds: number) {
  writeFileSync(String(clock), String(Date.UTC(2026, 11, 30) + seconds * 1000));
}
test.beforeEach(() => {
  at(0);
  sql(`TRUNCATE app.sign_in_sessions,app.sign_in_failures;
 UPDATE app.accounts SET suspended=false WHERE email='${jo}';
 UPDATE app.accounts SET suspended=false,password_hash=(SELECT password_hash FROM app.accounts WHERE email='${jo}') WHERE email='${sam}';
 DROP TRIGGER IF EXISTS fail_change ON app.sign_in_sessions;`);
});
const state = async (page: Page) =>
  (await page.request.get(session)).json() as Promise<{
    authenticated: boolean;
    signOutId: string;
    returnFrom: string | null;
    remainingMs: number;
  }>;
async function login(page: Page, password = original, email = sam) {
  await page.goto("/");
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.locator("input[name=password]").press("Enter");
  await expect(
    page.getByRole("heading", { name: "Noch keine Figur" }),
  ).toBeVisible();
  return (await state(page)).signOutId;
}
async function independent(
  browser: Browser,
  password: string,
  expected: number,
) {
  const p = await browser.newPage({ locale: "de-DE" });
  try {
    await p.goto("/");
    await expect(p.getByLabel("E-Mail-Adresse")).toBeVisible();
    expect((await signIn(p, password)).status()).toBe(expected);
  } finally {
    await p.close();
  }
}
function signIn(p: Page, password: string) {
  return p.request.post(session, {
    headers: { origin: new URL(p.url()).origin, "X-Mira-Request": "sign-in" },
    data: { email: sam, password },
  });
}
function change(
  p: Page,
  id: string,
  newPassword = next,
  currentPassword = original,
) {
  return p.request.post(path, {
    headers: {
      origin: new URL(p.url()).origin,
      "X-Mira-Request": "change-password",
      "X-Mira-Session": id,
    },
    data: { currentPassword, newPassword },
  });
}
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const current = (page: Page) => page.locator("[name=currentPassword]");
const replacement = (page: Page) => page.locator("[name=newPassword]");
async function fill(page: Page, value = next, old = original) {
  await current(page).fill(old);
  await replacement(page).fill(value);
}
const other = (browser: Browser) =>
  browser.newPage({ locale: "de-DE", hasTouch: true });
const saved = () =>
  sql(
    `SELECT md5(password_hash),split_part(password_hash,'$',2) FROM app.accounts WHERE email='${sam}'`,
  );
test("K1 cancel by touch and change once by keyboard across tabs", async ({
  page,
  browser,
}, info) => {
  const phone = await other(browser);
  const id = await login(page);
  await login(phone);
  const peer = await page.context().newPage();
  await peer.goto("/");
  await expect(button(peer, "Passwort ändern")).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  await button(page, "Passwort ändern").tap();
  await expect(page.getByText(/Ungesendete Eingaben/)).toContainText(
    "Gespeicherte Änderungen",
  );
  await expect(page.getByText(/8 bis 128/)).toBeVisible();
  await page.screenshot({
    path: info.outputPath("change-de.png"),
    fullPage: true,
  });
  await fill(page);
  await button(page, "Abbrechen").tap();
  expect((await state(phone)).authenticated).toBe(true);
  await button(page, "English").click();
  await button(page, "Change password").press("Enter");
  await expect(current(page)).toBeFocused();
  await expect(current(page)).toHaveValue("");
  await expect(replacement(page)).toHaveValue("");
  await expect(current(page)).toHaveAttribute(
    "autocomplete",
    "current-password",
  );
  await expect(replacement(page)).toHaveAttribute(
    "autocomplete",
    "new-password",
  );
  await page.setViewportSize({ width: 1280, height: 940 });
  await page.getByRole("switch").click();
  await page.screenshot({
    path: info.outputPath("change-en.png"),
    fullPage: true,
  });
  await current(page).fill("Cafe\u0301 at the table ");
  await current(page).press("Tab");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.evaluate((value) => navigator.clipboard.writeText(value), next);
  await replacement(page).press("Control+v");
  let count = 0;
  let release = () => {};
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**" + path, async (route) => {
    count++;
    await wait;
    await route.continue();
  });
  const before = saved();
  await replacement(page).press("Enter");
  await expect(button(page, "Saving…")).toBeDisabled();
  await page
    .locator("form")
    .evaluate((form) => (form as HTMLFormElement).requestSubmit());
  release();
  await expect(page.getByText(/Password changed/)).toBeVisible();
  expect(count).toBe(1);
  expect((await state(peer)).signOutId).toBe(id);
  expect((await state(page)).remainingMs).toBe(14400000);
  expect((await state(phone)).authenticated).toBe(false);
  const after = saved();
  expect(after.split("|")[1] !== before.split("|")[1]).toBe(true);
  await independent(browser, original, 401);
  await independent(browser, next.trimEnd(), 401);
  await independent(browser, next.normalize("NFD"), 200);
  await phone.close();
});
test("K2 shares the pause across devices without extending it", async ({
  page,
  browser,
}) => {
  const peer = await other(browser);
  const id = await login(page),
    second = await login(peer);
  for (const wrong of [
    "",
    original.toLowerCase(),
    original.trimEnd(),
    "wrong",
  ]) {
    expect(await (await change(peer, second, next, wrong)).json()).toEqual({
      kind: "incorrect",
    });
  }
  await button(page, "Passwort ändern").click();
  await fill(page, next, "wrong");
  await replacement(page).press("Enter");
  await expect(page.getByRole("timer")).toContainText(/15:00|14:5/);
  at(300);
  expect((await change(peer, second)).headers()["retry-after"]).toBe("600");
  expect((await state(page)).signOutId).toBe(id);
  expect((await state(peer)).signOutId).toBe(second);
  at(900);
  expect(await (await change(peer, second)).json()).toEqual({
    kind: "changed",
  });
  await peer.close();
});
test("K2 applies the sign-in source limit across different accounts", async ({
  page,
  browser,
}) => {
  const peer = await other(browser);
  const id = await login(page),
    second = await login(peer, original, jo);
  // Populate only the direct peer bucket used by both accounts, then cross the threshold via HTTP.
  const bucket = "encode(sha256(convert_to('source:127.0.0.1','UTF8')),'hex')";
  sql(
    `INSERT INTO app.sign_in_failures(bucket,failures) VALUES (${bucket},array_fill(${Date.UTC(2026, 11, 30)}::bigint,ARRAY[29]))`,
  );
  expect((await change(page, id, next, "invalid")).status()).toBe(429);
  at(90);
  expect((await change(peer, second)).headers()["retry-after"]).toBe("810");
  expect((await state(peer)).signOutId).toBe(second);
  await peer.close();
});
test("K3 rejects invalid choices and accepts both boundaries", async ({
  page,
  browser,
}) => {
  const peer = await other(browser);
  const id = await login(page),
    second = await login(peer);
  const before = saved();
  for (const [value, kind] of [
    [original.normalize("NFD"), "unchanged"],
    ["1234567", "length"],
    ["🌕".repeat(129), "length"],
    ["PASSWORD", "blocked"],
  ]) {
    expect(await (await change(page, id, value)).json()).toEqual({ kind });
  }
  expect(saved() === before).toBe(true);
  expect((await state(peer)).signOutId).toBe(second);
  expect(await (await change(page, id, "Waldpfad")).json()).toEqual({
    kind: "changed",
  });
  await independent(browser, "Waldpfad", 200);
  const long = "🌕".repeat(128);
  expect(await (await change(page, id, long, "Waldpfad")).json()).toEqual({
    kind: "changed",
  });
  await independent(browser, long, 200);
  await peer.close();
});
test("K4 rejects a stale binding, sign-out, expiry, suspension and attempted retargeting", async ({
  page,
}) => {
  const id = await login(page);
  const before = saved();
  const url = new URL(page.url()).origin;
  const headers = {
    origin: url,
    "X-Mira-Request": "change-password",
    "X-Mira-Session": id,
  };
  const data = { currentPassword: original, newPassword: next };
  expect(
    (
      await page.request.post(path, { headers, data: { ...data, email: jo } })
    ).status(),
  ).toBe(400);
  expect(
    (
      await page.request.post(path, {
        headers: { ...headers, origin: "https://other.example.test" },
        data,
      })
    ).status(),
  ).toBe(403);
  expect((await change(page, "a".repeat(64))).status()).toBe(401);
  at(14400);
  expect((await change(page, id)).status()).toBe(401);
  at(0);
  await button(page, "Diesen Browser abmelden").click();
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  expect((await change(page, id)).status()).toBe(401);
  const joId = await login(page, original, jo);
  expect((await change(page, id)).status()).toBe(401);
  expect((await state(page)).signOutId).toBe(joId);
  sql(`UPDATE app.accounts SET suspended=true WHERE email='${jo}'`);
  expect((await change(page, joId)).status()).toBe(401);
  expect(saved() === before).toBe(true);
  expect(
    sql(
      `SELECT count(DISTINCT password_hash) FROM app.accounts WHERE email IN ('${sam}','${jo}')`,
    ),
  ).toBe("1");
  sql(`UPDATE app.accounts SET suspended=false WHERE email='${jo}'`);
});
test("K5 exactly one change wins over a concurrent change and old sign-in", async ({
  page,
  browser,
}) => {
  const phone = await other(browser),
    third = await other(browser),
    otherAccount = await other(browser);
  const id = await login(page),
    second = await login(phone),
    joId = await login(otherAccount, original, jo);
  await third.goto("/");
  await expect(third.getByLabel("E-Mail-Adresse")).toBeVisible();
  at(1200);
  const deadlines = () =>
    sql(
      `SELECT signed_in_at,last_active_at FROM app.sign_in_sessions s JOIN app.accounts a ON a.id=s.account_id WHERE a.email='${sam}' AND last_active_at <> '-infinity' LIMIT 1`,
    );
  const before = deadlines();
  const alternative = "blue meadows";
  const [one, two, old] = await Promise.all([
    change(page, id),
    change(phone, second, alternative),
    signIn(third, original),
  ]);
  expect([one.status(), two.status()].sort()).toEqual([200, 401]);
  expect([200, 401]).toContain(old.status());
  expect((await state(third)).authenticated).toBe(false);
  const [winner, loser, yes, no] = one.ok()
    ? ([page, phone, next, alternative] as const)
    : ([phone, page, alternative, next] as const);
  expect((await state(winner)).remainingMs).toBe(13200000);
  expect(deadlines()).toBe(before);
  expect((await state(loser)).authenticated).toBe(false);
  expect((await change(loser, one.ok() ? second : id)).status()).toBe(401);
  expect((await state(otherAccount)).signOutId).toBe(joId);
  expect(
    sql(
      `SELECT count(*) FROM app.sign_in_sessions s JOIN app.accounts a ON a.id=s.account_id WHERE a.email='${sam}' AND last_active_at <> '-infinity'`,
    ),
  ).toBe("1");
  await independent(browser, original, 401);
  await independent(browser, no, 401);
  await independent(browser, yes, 200);
  await Promise.all([phone.close(), third.close(), otherAccount.close()]);
});
test("K6 rolls back the replacement if peer revocation fails", async ({
  page,
  browser,
}) => {
  const peer = await other(browser);
  const id = await login(page),
    second = await login(peer);
  const before = saved();
  sql(`CREATE OR REPLACE FUNCTION app.fail_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture'; END $$;
 CREATE TRIGGER fail_change BEFORE UPDATE ON app.sign_in_sessions FOR EACH ROW WHEN (NEW.last_active_at='-infinity') EXECUTE FUNCTION app.fail_change()`);
  try {
    await button(page, "Passwort ändern").click();
    await fill(page);
    await replacement(page).press("Enter");
    await expect(page.getByRole("alert")).toContainText(
      "Bei diesem Versuch wurde nichts geändert",
    );
    expect(saved() === before).toBe(true);
    expect((await state(page)).signOutId).toBe(id);
    expect((await state(peer)).signOutId).toBe(second);
    await independent(browser, original, 200);
    await expect(current(page)).toHaveValue("");
    await expect(replacement(page)).toHaveValue("");
    sql("DROP TRIGGER fail_change ON app.sign_in_sessions");
    await fill(page);
    await replacement(page).press("Enter");
    await expect(page.getByText(/Passwort geändert/)).toBeVisible();
    expect(saved() !== before).toBe(true);
    expect((await state(peer)).authenticated).toBe(false);
  } finally {
    sql(
      "DROP TRIGGER IF EXISTS fail_change ON app.sign_in_sessions; DROP FUNCTION app.fail_change()",
    );
    await peer.close();
  }
});
for (const delivered of [false, true])
  test(
    "K6 / recovery K1 K2 missing confirmation after delivery " + delivered,
    async ({ page, browser, context }, info) => {
      const peer = await other(browser);
      const id = await login(page);
      await login(peer);
      const before = saved();
      const tab = await context.newPage();
      await tab.goto("/");
      await expect(button(tab, "Passwort ändern")).toBeVisible();
      let posts = 0,
        checked = 0;
      const observations: string[] = [];
      page.on("console", (msg) => observations.push(msg.text()));
      page.on("request", (r) => {
        observations.push(r.url());
        if (r.url().endsWith(session) && r.method() === "GET") checked++;
      });
      await context.route("**" + path, async (route) => {
        posts++;
        if (delivered)
          expect(await (await route.fetch()).json()).toEqual({
            kind: "changed",
          });
        await route.abort();
      });
      await page.route("**" + session, (route) => route.abort(), { times: 1 });
      await page.setViewportSize({ width: 340, height: 780 });
      await button(page, "Passwort ändern").tap();
      await fill(page);
      await replacement(page).press("Enter");
      await expect(page.getByRole("alert")).toContainText("unklar");
      await expect(current(page)).toBeDisabled();
      await expect(button(page, "Zugang erneut prüfen")).toBeEnabled();
      await page.screenshot({
        path: info.outputPath("uncertain-de.png"),
        fullPage: true,
      });
      await button(page, "Zugang erneut prüfen").tap();
      await expect(current(page)).toBeEnabled();
      await expect(current(page)).toHaveValue("");
      await expect(replacement(page)).toHaveValue("");
      expect(checked).toBeGreaterThanOrEqual(2);
      await expect(page.getByRole("alert")).toContainText(
        "in einem anderen Browser",
      );
      await button(page, "English").press("Enter");
      await page.getByRole("switch").press("Space");
      await page.setViewportSize({ width: 1280, height: 940 });
      await expect(page.getByRole("alert")).toContainText("another browser");
      await page.screenshot({
        path: info.outputPath("uncertain-en.png"),
        fullPage: true,
      });
      expect((await state(tab)).signOutId).toBe(id);
      expect(saved() !== before).toBe(delivered);
      await context.setOffline(true);
      const check = page.waitForResponse("**" + session);
      await context.setOffline(false);
      await check;
      await page.reload();
      await expect(page.getByRole("alert")).toContainText("unklar");
      expect(posts).toBe(1);
      observations.push(
        await page.evaluate(async () =>
          JSON.stringify([
            localStorage,
            sessionStorage,
            history.state,
            await caches.keys(),
          ]),
        ),
      );
      expect(
        observations.some((v) => v.includes(original) || v.includes(next)),
      ).toBe(false);
      expect((await state(peer)).authenticated).toBe(!delivered);
      await independent(browser, delivered ? original : next, 401);
      await independent(browser, delivered ? next : original, 200);
      await expect(page.getByRole("alert")).toContainText("unklar");
      expect(posts).toBe(1);
      await peer.close();
    },
  );

test("recovery K1 never starts or queues an offline change", async ({
  page,
  context,
}) => {
  const id = await login(page);
  const before = saved();
  let posts = 0;
  context.on("request", (r) => {
    if (r.url().endsWith(path)) posts++;
  });
  await button(page, "Passwort ändern").tap();
  await fill(page);
  await context.setOffline(true);
  await button(page, "Neues Passwort speichern").tap();
  await expect(page.getByRole("alert")).toContainText("nichts gesendet");
  await expect(current(page)).toHaveValue("");
  await expect(replacement(page)).toHaveValue("");
  const checked = page.waitForResponse("**" + session);
  await context.setOffline(false);
  await checked;
  await page.reload();
  await button(page, "Passwort ändern").click();
  await expect(current(page)).toHaveValue("");
  await expect(replacement(page)).toHaveValue("");
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(posts).toBe(0);
  expect((await state(page)).signOutId).toBe(id);
  expect(saved() === before).toBe(true);
});

async function openPeer(page: Page) {
  const peer = await page.context().newPage();
  await peer.goto("/");
  await expect(button(peer, "Passwort ändern")).toBeVisible();
  return peer;
}

test("recovery K3 clears both fields across expiry and verified return", async ({
  page,
}) => {
  await page.clock.install();
  const id = await login(page);
  const peer = await openPeer(page);
  const before = saved();
  for (const tab of [page, peer]) {
    await button(tab, "Passwort ändern").click();
    await fill(tab);
  }
  at(14400);
  await page.clock.fastForward(14400000);
  for (const tab of [page, peer]) {
    await expect(button(tab, "Zur Anmeldung")).toBeVisible();
    await expect(tab.locator("input[type=password]")).toHaveCount(0);
  }
  await button(page, "Zur Anmeldung").click();
  await page.getByLabel("E-Mail-Adresse").fill(sam);
  await page.locator("[name=password]").fill(original);
  await button(page, "Anmelden").click();
  await button(page, "Passwort ändern").click();
  expect((await state(page)).returnFrom).toBe(id);
  await expect(current(page)).toHaveValue("");
  await expect(replacement(page)).toHaveValue("");
  expect(saved() === before).toBe(true);
});

async function holdPasswordReply(page: Page, kind: "incorrect" | "changed") {
  let release!: () => void, captured!: () => void, delivered!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  const received = new Promise<void>((resolve) => {
    captured = resolve;
  });
  const done = new Promise<void>((resolve) => {
    delivered = resolve;
  });
  await page.route(
    "**" + path,
    async (route) => {
      const response = await route.fetch();
      expect(await response.json()).toEqual({ kind });
      captured();
      await wait;
      await route.fulfill({ response });
      delivered();
    },
    { times: 1 },
  );
  await button(page, "Passwort ändern").click();
  await fill(page, next, kind === "incorrect" ? "wrong" : original);
  await replacement(page).press("Enter");
  await received;
  return () => {
    release();
    return done;
  };
}

test("recovery K2 clears the peer warning on confirmed rejection", async ({
  page,
}) => {
  await login(page);
  const peer = await openPeer(page);
  const deliver = await holdPasswordReply(page, "incorrect");
  await button(peer, "Passwort ändern").click();
  await expect(peer.getByRole("alert")).toContainText("unklar");
  await deliver();
  await expect(page.getByRole("alert")).toContainText("falsch");
  await expect(peer.getByRole("alert")).toHaveCount(0);
  await button(peer, "Abbrechen").click();
  await button(peer, "Passwort ändern").click();
  await expect(peer.getByRole("alert")).toHaveCount(0);
});

test("recovery K3 rejects Sam’s old request and discards a late reply after Jo signs in", async ({
  page,
}) => {
  const id = await login(page);
  const peer = await openPeer(page);
  const before = saved();
  const deliver = await holdPasswordReply(page, "incorrect");
  await button(page, "Diesen Browser abmelden").click();
  await expect(button(page, "Trotzdem abmelden")).toBeVisible();
  at(14400);
  const joId = await login(peer, original, jo);
  await button(peer, "Passwort ändern").click();
  await fill(peer);
  await expect(button(page, "Trotzdem abmelden")).toHaveCount(0);
  await expect(button(page, "Passwort ändern")).toBeVisible();
  await expect(current(page)).toHaveCount(0);
  await deliver();
  expect((await change(page, id)).status()).toBe(401);
  expect((await state(page)).signOutId).toBe(joId);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText(/Passwort geändert/)).toHaveCount(0);
  expect((await replacement(peer).inputValue()) === next).toBe(true);
  await button(peer, "Abbrechen").click();
  await page.reload();
  for (const tab of [page, peer]) {
    await expect(button(tab, "Passwort ändern")).toBeVisible();
    await expect(tab.getByRole("alert")).toHaveCount(0);
    await expect(tab.getByText(/Passwort geändert/)).toHaveCount(0);
  }
  expect(saved() === before).toBe(true);
  expect(
    sql(
      `SELECT count(DISTINCT password_hash) FROM app.accounts WHERE email IN ('${sam}','${jo}')`,
    ),
  ).toBe("1");
});

test("recovery K4 warns for a peer form, preserves it on cancel and locks both tabs offline", async ({
  page,
  context,
}) => {
  const id = await login(page);
  const peer = await openPeer(page);
  await button(peer, "Passwort ändern").tap();
  await fill(peer);
  for (const tab of [page, peer]) {
    await button(tab, "Diesen Browser abmelden").click();
    await expect(tab.getByRole("alert")).toContainText("in allen Tabs");
    await button(tab, "Abbrechen").click();
    expect((await current(peer).inputValue()) === original).toBe(true);
    expect((await replacement(peer).inputValue()) === next).toBe(true);
  }
  const deliver = await holdPasswordReply(page, "changed");
  await button(page, "Diesen Browser abmelden").click();
  await context.setOffline(true);
  await button(page, "Trotzdem abmelden").click();
  async function locked(tab: Page) {
    await expect(
      tab.getByRole("heading", { name: "Browser gesperrt" }),
    ).toBeVisible();
    await expect(tab.locator("input")).toHaveCount(0);
    await expect(tab.getByText(/Passwort geändert/)).toHaveCount(0);
  }
  await locked(page);
  await locked(peer);
  await deliver();
  await locked(page);
  await context.route("**/api/**", (route) => route.abort());
  await context.setOffline(false);
  await page.reload();
  await locked(page);
  await locked(peer);
  expect((await state(page)).signOutId).toBe(id);
  await context.unroute("**/api/**");
  const confirmation = page.waitForResponse(
    (r) => r.request().method() === "DELETE" && r.status() === 204,
  );
  await button(page, "Abmeldung erneut versuchen").click();
  expect((await confirmation).request().headers()["x-mira-sign-out"]).toBe(id);
  for (const tab of [page, peer])
    await expect(tab.getByLabel("E-Mail-Adresse")).toBeVisible();
  expect((await state(page)).authenticated).toBe(false);
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.startsWith("mira:personal:")),
    ),
  ).toBe(false);
});

for (const failed of [false, true])
  test(
    "K4 revocation clears work across tabs, cache failure " + failed,
    async ({ page, browser }) => {
      const id = await login(page);
      const context = await browser.newContext({ locale: "de-DE" });
      const phone = await context.newPage();
      const phoneId = await login(phone);
      const peer = await phone.context().newPage();
      await peer.goto("/");
      for (const tab of [phone, peer]) {
        await button(tab, "Passwort ändern").click();
        await fill(tab);
      }
      await phone.evaluate(async (id) => {
        const prefix = "mira:personal:" + id + ":";
        localStorage.setItem(prefix + "draft:test", "synthetic");
        await caches.open(prefix + "responses");
      }, phoneId);
      expect(await (await change(page, id)).json()).toEqual({
        kind: "changed",
      });
      if (failed)
        await phone.evaluate(() => {
          const list = caches.keys.bind(caches);
          caches.keys = async () => {
            caches.keys = list;
            throw Error("Unavailable");
          };
        });
      await replacement(phone).press("Enter");
      for (const tab of [phone, peer])
        await expect(
          tab.locator("input[type=password][name=newPassword]"),
        ).toHaveCount(0);
      if (failed) {
        await expect(phone.getByRole("alert")).toContainText("Browserspeicher");
        await button(phone, "Anmeldung erneut prüfen").click();
        await expect(phone.getByLabel("E-Mail-Adresse")).toBeVisible();
      }
      await expect
        .poll(() =>
          peer.evaluate(async () =>
            [...Object.keys(localStorage), ...(await caches.keys())].filter(
              (k) => k.startsWith("mira:personal:"),
            ),
          ),
        )
        .toEqual([]);
      await context.close();
    },
  );

test("K5 rolls back if the initiating deadline passes while revoking a locked peer", async ({
  page,
  browser,
}) => {
  const phone = await other(browser);
  const id = await login(page),
    peer = await login(phone);
  const before = saved();
  const lock = spawn("docker", [...psql, "-f", "-"], { cwd: ".." });
  const closed = once(lock, "close");
  const held = new Promise<void>((resolve) =>
    lock.stdout.once("data", () => resolve()),
  );
  let pending: ReturnType<typeof change> | undefined;
  try {
    lock.stdin
      .write(`BEGIN; SET LOCAL idle_in_transaction_session_timeout='25s';
 SELECT 1 FROM app.sign_in_sessions WHERE encode(sha256(convert_to('sign-out:'||session_digest,'UTF8')),'hex')='${peer}' FOR UPDATE;\n`);
    await held;
    at(14390);
    pending = change(page, id);
    await expect
      .poll(() =>
        sql(
          "SELECT EXISTS(SELECT FROM pg_locks waiter JOIN pg_locks writer USING(pid) WHERE NOT waiter.granted AND waiter.locktype='transactionid' AND writer.relation='app.sign_in_sessions'::regclass AND writer.mode='RowExclusiveLock')",
        ),
      )
      .toBe("t");
    at(14400);
  } finally {
    lock.stdin.end("ROLLBACK;\n");
    expect((await closed)[0]).toBe(0);
    await phone.close();
  }
  expect((await pending).status()).toBe(401);
  expect(saved() === before).toBe(true);
  expect(
    sql(
      "SELECT count(*) FROM app.sign_in_sessions WHERE last_active_at <> '-infinity'",
    ),
  ).toBe("2");
});
