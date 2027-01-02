import { test, expect, type Page } from "@playwright/test";
import { resetResources, waitForBoth } from "./resourceChecks";
import { sql, at, start, hour } from "./sessionFixture";
resetResources();
test.setTimeout(75000);
async function open(page: Page, begin = true) {
  await page.goto("/sheet");
  await page.getByLabel("E-Mail-Adresse").fill("Sam.a+Table@example.test");
  await page.locator("input[name=password]").fill("Café at the table ");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  if (begin)
    await page.getByRole("button", { name: "Spielabend starten" }).click();
  await expect(page.getByRole("button", { name: "Pausieren" })).toBeEnabled();
}
const balances = () =>
  sql(
    `SELECT data #>> '{counters,0,remaining}',data #>> '{slotBalances,0,remaining}',data #>> '{slotBalances,1,remaining}',data #>> '{slotBalances,2,remaining}',(SELECT count(*) FROM app.slot_spends WHERE balance_index IS NOT NULL) FROM app.characters`,
  );
async function payments(page: Page) {
  const session = (await (await page.request.get("/api/session")).json())
    .signOutId;
  const read = (
    await page.request.get("/api/character", {
      headers: { "X-Mira-Session": session },
    })
  ).headers();
  return async (id: string, free: boolean, check = false) =>
    (
      await page.request.post("/api/play", {
        headers: {
          "X-Mira-Session": session,
          "X-Mira-Start": read["x-mira-start"] ?? "",
          "X-Mira-Character": read["x-mira-character"] ?? "",
          "X-Mira-Request":
            (check ? "check-" : "spend-") + (free ? "counter" : "slot"),
          Origin: new URL(page.url()).origin,
        },
        data: {
          version: read["x-mira-slot-version"],
          id,
          remaining: 1,
          ...(free
            ? {
                sourceId: "example:feat:star-step:2024",
                key: "freeUse",
                linkKey: "step",
                amount: 1,
              }
            : { rank: 1 }),
        },
      })
    ).status();
}
test("binds concurrent payments and all receipts to the single winning option", async ({
  page,
  browser,
}) => {
  await open(page);
  const post = await payments(page),
    id = crypto.randomUUID();
  expect(balances()).toBe("1|1|2|1|0");
  const peer = await browser.newPage({ locale: "de-DE" });
  await open(peer, false);
  const other = await payments(peer);
  waitForBoth("slot_spends");
  const results = await Promise.all([post(id, true), other(id, false)]);
  await peer.close();
  expect([...results].sort()).toEqual([204, 409]);
  const free = results[0] === 204;
  for (const check of [true, false]) {
    expect(await post(id, free, check)).toBe(204);
    expect(await post(id, !free, check)).toBe(409);
  }
  expect(balances()).toBe(free ? "0|1|2|1|1" : "1|0|2|1|1");
});
test("an empty allowance rejects without transferring the operation to the slot", async ({
  page,
}) => {
  await open(page);
  const post = await payments(page),
    id = crypto.randomUUID();
  expect(await post(crypto.randomUUID(), true)).toBe(204);
  expect(await post(id, true)).toBe(409);
  expect(await post(id, false)).toBe(409);
  expect(balances()).toBe("0|1|2|1|1");
  expect(await post(crypto.randomUUID(), false)).toBe(204);
  expect(balances()).toBe("0|0|2|1|2");
});

const panel = (page: Page) =>
  page.getByRole("region", {
    name: /Talent · Sternenschritt|Feat · Star Step/,
  });
const chooseFree = (page: Page) =>
  panel(page).getByRole("button", { name: "Gratisanwendung wählen" });
const chooseSlot = (page: Page) =>
  panel(page).getByRole("button", { name: "Zauberplatz wählen" });
const confirmFree = (page: Page) =>
  panel(page).getByRole("button", { name: "1 Gratisanwendung bestätigen" });
const confirmSlot = (page: Page) =>
  panel(page).getByRole("button", { name: "1 Zauberplatz bestätigen" });
for (const saved of [true, false]) {
  test(
    "recovers only the selected free use and requires a fresh slot decision, saved=" +
      saved,
    async ({ page, context, browser }, info) => {
      await page.setViewportSize({ width: 320, height: 820 });
      await open(page);
      at(1);
      await expect(panel(page).locator(".count")).toHaveText([
        "1 von 1",
        "1 von 4",
      ]);
      await expect(panel(page)).toContainText("Der Platz bleibt erhalten");
      await expect(panel(page)).toContainText(
        "Die Gratisanwendung bleibt unverändert",
      );
      await chooseFree(page).tap();
      await expect(confirmFree(page)).toBeFocused();
      await expect(panel(page)).toContainText(
        "Bleibt bei dieser Wahl unverändert",
      );
      await expect(chooseSlot(page)).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(320);
      if (saved)
        await panel(page).screenshot({
          path: info.outputPath("choice-de.png"),
        });
      let original = "";
      await page.route("**/api/play", async (route) => {
        expect(route.request().headers()["x-mira-request"]).toBe(
          "spend-counter",
        );
        if (saved) expect((await route.fetch()).status()).toBe(204);
        original = route.request().postData() ?? "";
        await route.abort();
      });
      await confirmFree(page).press("Enter");
      await expect.poll(() => original).not.toBe("");
      await page.close();
      const next = await context.newPage();
      const paid: string[] = [];
      next.on("request", (r) => {
        if (r.headers()["x-mira-request"]?.startsWith("spend-"))
          paid.push(r.postData() ?? "");
      });
      const check = next.waitForRequest("**/api/play");
      await next.goto("/sheet");
      expect((await check).headers()["x-mira-request"]).toBe("check-counter");
      expect((await check).postData()).toBe(original);
      await expect(chooseFree(next)).toBeEnabled();
      await expect(panel(next).locator(".count")).toHaveText([
        "0 von 1",
        "1 von 4",
      ]);
      expect(paid).toEqual(saved ? [] : [original]);
      await expect(next.locator(".play time").last()).toHaveAttribute(
        "datetime",
        new Date(start + hour).toISOString(),
      );
      at(1.25);
      await chooseFree(next).tap();
      await expect(panel(next).getByRole("alert")).toContainText(
        "Kein Platz wurde abgebucht",
      );
      expect(balances()).toBe("0|1|2|1|1");
      await chooseSlot(next).press("Enter");
      await expect(confirmSlot(next)).toBeFocused();
      await expect(
        next.getByText("Platzwahl beim Talent offen."),
      ).toBeVisible();
      expect(paid).toHaveLength(saved ? 0 : 1);
      if (saved) {
        await next.getByRole("button", { name: "English" }).tap();
        await next.getByRole("switch").tap();
        await next.setViewportSize({ width: 1280, height: 840 });
        await expect(panel(next)).toContainText("Shared slot · Rank 1");
        await panel(next).screenshot({
          path: info.outputPath("choice-en.png"),
        });
        await next.getByRole("button", { name: "Deutsch" }).tap();
      }
      await confirmSlot(next).tap();
      await expect(panel(next).locator(".count")).toHaveText([
        "0 von 1",
        "0 von 4",
      ]);
      const last = JSON.parse(paid.at(-1)!);
      expect(last.id).not.toBe(JSON.parse(original).id);
      expect(last.rank).toBe(1);
      expect(last.pactSourceId).toBeUndefined();
      await next.reload();
      await expect(panel(next).locator(".count")).toHaveText([
        "0 von 1",
        "0 von 4",
      ]);
      const peer = await browser.newPage({ locale: "de-DE" });
      await open(peer, false);
      await expect(panel(peer).locator(".count")).toHaveText([
        "0 von 1",
        "0 von 4",
      ]);
      await expect(peer.locator(".play time").last()).toHaveAttribute(
        "datetime",
        new Date(start + hour * 1.25).toISOString(),
      );
      await peer.close();
      expect(balances()).toBe("0|0|2|1|2");
      expect(
        sql(
          "SELECT c.revision-o.revision FROM app.characters c JOIN app.original_slots o USING(id)",
        ),
      ).toBe("2");
    },
  );
}
test("a resumed session needs a new preview of the same payment", async ({
  page,
}) => {
  await open(page);
  await chooseSlot(page).click();
  await page.reload();
  await expect(confirmSlot(page)).toBeEnabled();
  await page.getByRole("button", { name: "Pausieren" }).click();
  await page.getByRole("button", { name: "Fortsetzen", exact: true }).click();
  await expect(chooseFree(page)).toHaveCount(0);
  await panel(page).getByRole("button", { name: "Neu prüfen" }).click();
  await expect(confirmSlot(page)).toBeFocused();
  expect(balances()).toBe("1|1|2|1|0");
  await panel(page).getByRole("button", { name: "Verwerfen" }).click();
  await expect(chooseFree(page)).toBeEnabled();
  expect(balances()).toBe("1|1|2|1|0");
});
test("losing access before recovery clears the original payment without a retry", async ({
  page,
}) => {
  await open(page);
  await chooseSlot(page).click();
  const refreshed = page.waitForResponse("**/api/character");
  await page.route("**/api/play", (route) => route.abort());
  await confirmSlot(page).click();
  await refreshed;
  await expect(panel(page)).toContainText("Noch unbestätigt");
  const attempts: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/play")) attempts.push(r.url());
  });
  sql(
    "UPDATE app.characters SET owner_id=(SELECT id FROM app.accounts WHERE email='Jo@example.test')",
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Noch keine Figur" }),
  ).toBeVisible();
  expect(attempts).toEqual([]);
  await expect(panel(page)).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.includes(":slots:")),
    ),
  ).toBe(false);
  expect(balances()).toBe("1|1|2|1|0");
});
