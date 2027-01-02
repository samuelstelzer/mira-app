import { visibility } from "./visibility";
import { begin, drafts, field, panel } from "./damage";
import { test, expect, type Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";

const sam = "Sam.a+Table@example.test",
  jo = "Jo@example.test",
  many = "Many@example.test";
const hour = 3600000,
  start = Date.UTC(2026, 11, 29, 17);
const activity = "/api/session/activity";
const target = process.env.MIRA_TEST_TARGET;
const clock = process.env.MIRA_TEST_CLOCK;
const project = process.env.MIRA_TEST_PROJECT;
if (
  !clock ||
  !target ||
  !project ||
  !/^mira-app-test-[a-f0-9]{32}$/.test(project)
)
  throw Error("Missing isolated session fixture");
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

async function openWithBlockedInventory(
  peer: Page,
  whileBlocked: () => Promise<void>,
) {
  // Keep the transaction open on stdin until the application is waiting inside its snapshot.
  const lock = spawn("docker", [...psql, "-f", "-"], { cwd: ".." });
  const closed = once(lock, "close");
  const read = peer.waitForResponse("**/api/character");
  const waiting = (condition: string) =>
    expect
      .poll(() =>
        sql(
          `SELECT EXISTS (SELECT FROM pg_locks WHERE relation='app.items'::regclass AND ${condition})`,
        ),
      )
      .toBe("t");
  try {
    lock.stdin.write(
      "BEGIN; SET LOCAL idle_in_transaction_session_timeout='20s'; LOCK app.items IN ACCESS EXCLUSIVE MODE;\n",
    );
    await waiting("mode='AccessExclusiveLock' AND granted");
    await peer.goto("/sheet");
    await waiting("mode='AccessShareLock' AND NOT granted");
    await whileBlocked();
  } finally {
    lock.stdin.end("ROLLBACK;\n");
    expect((await closed)[0]).toBe(0);
  }
  return read;
}
function at(hours: number) {
  writeFileSync(String(clock), String(start + hours * hour));
}
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
async function enter(
  page: Page,
  account = sam,
  password = "Café at the table ",
) {
  await page.getByLabel("E-Mail-Adresse").fill(account);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
}
async function status(page: Page) {
  return (await page.request.get("/api/session")).json() as Promise<{
    authenticated: boolean;
    signOutId: string;
    returnFrom: string | null;
    remainingMs: number;
  }>;
}
async function navigate(page: Page) {
  const done = page.waitForResponse((r) => r.url().endsWith(activity));
  await page.keyboard.press("PageDown");
  return (await done).status();
}
async function open(page: Page, account = sam, name = "Nera", ref?: string) {
  await page.goto(ref ? "/#character=" + ref : "/sheet");
  await enter(page, account);
  await expect(heading(page, name)).toBeVisible();
}
test.beforeEach(() => at(0));

test("shares received navigation but never extends through visibility, retries or offline use", async ({
  page,
  context,
}, info) => {
  await page.clock.install({ time: new Date(start) });
  await open(page);
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await expect(heading(peer, "Nera")).toBeVisible();
  const id = (await status(page)).signOutId;
  at(1.5);
  await page.clock.fastForward(1.5 * hour);
  for (const tab of [page, peer])
    expect(
      Math.abs((await tab.evaluate(() => Date.now())) - start - 1.5 * hour),
    ).toBeLessThan(60000);
  const notice = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const channel = new BroadcastChannel("mira-access");
        channel.onmessage = ({ data }) => {
          if (data.reason === "activity") {
            channel.close();
            resolve(data.deadline - Date.now());
          }
        };
      }),
  );
  expect(await navigate(peer)).toBe(204);
  expect(await notice).toBeGreaterThan(4 * hour - 60000);
  const last = () =>
    sql(
      "SELECT extract(epoch from last_active_at-signed_in_at)::integer FROM app.sign_in_sessions WHERE encode(sha256(convert_to('sign-out:'||session_digest,'UTF8')),'hex')='" +
        id +
        "'",
    );
  expect(last()).toBe("5400");
  at(2);
  await page.clock.fastForward(hour / 2);
  await visibility(peer, true);
  await visibility(peer, false);
  await expect(heading(peer, "Nera")).toBeVisible();
  await peer.route("**/api/character", (route) => route.abort(), { times: 1 });
  at(2 + 1 / 3600);
  await page.clock.fastForward(1000);
  await peer.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(peer.getByRole("alert")).toBeVisible();
  await peer.getByRole("button", { name: "Erneut versuchen" }).tap();
  await expect(peer.getByRole("alert")).toHaveCount(0);
  expect(last()).toBe("5400");
  await context.setOffline(true);
  await page.setViewportSize({ width: 320, height: 780 });
  await expect(page.getByRole("alert")).toContainText(
    "Keine Änderungen ausstehend",
  );
  await page.screenshot({
    path: info.outputPath("offline.png"),
    fullPage: true,
  });
  await peer.getByRole("switch").tap();
  await peer.getByRole("button", { name: "English" }).tap();
  await expect(peer.getByRole("alert")).toContainText("No changes pending");
  await peer.screenshot({ path: info.outputPath("offline-en.png") });
  at(5);
  await page.clock.fastForward(3 * hour - 1000);
  await expect(heading(page, "Nera")).toBeVisible();
  expect(last()).toBe("5400");
  at(5.5);
  await page.clock.fastForward(hour / 2);
  await expect(heading(page, "Sitzung beendet")).toBeVisible();
  await expect(heading(peer, "Session ended")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Nera");
  await page.screenshot({ path: info.outputPath("expiry.png") });
  await context.setOffline(false);
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  expect((await status(page)).authenticated).toBe(false);
  expect(last()).toBe("5400");
});

test("ends after 24 hours despite hourly navigation and rejects the boundary", async ({
  page,
  baseURL,
}) => {
  await page.clock.install({ time: new Date(start) });
  await open(page);
  const id = (await status(page)).signOutId;
  for (let i = 1; i < 24; i++) {
    at(i);
    await page.clock.fastForward(hour);
    expect(await navigate(page)).toBe(204);
    expect((await status(page)).remainingMs).toBe(Math.min(4, 24 - i) * hour);
  }
  at(24);
  await page.clock.fastForward(hour);
  await expect(heading(page, "Sitzung beendet")).toBeVisible();
  const result = await page.request.post(activity, {
    headers: {
      origin: String(baseURL),
      "X-Mira-Request": "activity",
      "X-Mira-Session": id,
    },
  });
  expect(result.status()).toBe(401);
  expect((await status(page)).authenticated).toBe(false);
});

test("protects the previous specific sheet until fresh authorization and successful retry", async ({
  page,
}, info) => {
  await page.clock.install();
  await open(page, many, "Ash", target);
  const old = await status(page);
  at(4);
  await page.clock.fastForward(4 * hour);
  await page.getByRole("button", { name: "Zur Anmeldung" }).click();
  await enter(page, many, "wrong");
  await expect(page.getByRole("alert")).toContainText("falsch");
  await expect(page.locator("body")).not.toContainText("Ash");
  await page.route("**/api/character", (route) => route.abort(), { times: 1 });
  await enter(page, many);
  await expect(page.getByRole("alert")).toContainText(
    "Keine Verbindung zum Netzwerk",
  );
  expect((await status(page)).returnFrom).toBe(old.signOutId);
  await expect(page.locator("body")).not.toContainText("Ash");
  await page.screenshot({ path: info.outputPath("retry.png") });
  await page.getByRole("button", { name: "Erneut versuchen" }).press("Enter");
  await expect(heading(page, "Ash")).toBeVisible();
});

test("shares a passive confirmation after an activity acknowledgement was lost", async ({
  page,
  context,
}) => {
  await page.clock.install();
  await open(page);
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await expect(heading(peer, "Nera")).toBeVisible();
  at(2);
  await page.clock.fastForward(2 * hour);
  await page.route(
    "**/api/session/activity",
    async (route) => {
      expect((await route.fetch()).status()).toBe(204);
      await route.abort();
    },
    { times: 1 },
  );
  await page.keyboard.press("PageDown");
  await expect(page.getByRole("status")).toContainText(
    "Aktivität nicht bestätigt",
  );
  await page.screenshot({ path: test.info().outputPath("unconfirmed.png") });
  await page.getByRole("button", { name: "Verbunden" }).click();
  await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
  at(3);
  await page.clock.fastForward(hour);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByRole("status")).toHaveCount(0);
  expect((await status(page)).remainingMs).toBe(3 * hour);
  await context.setOffline(true);
  at(5);
  await page.clock.fastForward(2 * hour);
  for (const tab of [page, peer])
    await expect(heading(tab, "Nera")).toBeVisible();
  at(6);
  await page.clock.fastForward(hour);
  for (const tab of [page, peer])
    await expect(heading(tab, "Sitzung beendet")).toBeVisible();
});

test("records keyboard scrolling on the sheet without treating Space on retry as activity", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.clock.install();
  await open(page);
  let count = 0;
  page.on("request", (r) => {
    if (r.url().endsWith(activity)) count++;
  });
  for (const key of ["ArrowDown", "ArrowUp", "Space"]) {
    await expect(page.locator("body")).toBeFocused();
    const sent = page.waitForResponse((r) => r.url().endsWith(activity), {
      timeout: 3000,
    });
    await page.keyboard.press(key);
    expect((await sent).status()).toBe(204);
  }
  await page.clock.pauseAt(new Date(Date.now() + 10000));
  await page.route("**/api/character", (route) => route.abort(), { times: 2 });
  at(1);
  await page.clock.fastForward(500);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const retry = page.getByRole("button", { name: "Erneut versuchen" });
  const automatic = page.waitForResponse("**/api/character");
  await retry.press("Space");
  await expect(retry).toBeEnabled();
  await page.clock.fastForward(4000);
  expect((await automatic).status()).toBe(200);
  expect((await status(page)).remainingMs).toBe(3 * hour);
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(count).toBe(3);
});

test("keeps both tabs signed in when navigation extends a blocked sheet read", async ({
  page,
  context,
}) => {
  await page.clock.install({ time: new Date(start) });
  await open(page);
  at(3.5);
  await page.clock.fastForward(3.5 * hour);
  const peer = await context.newPage();
  const response = await openWithBlockedInventory(peer, async () => {
    at(3.75);
    await page.clock.fastForward(hour / 4);
    expect(await navigate(page)).toBe(204);
    at(4);
    await page.clock.fastForward(hour / 4);
  });
  expect(response.status()).toBe(200);
  expect(Number(response.headers()["x-mira-remaining-ms"])).toBe(4 * hour);
  await expect(heading(peer, "Nera")).toBeVisible();
  await expect(heading(page, "Nera")).toBeVisible();
  expect((await status(page)).remainingMs).toBe(3.75 * hour);
});

for (const { change, invalidRoll } of [
  { change: "expiry" },
  { change: "sign-out" },
  { change: "owner change" },
  { change: "sign-out", invalidRoll: true },
  { change: "owner change", invalidRoll: true },
]) {
  test(
    "withholds the blocked sheet after " +
      change +
      (invalidRoll ? " even with an invalid hit point roll" : ""),
    async ({ page, context, baseURL }) => {
      await open(page);
      if (change === "owner change") {
        await begin(page);
        await page.getByRole("switch").focus();
      }
      const id = (await status(page)).signOutId;
      const peer = await context.newPage();
      const move = (account: string) =>
        sql(
          `UPDATE app.characters SET owner_id=(SELECT id FROM app.accounts WHERE email='${account}') WHERE name='Nera'`,
        );
      const roll = invalidRoll
        ? sql(
            "SELECT data #>> '{levels,2,hitPointRoll}' FROM app.characters WHERE name='Nera'",
          )
        : undefined;
      const setRoll = (value: string) =>
        sql(
          `UPDATE app.characters SET data=jsonb_set(data,'{levels,2,hitPointRoll}','${value}',false)
           WHERE name='Nera' RETURNING data #>> '{levels,2,hitPointRoll}'`,
        );
      if (invalidRoll) expect(roll).toMatch(/^(?:[1-9]|10)$/);
      try {
        if (invalidRoll) expect(setRoll("11")).toBe("11");
        const response = await openWithBlockedInventory(peer, async () => {
          if (change === "expiry") at(4);
          if (change === "sign-out") {
            const result = await page.request.delete("/api/session", {
              headers: {
                origin: String(baseURL),
                "X-Mira-Request": "sign-out",
                "X-Mira-Sign-Out": id,
              },
            });
            expect(result.status()).toBe(204);
          }
          if (change === "owner change") {
            at(3);
            expect(await navigate(page)).toBe(204);
            move(jo);
            at(4);
          }
        });
        const denied = change === "owner change";
        expect(response.status()).toBe(denied ? 404 : 401);
        await expect(
          heading(peer, denied ? "Figur nicht verfügbar" : "Sitzung beendet"),
        ).toBeVisible();
        await expect(peer.locator("body")).not.toContainText("Nera");
        if (denied) {
          await expect(heading(page, "Figur nicht verfügbar")).toBeVisible();
          await expect(panel(page)).toHaveCount(0);
          expect(await drafts(page)).toEqual([]);
        }
        expect((await status(page)).authenticated).toBe(denied);
      } finally {
        if (change === "owner change") move(sam);
        if (roll !== undefined) expect(setRoll(roll)).toBe(roll);
      }
    },
  );
}

test("discards a delayed snapshot without cancelling a later confirmed deadline", async ({
  page,
  context,
}) => {
  await page.clock.install();
  await open(page);
  const peer = await context.newPage();
  let release!: () => void, received!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const ready = new Promise<void>((resolve) => {
    received = resolve;
  });
  await peer.route(
    "**/api/character",
    async (route) => {
      const response = await route.fetch();
      received();
      await gate;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await peer.goto("/sheet");
  await ready;
  at(2);
  await page.clock.fastForward(2 * hour);
  expect(await navigate(page)).toBe(204);
  expect((await status(page)).remainingMs).toBe(4 * hour);
  at(5);
  await page.clock.fastForward(3 * hour);
  release();
  await expect(peer.getByRole("alert")).toContainText(
    "vorübergehend nicht verfügbar",
  );
  await expect(heading(page, "Nera")).toBeVisible();
  await peer.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(heading(peer, "Nera")).toBeVisible();
  expect((await status(page)).remainingMs).toBe(hour);
});

for (const account of [sam, jo])
  test(
    "discards delayed same-browser reads after expiry and sign-in as " +
      account,
    async ({ page, context }) => {
      await page.clock.install();
      await open(page);
      const previous = await status(page);
      const peer = await context.newPage();
      await peer.goto("/sheet");
      await expect(heading(peer, "Nera")).toBeVisible();
      await begin(page);
      await begin(peer, "4");
      await visibility(peer, true);
      await expect(heading(peer, "Nera")).toHaveCount(0);
      const late = await context.newPage();
      let release!: () => void, received!: () => void, settle!: () => void;
      const gate = new Promise<void>((r) => {
        release = r;
      });
      const ready = new Promise<void>((r) => {
        received = r;
      });
      const done = new Promise<void>((r) => {
        settle = r;
      });
      await late.route(
        "**/api/character",
        async (route) => {
          const response = await route.fetch();
          const body = await response.json();
          body.character.name = "Old response";
          received();
          await gate;
          await route.fulfill({ response, json: body });
          settle();
        },
        { times: 1 },
      );
      await late.goto("/sheet");
      await ready;
      await page.evaluate(async (id) => {
        const prefix = "mira:personal:" + id + ":";
        localStorage.setItem(prefix + "navigation:test", "synthetic");
        await caches.open(prefix + "responses");
      }, previous.signOutId);
      at(4);
      await page.clock.fastForward(4 * hour);
      await page.getByRole("button", { name: "Zur Anmeldung" }).click();
      await enter(page, account);
      const name = account === sam ? "Nera" : "Sora";
      await expect(heading(page, name)).toBeVisible();
      const current = await status(page);
      expect(current.signOutId).not.toBe(previous.signOutId);
      expect(current.returnFrom).toBe(
        account === sam ? previous.signOutId : null,
      );
      const remaining = await page.evaluate(async (id) => {
        const personal = (key: string) => key.startsWith("mira:personal:");
        const local = Object.keys(localStorage).filter(personal);
        return {
          caches: (await caches.keys()).filter(personal).length,
          other: local.filter(
            (key) => !key.startsWith("mira:personal:" + id + ":damage:"),
          ).length,
          total: local.length,
        };
      }, current.signOutId);
      expect(remaining).toEqual({
        caches: 0,
        other: 0,
        total: account === sam ? 2 : 0,
      });
      release();
      await done;
      await expect(late.locator("body")).not.toContainText("Old response");
      const targets: string[] = [];
      peer.on("request", (r) => {
        if (r.url().endsWith("/api/character"))
          targets.push(r.headers()["x-mira-character"] ?? "entry");
      });
      // Hold the resumed tab's own read even after the other tab has signed in.
      let resume!: () => void;
      const paused = new Promise<void>((resolve) => {
        resume = resolve;
      });
      await peer.route(
        "**/api/character",
        async (route) => {
          await paused;
          await route.continue();
        },
        { times: 1 },
      );
      const requested = peer.waitForRequest("**/api/character");
      try {
        await visibility(peer, false);
        const request = await requested;
        expect(request.headers()["x-mira-session"]).toBe(current.signOutId);
        await expect(panel(peer)).toHaveCount(0);
        await expect(peer.locator("body")).not.toContainText("Nera");
      } finally {
        resume();
      }
      await expect(heading(peer, name)).toBeVisible();
      expect(targets).toEqual([
        account === sam ? process.env.MIRA_TEST_NERA : "entry",
      ]);
      async function checkInputs() {
        if (account === sam) {
          await expect(field(page)).toHaveValue("8");
          await expect(field(peer)).toHaveValue("4");
        } else
          for (const tab of [page, peer])
            await expect(panel(tab).locator("input")).toHaveCount(0);
      }
      await checkInputs();
      await peer.reload();
      await expect(heading(peer, name)).toBeVisible();
      await checkInputs();
      await peer.goto("about:blank");
      await peer.goBack();
      await expect(heading(peer, name)).toBeVisible();
      await checkInputs();
      if (account === jo)
        await expect(peer.locator("body")).not.toContainText("Nera");
    },
  );

function elmReference() {
  return sql(
    "SELECT encode(sha256(convert_to('character:'||id::text,'UTF8')),'hex') FROM app.characters WHERE name='Elm'",
  );
}
function moveAsh(email: string) {
  sql(
    "UPDATE app.characters SET owner_id=(SELECT id FROM app.accounts WHERE email='" +
      email +
      "') WHERE name='Ash'",
  );
}
for (const scope of ["character", "session"])
  test(
    "revokes a peer's draft after switching characters on loss of " + scope,
    async ({ page, context }) => {
      await open(page, many, "Ash", target);
      const peer = await context.newPage();
      await peer.goto("/#character=" + target);
      await begin(peer);
      const elm = elmReference();
      let release!: () => void, ready!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const captured = new Promise<void>((resolve) => {
        ready = resolve;
      });
      await page.route(
        "**/api/session/activity",
        async (route) => {
          ready();
          await gate;
          await route.continue();
        },
        { times: 1 },
      );
      try {
        await page.keyboard.press("PageDown");
        await captured;
        await page.evaluate((ref) => {
          location.hash = "character=" + ref;
        }, elm);
        await expect(heading(page, "Elm")).toBeVisible();
        await expect(field(peer)).toHaveValue("8");
        if (scope === "session") suspend(true, many);
        else moveAsh(jo);
        const response = page.waitForResponse("**/api/session/activity");
        release();
        expect((await response).status()).toBe(scope === "session" ? 401 : 404);
        if (scope === "session") {
          for (const tab of [peer, page])
            await expect(panel(tab)).toHaveCount(0);
          expect((await status(page)).authenticated).toBe(false);
        } else {
          await expect(heading(peer, "Figur nicht verfügbar")).toBeVisible();
          await expect(panel(peer)).toHaveCount(0);
          await expect(heading(page, "Elm")).toBeVisible();
        }
        await expect.poll(() => drafts(peer)).toEqual([]);
      } finally {
        release();
        if (scope === "session") suspend(false, many);
        else moveAsh(many);
      }
    },
  );
test("revokes only the lost character and stops its refresh", async ({
  page,
  context,
}) => {
  await open(page, many, "Ash", target);
  const other = await context.newPage();
  const elm = elmReference();
  await other.goto("/#character=" + elm);
  await expect(heading(other, "Elm")).toBeVisible();
  await begin(page);
  await begin(other, "4");
  for (const tab of [page, other]) await tab.getByRole("switch").focus();
  await expect
    .poll(async () =>
      (await drafts(other)).filter(
        (value) => value && value.trim().length > 60,
      ),
    )
    .toHaveLength(2);
  try {
    moveAsh(jo);
    expect(await navigate(page)).toBe(404);
    await expect(heading(page, "Figur nicht verfügbar")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Ash");
    expect(await drafts(page)).toHaveLength(1);
    let retries = 0;
    page.on("request", (r) => {
      if (r.url().endsWith("/api/character")) retries++;
    });
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    expect(await navigate(other)).toBe(204);
    await expect(heading(other, "Elm")).toBeVisible();
    await other.reload();
    await expect(field(other)).toHaveValue("4");
    expect(retries).toBe(0);
  } finally {
    moveAsh(many);
  }
});

function suspend(value: boolean, account = sam) {
  sql(`UPDATE app.accounts SET suspended=${value} WHERE email='${account}'`);
}

test("hides a revoked session in both tabs even when cache enumeration fails", async ({
  page,
  context,
}) => {
  await open(page);
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await expect(heading(peer, "Nera")).toBeVisible();
  const id = (await status(page)).signOutId;
  await page.evaluate(async (id) => {
    const prefix = "mira:personal:" + id + ":";
    localStorage.setItem(prefix + "draft:test", "synthetic");
    await caches.open(prefix + "responses");
    caches.keys = async () => {
      throw new Error("Cache Storage unavailable");
    };
  }, id);
  // Only the session check learns of revocation, never a parallel sheet read.
  await page.route("**/api/character", (route) => route.abort());
  try {
    suspend(true);
    const check = page.waitForResponse("**/api/session");
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    expect(await (await check).json()).toEqual({ authenticated: false });
    for (const tab of [peer, page]) {
      await expect(heading(tab, "Sitzung beendet")).toBeVisible();
      await expect(tab.locator("body")).not.toContainText("Nera");
    }
    await expect(page.getByRole("alert")).toContainText("Browserspeicher");
    await page.screenshot({ path: test.info().outputPath("revoked.png") });
  } finally {
    suspend(false);
  }
  await peer.getByRole("button", { name: "Zur Anmeldung" }).click();
  await enter(peer, jo);
  await expect(heading(peer, "Sora")).toBeVisible();
  expect(
    await peer.evaluate(async () =>
      [...Object.keys(localStorage), ...(await caches.keys())].filter((key) =>
        key.startsWith("mira:personal:"),
      ),
    ),
  ).toEqual([]);
});

test("suspension irreversibly ends all devices even when a phone missed it", async ({
  page,
  browser,
}) => {
  await open(page);
  const phone = await browser.newPage({ locale: "de-DE" });
  await open(phone);
  try {
    suspend(true);
    expect(await navigate(page)).toBe(401);
    await expect(heading(page, "Sitzung beendet")).toBeVisible();
  } finally {
    suspend(false);
  }
  expect((await status(phone)).authenticated).toBe(false);
  expect((await status(page)).authenticated).toBe(false);
  await phone.reload();
  await expect(phone.getByLabel("E-Mail-Adresse")).toBeVisible();
  await phone.close();
});
