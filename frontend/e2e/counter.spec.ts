import { test, expect, type Page } from "@playwright/test";
import { sql, at, start, hour } from "./sessionFixture";
import { resourceChecks, waitForBoth } from "./resourceChecks";
test.setTimeout(75000);
const panel = (page: Page) =>
  page.getByRole("region", { name: /Punkte und Anwendungen|Points and uses/ });
const pool = (page: Page, index = 0) =>
  panel(page).getByRole("article").nth(index);
const choose = (page: Page, index = 0) =>
  pool(page, index).getByRole("button", { name: "Verbrauch eintragen" });
const confirm = (page: Page) =>
  panel(page).getByRole("button", { name: "Verbrauch bestätigen" });
const counts = (page: Page) => panel(page).locator(".balance");
const initial = [
  "5 von 5 · Punkte",
  "3 von 4 · Anwendungen",
  "4 von 4 · Anwendungen",
  "Unbekannt von 2 · Anwendungen",
];
const after = [
  "5 von 5 · Punkte",
  "2 von 4 · Anwendungen",
  ...initial.slice(2),
];
const { open, spent } = resourceChecks({
  panel,
  counts,
  choose,
  confirm,
  kind: "counter",
  initial,
  after,
  independent: ["4 von 5 · Punkte", ...after.slice(1)],
});
test("records linked costs against the shared minimum, preserving independent and unknown pools", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  at(1);
  await expect(counts(page)).toHaveText(initial);
  const focus = pool(page);
  await expect(focus).toContainText("Mindestbestand 1");
  await expect(focus).toContainText("Erholung nach kurzer oder langer Rast");
  await expect(pool(page, 3)).toContainText("Kein Restbestand eingetragen");
  await expect(choose(page, 3)).toHaveCount(0);
  await expect(focus.locator(".link")).toHaveText([
    /Schritt.*Kosten 1.*5 von 5/,
    /Deckung.*Kosten 1.*5 von 5/,
    /Weitsprung.*Kosten 2.*5 von 5/,
  ]);
  await focus.getByRole("button", { name: /Weitsprung/ }).tap();
  await expect(focus.getByRole("heading", { name: /Fähigkeit/ })).toBeFocused();
  await focus.getByRole("button", { name: "Kosten eintragen" }).press("Enter");
  await expect(confirm(page)).toBeFocused();
  await expect(focus).toContainText("Danach übrig: 3");
  await expect(focus.locator("input")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await focus.screenshot({ path: info.outputPath("focus-de.png") });
  await confirm(page).press("Enter");
  await expect(focus.locator(".link")).toHaveText([
    /3 von 5/,
    /3 von 5/,
    /3 von 5/,
  ]);
  await expect(page.locator(".play time").last()).toHaveAttribute(
    "datetime",
    new Date(start + hour).toISOString(),
  );
  await choose(page).tap();
  const input = focus.getByLabel("Verbrauch · Punkte");
  for (const amount of ["0", "-1", "1.5", "3"]) {
    await input.fill(amount);
    await expect(confirm(page)).toBeDisabled();
    await expect(input).toHaveValue(amount);
  }
  await input.fill("2");
  await confirm(page).tap();
  await expect(focus).toContainText("Mindestbestand erreicht");
  await expect(choose(page)).toHaveCount(0);
  await page.reload();
  await expect(focus.locator(".link")).toHaveText([
    /1 von 5/,
    /1 von 5/,
    /1 von 5/,
  ]);
  await expect(counts(page)).toHaveText([
    "1 von 5 · Punkte",
    ...initial.slice(1),
  ]);
  expect(
    sql(
      "SELECT c.revision-o.revision,c.data #- '{counters,0,remaining}'=o.data #- '{counters,0,remaining}',p.starting_state->'character'->'counters'=o.data->'counters' FROM app.characters c JOIN app.original_slots o USING(id) CROSS JOIN app.play_sessions p",
    ),
  ).toBe("2|t|t");
  expect(spent()).toBe("2");
});
test("keeps identically named uses separate and returns from the item", async ({
  page,
}, info) => {
  await open(page);
  await choose(page, 1).click();
  await pool(page, 1).getByLabel("Verbrauch · Anwendungen").fill("2");
  await confirm(page).click();
  await expect(counts(page).nth(1)).toHaveText("1 von 4 · Anwendungen");
  await page.reload();
  await expect(
    pool(page, 1).getByRole("button", { name: /Waldruf/ }),
  ).toContainText("1 von 4");
  await expect(pool(page, 2)).toContainText("4 von 4");
  const item = pool(page, 2);
  await item.getByRole("button", { name: /Wanderstiefel/ }).click();
  await expect(item.getByRole("heading", { name: /Gegenstand/ })).toBeFocused();
  await item.getByRole("button", { name: "Zurück zu Nachhall" }).press("Enter");
  await expect(item.getByRole("heading", { name: "Nachhall" })).toBeFocused();
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("switch").click();
  await page.setViewportSize({ width: 1280, height: 840 });
  await expect(panel(page)).toContainText("Unknown of 2");
  await panel(page).screenshot({ path: info.outputPath("pools-en.png") });
  expect(spent()).toBe("1");
});
test("rejects forged, unaffordable, unknown and paused requests and binds the receipt to the link", async ({
  page,
}) => {
  await open(page);
  const session = (await (await page.request.get("/api/session")).json())
    .signOutId;
  const read = (
    await page.request.get("/api/character", {
      headers: { "X-Mira-Session": session },
    })
  ).headers();
  const target = read["x-mira-character"] ?? "";
  const post = async (change: Record<string, unknown>, character = target) =>
    (
      await page.request.post("/api/play", {
        headers: {
          "X-Mira-Session": session,
          "X-Mira-Start": read["x-mira-start"] ?? "",
          "X-Mira-Character": character,
          "X-Mira-Request": "spend-counter",
          Origin: new URL(page.url()).origin,
        },
        data: {
          version: read["x-mira-slot-version"],
          id: crypto.randomUUID(),
          sourceId: "arcana:class:ranger:2024",
          key: "focus",
          linkKey: "leap",
          remaining: 5,
          amount: 2,
          ...change,
        },
      })
    ).status();

  expect(await post({ sourceId: "other" })).toBe(409);
  expect(
    await post({
      sourceId: "mist",
      key: "veil",
      linkKey: undefined,
      remaining: 2,
    }),
  ).toBe(409);
  expect(await post({}, "a".repeat(64))).toBe(404);
  expect(await post({ linkKey: "guard" })).toBe(409);
  expect(await post({ linkKey: undefined, amount: 5 })).toBe(409);
  expect(await post({ linkKey: "other" })).toBe(409);
  const id = crypto.randomUUID();
  expect(await post({ id })).toBe(204);
  expect(await post({ id })).toBe(204);
  expect(await post({ id, linkKey: undefined })).toBe(409);
  await page.reload();
  await page.getByRole("button", { name: "Pausieren" }).click();
  await expect(page.getByRole("button", { name: "Fortsetzen" })).toBeEnabled();
  await expect(choose(page)).toHaveCount(0);
  expect(await post({ remaining: 3 })).toBe(409);
  expect(spent()).toBe("1");
});
test("serializes concurrent claims down to the last available points", async ({
  page,
  browser,
}) => {
  await open(page);
  const peer = await browser.newPage({ locale: "de-DE" });
  await open(peer, false);
  const both = [page, peer];
  for (const p of both) {
    await choose(p).click();
    await pool(p).getByLabel("Verbrauch · Punkte").fill("4");
  }
  waitForBoth("slot_spends");
  const replies = Promise.all(
    both.map((p) => p.waitForResponse("**/api/play")),
  );
  await Promise.all(both.map((p) => confirm(p).click()));
  expect((await replies).map((r) => r.status()).sort()).toEqual([204, 409]);
  for (const p of both)
    await expect(pool(p)).toContainText("Mindestbestand erreicht");
  expect(spent()).toBe("1");
  await peer.close();
});

for (const held of [true, false]) {
  test(
    "discards a late first sheet in a peer tab while the saved marker is held: " +
      held,
    async ({ page, context }) => {
      await open(page);
      const peer = await context.newPage();
      let captured!: () => void;
      let release!: () => void;
      const first = new Promise<void>((resolve) => {
        captured = resolve;
      });
      const delay = new Promise<void>((resolve) => {
        release = resolve;
      });
      await peer.route(
        "**/api/character",
        async (route) => {
          const old = await route.fetch();
          captured();
          await delay;
          await route.fulfill({ response: old });
        },
        { times: 1 },
      );
      await peer.goto("/sheet");
      await first;
      let deliver!: () => void;
      const saved = new Promise<void>((resolve) => {
        deliver = resolve;
      });
      if (held)
        await page.route(
          "**/api/character",
          async (route) => {
            const latest = await route.fetch();
            await saved;
            await route.fulfill({ response: latest });
          },
          { times: 1 },
        );
      try {
        await choose(page, 1).click();
        await confirm(page).click();
        const savedHere = () =>
          page.evaluate(() =>
            Object.keys(localStorage).some(
              (k) =>
                k.includes(":slots:") &&
                JSON.parse(localStorage.getItem(k) ?? "null")?.state ===
                  "saved",
            ),
          );
        if (held) await expect.poll(savedHere).toBe(true);
        else {
          await expect(counts(page)).toHaveText(after);
          await expect.poll(savedHere).toBe(false);
        }
        const refreshed = peer.waitForRequest("**/api/character");
        release();
        await refreshed;
        await expect(counts(peer)).toHaveText(after);
        expect(spent()).toBe("1");
      } finally {
        release();
        deliver();
        await peer.close();
      }
    },
  );
}
test("never confirms an earlier amount after local storage rejects the edit", async ({
  page,
}) => {
  await open(page);
  await choose(page).click();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.includes(":slots:")) {
        Storage.prototype.setItem = original;
        throw new DOMException("full", "QuotaExceededError");
      }
      original.call(this, key, value);
    };
  });
  const input = pool(page).getByLabel("Verbrauch · Punkte");
  await input.fill("2");
  await expect(input).toHaveValue("2");
  await expect(confirm(page)).toBeDisabled();
  await expect(pool(page)).toContainText("nicht gesichert");
  await input.fill("3");
  await expect(confirm(page)).toBeEnabled();
  await confirm(page).click();
  await expect(counts(page).first()).toHaveText("2 von 5 · Punkte");
  expect(spent()).toBe("1");
});
