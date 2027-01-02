import { test, expect, type Page, type Locator } from "@playwright/test";
import { sql, at, start, hour } from "./sessionFixture";
export function waitForBoth(table: "slot_spends" | "play_transitions") {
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

export function resourceChecks({
  panel,
  counts,
  choose,
  confirm,
  kind,
  initial,
  after,
  independent,
}: {
  panel: (page: Page) => Locator;
  counts: (page: Page) => Locator;
  choose: (page: Page, index?: number) => Locator;
  confirm: (page: Page) => Locator;
  kind: "slot" | "dice" | "counter";
  initial: string[];
  after: string[];
  independent: string[];
}) {
  const otherIndex = kind === "slot" ? 2 : 1;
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
    await page.goto("/sheet");
    await login(page);
    if (begin) {
      await page.getByRole("button", { name: "Spielabend starten" }).click();
      await expect(
        page.getByRole("button", { name: "Pausieren" }),
      ).toBeEnabled();
    }
    await expect(choose(page, kind === "slot" ? 2 : 0)).toBeEnabled();
  }
  resetResources();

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
          if (request.headers()["x-mira-request"] === "spend-" + kind)
            retries.push(request.postData() ?? "");
        });
        const check = next.waitForRequest("**/api/play");
        await next.goto("/sheet");
        expect((await check).headers()["x-mira-request"]).toBe("check-" + kind);
        expect((await check).postData()).toBe(original);
        await expect(counts(next)).toHaveText(after, {
          timeout: 10000,
        });
        await expect(choose(next, 1)).toBeEnabled();
        expect(retries).toEqual(saved ? [] : [original]);
        const other = await browser.newPage({ locale: "de-DE" });
        await open(other, false);
        await expect(counts(other)).toHaveText(after);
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
    await peer.goto("/sheet");
    await expect(choose(peer)).toBeEnabled();
    await choose(page, 1).click();
    await expect(confirm(peer)).toBeVisible();
    await context.setOffline(true);
    await expect(confirm(page)).toBeDisabled();
    await expect(counts(page)).toHaveText(initial);
    at(4);
    await page.clock.fastForward(4 * hour);
    for (const tab of [page, peer]) await expect(panel(tab)).toHaveCount(0);
    await context.setOffline(false);
    await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
    await login(page, undefined, "wrong");
    await expect(page.getByRole("alert")).toContainText("falsch");
    await expect(panel(page)).toHaveCount(0);
    await page.route("**/api/character", (route) => route.abort(), {
      times: 1,
    });
    await login(page);
    await expect(page.getByRole("alert")).toContainText("Keine Verbindung");
    await expect(panel(page)).toHaveCount(0);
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
    await expect(counts(other).nth(1)).toHaveText(
      kind === "counter" ? "2 von 4 · Anwendungen" : "1 von 2",
    );
    await page.unroute("**/api/play");
    await page.reload();
    await expect(panel(page)).toContainText("Stand geändert", {
      timeout: 10000,
    });
    await expect(panel(page)).toContainText(
      kind === "counter" ? "3 → 2" : "2 → 1",
    );
    expect(spent()).toBe("1");
    await panel(page).getByText("Neu prüfen").click();
    await expect(panel(page)).toContainText(
      kind === "counter" ? "Danach übrig: 1" : "Danach übrig: 0",
    );
    await panel(page).getByText("Verwerfen").click();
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
    await peer.goto("/sheet");
    await expect(choose(peer)).toBeEnabled();
    let finish!: () => void;
    const wait = new Promise<void>((resolve) => {
      finish = resolve;
    });
    await context.route("**/api/play", async (r) => {
      const data = r.request().postDataJSON();
      if (data.rank === 1 || data.die === 10 || data.key === "focus") {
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
    await expect(panel(peer)).toContainText("Noch unbestätigt");
    await expect(
      page.getByRole("button", { name: "Pausieren" }),
    ).toBeDisabled();
    await expect(panel(page)).toContainText("Noch unbestätigt");
    await panel(page).screenshot({ path: info.outputPath("pending.png") });
    await choose(page, otherIndex).click();
    await confirm(page).click();
    await expect(counts(page)).toHaveText(independent);
    await expect(panel(page)).toContainText("Noch unbestätigt");
    const leave = peer.getByRole("button", { name: "Diesen Browser abmelden" });
    await leave.click();
    await peer.getByRole("button", { name: "Abbrechen" }).click();
    await expect(panel(page)).toContainText("Noch unbestätigt");
    await leave.click();
    await peer.getByRole("button", { name: "Trotzdem abmelden" }).click();
    for (const tab of [page, peer])
      await expect(tab.getByLabel("E-Mail-Adresse")).toBeVisible();
    finish();
    await other.reload();
    await expect(counts(other)).toHaveText(independent);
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
    await peer.goto("/sheet");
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
      await expect(panel(tab)).toHaveCount(0);
    }
    await page.goto("/sheet");
    await expect(panel(page)).toHaveCount(0);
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

  return { open, spent };
}

export function resetResources() {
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
 UPDATE app.characters c SET data=o.data,owner_id=o.owner_id FROM app.original_slots o WHERE c.id=o.id;
 UPDATE app.characters c SET revision=o.revision FROM app.original_slots o WHERE c.id=o.id`);
  });
}
