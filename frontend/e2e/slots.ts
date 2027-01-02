import { expect, type Page, type TestInfo } from "@playwright/test";
import { fixture } from "./refresh";

export async function checkSlots(page: Page, info: TestInfo) {
  const snapshot = process.env.MIRA_TEST_SNAPSHOT;
  if (!snapshot) throw Error("Missing isolated snapshot");
  const current = () => fixture(snapshot);
  const initial = current();
  await page.setViewportSize({ width: 320, height: 820 });
  const response = page.waitForResponse("**/api/character");
  await page.goto("/sheet");
  const dto = await (await response).json();
  expect(dto.definitions).toContainEqual(
    expect.objectContaining({
      type: "item",
      data: expect.objectContaining({
        spells: [{ key: "glow", spellId: "arcana:spell:glow:2024" }],
      }),
    }),
  );
  const slots = page.getByRole("region", { name: /Zauberplätze|Spell slots/ });
  const counts = slots.locator("dd");
  const shared = slots.locator("article").first();
  await expect(counts).toHaveText(["4 von 4", "2 von 2", "1 von 1"]);
  await expect(slots.locator("dt")).toHaveText(["Grad 1", "Grad 2", "Grad 2"]);
  await expect(shared).toContainText("Magier 2024");
  await expect(shared).toContainText("Waldläufer 2024");
  await expect(shared).toContainText("Erholung nach langer Rast");
  await expect(slots.locator("article").last()).toContainText(
    "Erholung nach kurzer oder langer Rast",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({
    path: info.outputPath("slots-de.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "English" }).tap();
  await expect(counts).toHaveText(["4 of 4", "2 of 2", "1 of 1"]);
  await expect(slots).toContainText("Warlock 2024");
  await expect(shared).toContainText("Ranger 2024");
  await page.getByRole("switch").tap();
  await page.setViewportSize({ width: 1280, height: 840 });
  await page.screenshot({
    path: info.outputPath("slots-en.png"),
    fullPage: true,
  });
  expect(current()).toBe(initial);
  const change = async (expression: string, expected: string[]) => {
    fixture("UPDATE app.characters SET revision=revision+1,data=" + expression);
    const before = current();
    const response = page.waitForResponse("**/api/character");
    await page.reload();
    expect((await response).status()).toBe(200);
    await expect(counts).toHaveText(expected);
    expect(current()).toBe(before);
  };
  await page.getByRole("button", { name: "Deutsch" }).click();
  await change(
    `jsonb_set(data,'{slotBalances}','[{"rank":1,"remaining":0},{"rank":2,"remaining":1,"pactSourceId":"arcana:class:warlock:2024"}]')`,
    ["0 von 4", "Unbekannt von 2", "1 von 1"],
  );
  await expect(shared).toContainText("kein Restbestand");
  await page.getByRole("button", { name: "English" }).focus();
  await page.keyboard.press("Enter");
  await expect(counts).toHaveText(["0 of 4", "Unknown of 2", "1 of 1"]);
  await page.getByRole("button", { name: "Deutsch" }).tap();
  await change(
    `jsonb_set(replace(data::text,'arcana:class:ranger:2024','arcana:class:ranger:2014')::jsonb,'{slotBalances}','[{"rank":1,"remaining":3},{"rank":2,"remaining":1,"pactSourceId":"arcana:class:warlock:2024"}]')`,
    ["3 von 3", "1 von 1"],
  );
  await expect(shared).toContainText("Waldläufer 2014");
  await expect(shared.getByText("Grad 2")).toHaveCount(0);
  const refresh = async () => {
    await page.getByRole("button", { name: "Verbunden" }).click();
    const read = page.waitForResponse("**/api/character");
    await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
    expect((await read).status()).toBe(200);
  };
  fixture(
    `UPDATE app.characters SET revision=revision+1,data=replace(data::text,'arcana:class:ranger:2014','arcana:class:ranger:2024')::jsonb`,
  );
  const updated = current();
  await refresh();
  await expect(shared.locator("mark")).toHaveText(["2024", "von 4"]);
  await slots.screenshot({ path: info.outputPath("slots-refresh.png") });
  await expect(counts).toHaveText(["3 von 4", "Unbekannt von 2", "1 von 1"]);
  await refresh();
  await expect(slots.locator("mark")).toHaveCount(0);
  expect(current()).toBe(updated);
  await change(`data #- '{levels,4}' #- '{slotBalances}'`, [
    "Unbekannt von 4",
    "Unbekannt von 2",
  ]);
  await change(
    `jsonb_set(data #- '{levels,0}','{levels,0}',(data#>'{levels,1}')-'hitPointRoll'-'hitPointRollAdjustment')`,
    ["Unbekannt von 3"],
  );
  await change(
    `jsonb_set(data,'{levels,2,selections,subclass}','"arcana:subclass:moon:2024"')`,
    ["Unbekannt von 1"],
  );
  await expect(shared).toContainText("Mondwächter 2024");
  await expect(shared.locator("dt")).toHaveText(["Grad 2"]);
  // The three remaining core ranger levels grant neither the arcana path nor the level-four feat.
  await change(
    `replace((data #- '{levels,2,selections}')::text,'arcana:class:ranger:2024','core:class:ranger:2024')::jsonb`,
    [],
  );
  await expect(
    page.getByRole("heading", { name: "Mira Thalwind" }),
  ).toBeVisible();
  await expect(slots).toHaveCount(0);
}
