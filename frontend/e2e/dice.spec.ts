import { test, expect, type Page } from "@playwright/test";
import { sql, at, start, hour } from "./sessionFixture";
import { resourceChecks, waitForBoth } from "./resourceChecks";
test.setTimeout(75000);
const panel = (page: Page) =>
  page.getByRole("region", { name: /Trefferwürfel|Hit dice/ });
const choose = (page: Page, index = 0) =>
  panel(page)
    .getByRole("article")
    .nth(index)
    .getByRole("button", { name: "Verbrauch eintragen" });
const confirm = (page: Page) =>
  panel(page).getByRole("button", { name: "Verbrauch bestätigen" });
const counts = (page: Page) => panel(page).locator(".balance");
const { open, spent } = resourceChecks({
  panel,
  counts,
  choose,
  confirm,
  kind: "dice",
  initial: ["3 von 3", "2 von 2"],
  after: ["3 von 3", "1 von 2"],
  independent: ["2 von 3", "1 von 2"],
});
test("records one d8, preserves the other class and keeps invalid entries editable", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await open(page);
  at(1);
  await expect(panel(page)).toContainText("Erholung nach langer Rast");
  await expect(counts(page)).toHaveText(["3 von 3", "2 von 2"]);
  await choose(page, 1).tap();
  const input = panel(page).getByLabel("Verbrauchte Würfel");
  await expect(input).toBeFocused();
  await expect(panel(page)).toContainText("Danach übrig: 1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await panel(page).screenshot({ path: info.outputPath("dice-de.png") });
  await confirm(page).press("Enter");
  await expect(counts(page)).toHaveText(["3 von 3", "1 von 2"]);
  await page.reload();
  await expect(counts(page)).toHaveText(["3 von 3", "1 von 2"]);
  await expect(page.locator(".play time").last()).toHaveAttribute(
    "datetime",
    new Date(start + hour).toISOString(),
  );
  await choose(page, 1).click();
  for (const amount of ["0", "-1", "1.5", "2"]) {
    await input.fill(amount);
    await expect(input).toHaveValue(amount);
    await expect(confirm(page)).toBeDisabled();
    await expect(panel(page)).toContainText("Gib 1 ein.");
  }
  await page.reload();
  await expect(input).toHaveValue("2");
  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("switch").tap();
  await page.setViewportSize({ width: 1280, height: 840 });
  await panel(page).screenshot({ path: info.outputPath("dice-en.png") });
  expect(
    sql(
      "SELECT c.revision-o.revision,c.data-'hitDice'=o.data-'hitDice',p.starting_state->'character'->'hitDice'=o.data->'hitDice' FROM app.characters c JOIN app.original_slots o USING(id) CROSS JOIN app.play_sessions p",
    ),
  ).toBe("1|t|t");
  expect(spent()).toBe("1");
});
test("allows local edits during a refresh and reconciles the original balance", async ({
  page,
}) => {
  await open(page);
  const input = panel(page).getByLabel("Verbrauchte Würfel");
  for (const changed of [false, true]) {
    if (changed)
      sql(
        "UPDATE app.characters SET data=jsonb_set(data,'{hitDice,1,remaining}','1'),revision=revision+1",
      );
    let capture!: () => void;
    let deliver!: () => void;
    const captured = new Promise<void>((resolve) => {
      capture = resolve;
    });
    const release = new Promise<void>((resolve) => {
      deliver = resolve;
    });
    await page.route(
      "**/api/character",
      async (route) => {
        const response = await route.fetch();
        capture();
        await release;
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await captured;
    try {
      await choose(page, 1).click();
      await input.fill("2");
      await expect(confirm(page)).toBeDisabled();
      if (changed) await input.fill("0");
      else await panel(page).getByRole("button", { name: "Verwerfen" }).click();
    } finally {
      deliver();
    }
    if (!changed) {
      await expect(
        page.getByRole("button", { name: "Pausieren" }),
      ).toBeEnabled();
      await expect(page.getByRole("alert")).toHaveCount(0);
    }
  }
  await expect(counts(page)).toHaveText(["3 von 3", "1 von 2"]);
  await expect(panel(page)).toContainText("Vorher: 2. Eingabe: 0");
  expect(spent()).toBe("0");
});
test("arbitrates competing spends of both d8", async ({ page, browser }) => {
  await open(page);
  const peer = await browser.newPage({ locale: "de-DE" });
  await open(peer, false);
  const both = [page, peer];
  for (const p of both) {
    await choose(p, 1).click();
    await panel(p).getByLabel("Verbrauchte Würfel").fill("2");
  }
  waitForBoth("slot_spends");
  const replies = Promise.all(
    both.map((p) => p.waitForResponse("**/api/play")),
  );
  await Promise.all(both.map((p) => confirm(p).click()));
  const codes = (await replies).map((r) => r.status());
  expect(codes.slice().sort()).toEqual([204, 409]);
  for (const p of both)
    await expect(counts(p)).toHaveText(["3 von 3", "0 von 2"]);
  await expect(panel(codes[0] === 409 ? page : peer)).toContainText(
    "Stand geändert",
  );
  expect(spent()).toBe("1");
  await peer.close();
});
test("rejects foreign, unavailable, stale and paused dice and identifies the original receipt", async ({
  page,
}) => {
  sql("UPDATE app.characters SET data=data #- '{hitDice,1}'");
  await open(page);
  await expect(counts(page)).toHaveText(["3 von 3", "Unbekannt von 2"]);
  await expect(choose(page, 1)).toHaveCount(0);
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
          "X-Mira-Request": "spend-dice",
          Origin: new URL(page.url()).origin,
        },
        data: {
          version: read["x-mira-slot-version"],
          id: crypto.randomUUID(),
          classId: "arcana:class:ranger:2024",
          die: 10,
          remaining: 3,
          amount: 1,
          ...change,
        },
      })
    ).status();
  expect(await post({ classId: "other" })).toBe(409);
  expect(
    await post({ classId: "arcana:class:warlock:2024", die: 8, remaining: 2 }),
  ).toBe(409);
  expect(await post({}, "a".repeat(64))).toBe(404);
  for (const amount of [0, -1, 1.5]) expect(await post({ amount })).toBe(400);
  expect(await post({ amount: 4 })).toBe(409);
  const id = crypto.randomUUID();
  expect(await post({ id })).toBe(204);
  expect(await post({ id })).toBe(204);
  expect(await post({ id, amount: 2 })).toBe(409);
  await page.reload();
  await page.getByRole("button", { name: "Pausieren" }).click();
  await expect(page.getByRole("button", { name: "Fortsetzen" })).toBeEnabled();
  await expect(choose(page)).toHaveCount(0);
  expect(await post({ remaining: 2 })).toBe(409);
  await page.getByRole("button", { name: "Fortsetzen" }).click();
  await expect(choose(page)).toBeEnabled();
  expect(await post({ remaining: 2 })).toBe(409);
  expect(spent()).toBe("1");
});

test("keeps a dice proposal valid across a slot spend and shares the receipt namespace", async ({
  page,
}) => {
  await open(page);
  const slots = page.getByRole("region", { name: "Zauberplätze" });
  await choose(page, 1).click();
  const slotRequest = page.waitForRequest(
    (r) => r.headers()["x-mira-request"] === "spend-slot",
  );
  await slots.getByRole("button", { name: "Platz ausgeben" }).first().click();
  await slots.getByRole("button", { name: "1 Platz bestätigen" }).click();
  const slot = await slotRequest;
  await expect(slots.locator("dd").first()).toHaveText("2 von 3");
  const diceRequest = page.waitForRequest(
    (r) => r.headers()["x-mira-request"] === "spend-dice",
  );
  await confirm(page).click();
  const dice = await diceRequest;
  await expect(counts(page)).toHaveText(["3 von 3", "1 von 2"]);
  expect(dice.postDataJSON().version).toBe(slot.postDataJSON().version);
  const headers = dice.headers();
  const reused = await page.request.post("/api/play", {
    headers: {
      "X-Mira-Session": headers["x-mira-session"] ?? "",
      "X-Mira-Start": headers["x-mira-start"] ?? "",
      "X-Mira-Character": headers["x-mira-character"] ?? "",
      "X-Mira-Request": "spend-dice",
      Origin: new URL(page.url()).origin,
    },
    data: { ...dice.postDataJSON(), id: slot.postDataJSON().id, remaining: 1 },
  });
  expect(reused.status()).toBe(409);
  expect(spent()).toBe("2");
  await page.reload();
  await expect(counts(page)).toHaveText(["3 von 3", "1 von 2"]);
});
