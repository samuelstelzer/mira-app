import { test, expect, type Page } from "@playwright/test";
import { sql, at, start, hour } from "./sessionFixture";
test.setTimeout(75000);
const slots = (page: Page) =>
  page.getByRole("region", { name: /Zauberplätze|Spell slots/ });
const counts = (page: Page) => slots(page).locator("dd");
const choose = (page: Page, index = 0) =>
  slots(page)
    .locator("dl > div")
    .nth(index)
    .getByRole("button", { name: "Platz ausgeben", exact: true });
const confirm = (page: Page) =>
  slots(page).getByRole("button", { name: "1 Platz bestätigen" });
const spent = () =>
  sql("SELECT count(*) FROM app.slot_spends WHERE balance_index IS NOT NULL");
async function login(
  page: Page,
  email = "Sam.a+Table@example.test",
  password = "Café at the table ",
) {
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
}
async function open(page: Page, begin = true) {
  await page.goto("/");
  await login(page);
  if (begin) {
    await page.getByRole("button", { name: "Spielabend starten" }).click();
    await expect(page.getByRole("button", { name: "Pausieren" })).toBeEnabled();
  }
  await expect(choose(page, 2)).toBeEnabled();
}
test.beforeAll(() =>
  sql(
    "CREATE TABLE IF NOT EXISTS app.original_slots AS SELECT * FROM app.characters",
  ),
);
test.beforeEach(() => {
  at(0);
  sql(`DROP TRIGGER IF EXISTS spend_probe ON app.slot_spends;
 DROP TRIGGER IF EXISTS spend_probe ON app.play_transitions;
 DROP FUNCTION IF EXISTS app.spend_probe();
 DROP SEQUENCE IF EXISTS app.arrivals;
 DELETE FROM app.slot_spends; DELETE FROM app.play_transitions; DELETE FROM app.play_sessions;
 UPDATE app.characters c SET data=o.data,revision=o.revision,owner_id=o.owner_id FROM app.original_slots o WHERE c.id=o.id`);
});

const combined = (page: Page, resume: boolean) =>
  slots(page).getByRole("button", {
    name: resume
      ? "Fortsetzen und 1 Platz ausgeben"
      : "Starten und 1 Platz ausgeben",
  });
const timeline = () =>
  sql(`SELECT
  (SELECT count(*) FROM app.play_sessions),
  (SELECT count(*) FROM app.play_transitions),
  (SELECT count(*) FROM app.slot_spends WHERE balance_index IS NOT NULL),
  data #>> '{slotBalances,0,remaining}' FROM app.characters`);

async function prepare(page: Page, resume: boolean, amount = 3) {
  sql(
    `UPDATE app.characters SET data=jsonb_set(data,'{slotBalances,0,remaining}','${amount}')`,
  );
  await open(page, resume);
  if (resume) {
    at(1);
    await page.getByRole("button", { name: "Pausieren" }).click();
    await expect(
      page.getByRole("button", { name: "Fortsetzen", exact: true }),
    ).toBeEnabled();
    at(1.25);
  }
  await choose(page).tap();
  await expect(combined(page, resume)).toBeFocused();
}

for (const resume of [false, true]) {
  const name = resume ? "resume" : "start";
  test(
    "cancels then reconciles a lost reply to a combined " + name,
    async ({ page }, info) => {
      await page.setViewportSize({ width: 320, height: 820 });
      await prepare(page, resume);
      await expect(slots(page)).toContainText(
        resume ? "Spielabend 1 fortsetzen" : "Spielabend 1 starten",
      );
      await expect(slots(page)).toContainText("Danach übrig: 2");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(320);
      await slots(page).screenshot({ path: info.outputPath(name + "-de.png") });
      await slots(page).getByText("Verwerfen").tap();
      await expect(choose(page)).toBeFocused();
      expect(timeline()).toBe(resume ? "1|1|0|3" : "0|0|0|3");
      await expect(counts(page).first()).toHaveText("3 von 4");
      const operation = sql("SELECT operation FROM app.play_sessions");
      await choose(page).press("Enter");
      await expect(combined(page, resume)).toBeFocused();
      await page.getByRole("button", { name: "English" }).tap();
      await page.getByRole("switch").tap();
      await page.setViewportSize({ width: 1280, height: 840 });
      await expect(
        slots(page).getByText(
          resume ? "Resume and spend 1 slot" : "Start and spend 1 slot",
        ),
      ).toBeVisible();
      await slots(page).screenshot({ path: info.outputPath(name + "-en.png") });
      await page.getByRole("button", { name: "Deutsch" }).click();
      let original = "";
      await page.route(
        "**/api/play",
        async (route) => {
          original = route.request().postData() ?? "";
          expect((await route.fetch()).status()).toBe(204);
          await route.abort();
        },
        { times: 1 },
      );
      const check = page.waitForRequest(
        (r) => r.headers()["x-mira-request"] === "check-slot",
      );
      await combined(page, resume).press("Enter");
      await expect(slots(page)).toContainText("Noch unbestätigt");
      await expect(choose(page, 1)).toBeDisabled();
      await slots(page).screenshot({
        path: info.outputPath(name + "-pending.png"),
      });
      expect((await check).postData()).toBe(original);
      await expect(choose(page)).toBeEnabled();
      await page.reload();
      await expect(counts(page)).toHaveText(["2 von 4", "2 von 2", "1 von 1"]);
      await expect(page.locator(".play")).toContainText("Aktiv");
      await expect(page.locator(".duration")).toHaveText(
        resume ? "1 Std. 00 Min." : "0 Std. 00 Min.",
      );
      await expect(page.locator(".play time").last()).toHaveAttribute(
        "datetime",
        new Date(start + (resume ? 1.25 : 0) * hour).toISOString(),
      );
      if (resume)
        expect(sql("SELECT operation FROM app.play_sessions")).toBe(operation);
      expect(timeline()).toBe(resume ? "1|2|1|2" : "1|0|1|2");
      expect(
        sql(`SELECT starting_state #>> '{character,slotBalances,0,remaining}',c.revision-o.revision
      FROM app.play_sessions p JOIN app.characters c ON c.id=p.character_id JOIN app.original_slots o ON o.id=c.id`),
      ).toBe("3|1");
    },
  );
  test(
    "rejects a stale last slot without a " + name,
    async ({ page }, info) => {
      await prepare(page, resume, 1);
      sql(
        "UPDATE app.characters SET data=jsonb_set(data,'{slotBalances,0,remaining}','0'), revision=revision+1",
      );
      const result = page.waitForResponse("**/api/play");
      await combined(page, resume).click();
      expect((await result).status()).toBe(409);
      await expect(counts(page).first()).toHaveText("0 von 4");
      await expect(slots(page)).toContainText("Kein Platz mehr übrig");
      await expect(slots(page)).toContainText("1 → 0");
      await expect(slots(page).getByText("Verwerfen")).toBeVisible();
      await slots(page).screenshot({
        path: info.outputPath(name + "-rejected.png"),
      });
      expect(timeline()).toBe(resume ? "1|1|0|0" : "0|0|0|0");
      await page.reload();
      await expect(slots(page)).toContainText("1 → 0");
      await expect(
        page.getByRole("button", {
          name: resume ? "Fortsetzen" : "Spielabend starten",
          exact: true,
        }),
      ).toBeEnabled();
      if (resume) {
        const session = (await (await page.request.get("/api/session")).json())
          .signOutId;
        const read = await page.request.get("/api/character", {
          headers: { "X-Mira-Session": session },
        });
        expect(read.headers()["x-mira-last-activity"]).toBe(
          new Date(start).toISOString(),
        );
      }
    },
  );
  test(
    "rolls back a combined " + name + " before retrying the same action",
    async ({ page }) => {
      await prepare(page, resume);
      sql(`CREATE FUNCTION app.spend_probe() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'rollback'; END $$;
      CREATE TRIGGER spend_probe AFTER INSERT ON app.slot_spends FOR EACH ROW EXECUTE FUNCTION app.spend_probe()`);
      const result = page.waitForResponse("**/api/play");
      await combined(page, resume).click();
      const failure = await result;
      expect(failure.status()).toBe(503);
      expect(timeline()).toBe(resume ? "1|1|0|3" : "0|0|0|3");
      sql("DROP TRIGGER spend_probe ON app.slot_spends");
      const retry = await page.waitForResponse(
        (r) =>
          r.request().headers()["x-mira-request"] === "spend-slot" &&
          r.status() === 204,
      );
      expect(retry.request().postData()).toBe(failure.request().postData());
      expect(timeline()).toBe(resume ? "1|2|1|2" : "1|0|1|2");
    },
  );
}

test("spends shared and pact ranks independently and records activity", async ({
  page,
  browser,
}, info) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await open(page);
  at(1);
  await choose(page, 1).focus();
  await page.keyboard.down("Enter");
  await expect(confirm(page)).toBeFocused();
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(confirm(page)).toBeFocused();
  expect(spent()).toBe("0");
  await slots(page).getByRole("button", { name: "Verwerfen" }).tap();
  await choose(page, 1).tap();
  await expect(confirm(page)).toBeFocused();
  await expect(slots(page)).toContainText("Danach übrig: 1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await slots(page).screenshot({ path: info.outputPath("spend-de.png") });
  await confirm(page).press("Enter");
  await expect(counts(page)).toHaveText(["4 von 4", "1 von 2", "1 von 1"]);
  await expect(page.locator(".play time").last()).toHaveAttribute(
    "datetime",
    new Date(start + hour).toISOString(),
  );
  const other = await browser.newPage({ locale: "de-DE" });
  await open(other, false);
  await expect(counts(other)).toHaveText(["4 von 4", "1 von 2", "1 von 1"]);
  await choose(other, 2).click();
  await confirm(other).click();
  await expect(counts(other)).toHaveText(["4 von 4", "1 von 2", "0 von 1"]);
  await page.reload();
  await expect(counts(page)).toHaveText(["4 von 4", "1 von 2", "0 von 1"]);
  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("switch").tap();
  await page.setViewportSize({ width: 1280, height: 840 });
  await slots(page).screenshot({ path: info.outputPath("spend-en.png") });
  expect(
    sql(
      "SELECT c.revision-o.revision,c.data-'slotBalances'=o.data-'slotBalances' FROM app.characters c JOIN app.original_slots o USING(id)",
    ),
  ).toBe("2|t");
  expect(spent()).toBe("2");
  await other.close();
});

function waitForBoth(table: "slot_spends" | "play_transitions") {
  sql(`CREATE SEQUENCE app.arrivals;
 CREATE FUNCTION app.spend_probe() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
 BEGIN
 PERFORM nextval('app.arrivals');
 FOR i IN 1..160 LOOP
 IF (SELECT last_value FROM app.arrivals)>=2 THEN RETURN NEW; END IF;
 PERFORM pg_sleep(0.05);
 END LOOP;
 RAISE EXCEPTION 'Missing parallel spend';
 END $$;
 CREATE TRIGGER spend_probe BEFORE INSERT ON app.${table} FOR EACH ROW EXECUTE FUNCTION app.spend_probe()`);
}

test("does not turn a competing resume into a second active spend", async ({
  page,
  browser,
}) => {
  await prepare(page, true);
  const peer = await browser.newPage({ locale: "de-DE" });
  await open(peer, false);
  await choose(peer, 2).click();
  waitForBoth("play_transitions");
  const both = [page, peer];
  const replies = Promise.all(
    both.map((p) => p.waitForResponse("**/api/play")),
  );
  await Promise.all(both.map((p) => combined(p, true).click()));
  const codes = (await replies).map((r) => r.status());
  expect(codes.slice().sort()).toEqual([204, 409]);
  const loser = codes[0] === 409 ? page : peer;
  await expect(slots(loser)).toContainText("Stand geändert");
  await expect(counts(loser)).toHaveText(
    codes[0] === 204
      ? ["2 von 4", "2 von 2", "1 von 1"]
      : ["3 von 4", "2 von 2", "0 von 1"],
  );
  expect(timeline()).toBe(codes[0] === 204 ? "1|2|1|2" : "1|2|1|3");
  await peer.close();
});

test("arbitrates two last-slot claims with no substitution", async ({
  page,
  browser,
}, info) => {
  sql(
    "UPDATE app.characters SET data=jsonb_set(data,'{slotBalances,0,remaining}','1')",
  );
  await open(page);
  const other = await browser.newPage({ locale: "de-DE" });
  await open(other, false);
  const both = [page, other];
  await Promise.all(both.map((p) => choose(p).click()));
  waitForBoth("slot_spends");
  const replies = Promise.all(
    both.map((p) => p.waitForResponse("**/api/play")),
  );
  await Promise.all(both.map((p) => confirm(p).click()));
  const codes = (await replies).map((r) => r.status());
  expect(codes.slice().sort()).toEqual([204, 409]);
  for (const p of both)
    await expect(counts(p)).toHaveText(["0 von 4", "2 von 2", "1 von 1"]);
  const loser = codes[0] === 409 ? page : other;
  await expect(slots(loser)).toContainText("Stand geändert");
  await expect(slots(loser)).toContainText("Kein Platz mehr übrig");
  await slots(loser).screenshot({ path: info.outputPath("conflict.png") });
  expect(spent()).toBe("1");
  await other.close();
});
for (const saved of [true, false]) {
  test(
    "checks original identity on reopening, saved=" + saved,
    async ({ page, context, browser }) => {
      await open(page);
      await choose(page, 1).click();
      let original = "";
      await page.route("**/api/play", async (route) => {
        original = route.request().postData() ?? "";
        if (saved) expect((await route.fetch()).status()).toBe(204);
        await route.abort();
      });
      await confirm(page).click();
      await expect.poll(() => original).not.toBe("");
      await expect.poll(spent).toBe(saved ? "1" : "0");
      await page.close();
      const next = await context.newPage();
      const retries: string[] = [];
      next.on("request", (request) => {
        if (request.headers()["x-mira-request"] === "spend-slot")
          retries.push(request.postData() ?? "");
      });
      const check = next.waitForRequest("**/api/play");
      await next.goto("/");
      expect((await check).headers()["x-mira-request"]).toBe("check-slot");
      expect((await check).postData()).toBe(original);
      await expect(counts(next)).toHaveText(["4 von 4", "1 von 2", "1 von 1"], {
        timeout: 10000,
      });
      await expect(choose(next, 1)).toBeEnabled();
      expect(retries).toEqual(saved ? [] : [original]);
      const other = await browser.newPage({ locale: "de-DE" });
      await open(other, false);
      await expect(counts(other)).toHaveText(["4 von 4", "1 von 2", "1 von 1"]);
      await other.close();
      expect(spent()).toBe("1");
    },
  );
}

test("protects an offline draft through expiry in two tabs and failed re-entry", async ({
  page,
  context,
}) => {
  await page.clock.install({ time: new Date(start) });
  await open(page);
  const peer = await context.newPage();
  await peer.goto("/");
  await expect(choose(peer)).toBeEnabled();
  await choose(page, 1).click();
  await expect(confirm(peer)).toBeVisible();
  await context.setOffline(true);
  await expect(confirm(page)).toBeDisabled();
  await expect(counts(page)).toHaveText(["4 von 4", "2 von 2", "1 von 1"]);
  at(4);
  await page.clock.fastForward(4 * hour);
  for (const tab of [page, peer]) await expect(slots(tab)).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  await login(page, undefined, "wrong");
  await expect(page.getByRole("alert")).toContainText("falsch");
  await expect(slots(page)).toHaveCount(0);
  await page.route("**/api/character", (route) => route.abort(), { times: 1 });
  await login(page);
  await expect(page.getByRole("alert")).toContainText("Keine Verbindung");
  await expect(slots(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(confirm(page)).toBeEnabled();
  await page.clock.fastForward(4000);
  await expect(confirm(page)).toBeEnabled();
  expect(spent()).toBe("0");
});
test("distinguishes an identical balance from its own missing write", async ({
  page,
  browser,
}) => {
  await open(page);
  const other = await browser.newPage({ locale: "de-DE" });
  await open(other, false);
  await choose(page, 1).click();
  await page.route("**/api/play", (r) => r.abort());
  await confirm(page).click();
  await choose(other, 1).click();
  await confirm(other).click();
  await expect(counts(other).nth(1)).toHaveText("1 von 2");
  await page.unroute("**/api/play");
  await page.reload();
  await expect(slots(page)).toContainText("Stand geändert", { timeout: 10000 });
  await expect(slots(page)).toContainText("2 → 1");
  expect(spent()).toBe("1");
  await slots(page).getByText("Neu prüfen").click();
  await expect(slots(page)).toContainText("Danach übrig: 0");
  await slots(page).getByText("Verwerfen").click();
  expect(spent()).toBe("1");
  await other.close();
});
test("keeps other pools usable and stops pending work on cross-tab sign-out", async ({
  page,
  context,
  browser,
}, info) => {
  await open(page);
  const other = await browser.newPage({ locale: "de-DE" });
  await open(other, false);
  const peer = await context.newPage();
  await peer.goto("/");
  await expect(choose(peer)).toBeEnabled();
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await context.route("**/api/play", async (r) => {
    const data = r.request().postDataJSON();
    if (data.rank === 1) {
      const saved = await r.fetch();
      await wait;
      await r.fulfill({ response: saved });
    } else await r.continue();
  });
  await choose(page).click();
  await expect(confirm(peer)).toBeEnabled();
  let deliver!: () => void;
  let captured!: () => void;
  const earlier = new Promise<void>((resolve) => {
    captured = resolve;
  });
  const release = new Promise<void>((resolve) => {
    deliver = resolve;
  });
  await peer.route(
    "**/api/character",
    async (route) => {
      const old = await route.fetch();
      captured();
      await release;
      await route.fulfill({ response: old });
    },
    { times: 1 },
  );
  await peer.evaluate(() => window.dispatchEvent(new Event("online")));
  await earlier;
  await confirm(page).click();
  await expect.poll(spent).toBe("1");
  deliver();
  await expect(slots(peer)).toContainText("Noch unbestätigt");
  await expect(page.getByRole("button", { name: "Pausieren" })).toBeDisabled();
  await expect(slots(page)).toContainText("Noch unbestätigt");
  await slots(page).screenshot({ path: info.outputPath("pending.png") });
  await choose(page, 2).click();
  await confirm(page).click();
  await expect(counts(page)).toHaveText(["3 von 4", "2 von 2", "0 von 1"]);
  await expect(slots(page)).toContainText("Noch unbestätigt");
  const leave = peer.getByRole("button", { name: "Diesen Browser abmelden" });
  await leave.click();
  await peer.getByRole("button", { name: "Abbrechen" }).click();
  await expect(slots(page)).toContainText("Noch unbestätigt");
  await leave.click();
  await peer.getByRole("button", { name: "Trotzdem abmelden" }).click();
  for (const tab of [page, peer])
    await expect(tab.getByLabel("E-Mail-Adresse")).toBeVisible();
  finish();
  await other.reload();
  await expect(counts(other)).toHaveText(["3 von 4", "2 von 2", "0 von 1"]);
  expect(spent()).toBe("2");
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.includes(":slots:")),
    ),
  ).toBe(false);
  await other.close();
});
test("drops a pending spend on account change and ignores the delayed reply", async ({
  page,
  context,
}) => {
  await page.clock.install({ time: new Date(start) });
  await open(page);
  const peer = await context.newPage();
  await peer.goto("/");
  await expect(choose(peer)).toBeEnabled();
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await context.route("**/api/play", async (r) => {
    const saved = await r.fetch();
    await wait;
    await r.fulfill({ response: saved });
  });
  await choose(page).click();
  await confirm(page).click();
  await expect.poll(spent).toBe("1");
  at(4);
  await page.clock.fastForward(4 * hour);
  await page.getByRole("button", { name: "Zur Anmeldung" }).click();
  await login(page, "Jo@example.test");
  await expect(
    page.getByRole("button", { name: "Diesen Browser abmelden" }),
  ).toBeVisible();
  finish();
  for (const tab of [page, peer]) {
    await tab.goBack();
    await expect(slots(tab)).toHaveCount(0);
  }
  await page.goto("/");
  await expect(slots(page)).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.includes(":slots:")),
    ),
  ).toBe(false);
  expect(spent()).toBe("1");
});
test("rolls back the balance with a failed receipt and clears on revocation", async ({
  page,
}) => {
  await open(page);
  sql(`CREATE FUNCTION app.spend_probe() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN RAISE EXCEPTION 'rollback'; END $$;
 CREATE TRIGGER spend_probe AFTER INSERT ON app.slot_spends FOR EACH ROW EXECUTE FUNCTION app.spend_probe()`);
  await choose(page).click();
  const result = page.waitForResponse("**/api/play");
  await confirm(page).click();
  expect((await result).status()).toBe(503);
  expect(
    sql(
      "SELECT c.data=o.data AND c.revision=o.revision FROM app.characters c JOIN app.original_slots o USING(id)",
    ),
  ).toBe("t");
  expect(spent()).toBe("0");
  sql(
    "UPDATE app.characters SET owner_id=(SELECT id FROM app.accounts WHERE email='Jo@example.test')",
  );
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(
    page.getByRole("heading", { name: "Figur nicht verfügbar" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.includes(":slots:")),
    ),
  ).toBe(false);
  expect(spent()).toBe("0");
});
test("rejects foreign pools, unknown amounts and spending outside the active interval", async ({
  page,
}) => {
  sql("UPDATE app.characters SET data=data #- '{slotBalances,1}'");
  await open(page);
  await expect(counts(page).nth(1)).toHaveText("Unbekannt von 2");
  await expect(choose(page, 1)).toHaveCount(0);
  const session = (await (await page.request.get("/api/session")).json())
    .signOutId;
  const read = (
    await page.request.get("/api/character", {
      headers: { "X-Mira-Session": session },
    })
  ).headers();
  const post = (
    rank: number,
    pactSourceId?: string,
    target = read["x-mira-character"] ?? "",
  ) =>
    page.request.post("/api/play", {
      headers: {
        "X-Mira-Request": "spend-slot",
        "X-Mira-Start": read["x-mira-start"] ?? "",
        "X-Mira-Session": session,
        "X-Mira-Character": target,
        Origin: new URL(page.url()).origin,
      },
      data: {
        rank,
        pactSourceId,
        version: read["x-mira-slot-version"],
        remaining: rank === 1 ? 4 : 1,
        id: crypto.randomUUID(),
      },
    });
  expect((await post(2)).status()).toBe(409);
  expect((await post(2, "other")).status()).toBe(409);
  expect((await post(1, undefined, "a".repeat(64))).status()).toBe(404);
  await page.getByRole("button", { name: "Pausieren" }).click();
  await expect(page.getByRole("button", { name: "Fortsetzen" })).toBeEnabled();
  expect((await post(1)).status()).toBe(409);
  await page.getByRole("button", { name: "Fortsetzen" }).click();
  await expect(choose(page)).toBeEnabled();
  expect((await post(1)).status()).toBe(409);
  expect(spent()).toBe("0");
});
