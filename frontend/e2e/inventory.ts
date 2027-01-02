import { expect, test, type Page } from "@playwright/test";
import { fixture } from "./sheetFixture";
import { pauseClock } from "./recovery";

const sword = "00000000-0000-4000-8000-000000000200";
const first = "00000000-0000-4000-8000-000000000201";
const second = "00000000-0000-4000-8000-000000000202";
export async function refresh(page: Page) {
  await page.getByRole("button", { name: "Verbunden" }).click();
  const response = page.waitForResponse("**/api/character");
  await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
  expect((await response).status()).toBe(200);
}
export async function checkInventory(page: Page, other: Page) {
  const snapshot = process.env.MIRA_TEST_SNAPSHOT;
  if (!snapshot) throw new Error("Missing snapshot query");
  fixture("DELETE FROM app.items");
  const empty = fixture(snapshot);
  await pauseClock(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/sheet");
  await expect(page.getByText("Das Inventar ist leer.")).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("empty.png"),
    fullPage: true,
  });
  expect(fixture(snapshot)).toBe(empty);
  fixture(`INSERT INTO homebrew.entries(id,rule_context_id,type,data)
    SELECT '${sword}',rule_context_id,'item','{"spells":[],"translations":{"de":{"name":"Langschwert"},"en":{"name":"Longsword"}}}' FROM app.characters;
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
    SELECT copy,id,'${sword}',1,false,false FROM app.characters CROSS JOIN (VALUES ('${first}'::uuid),('${second}'::uuid)) copies(copy)`);
  const before = fixture(snapshot);
  const read = page.waitForResponse("**/api/character");
  await refresh(page);
  const body = await (await read).json();
  expect(
    body.definitions.filter((d: { type: string }) => d.type === "item"),
  ).toEqual([
    {
      id: sword,
      type: "item",
      origin: "homebrew",
      data: {
        spells: [],
        translations: {
          de: { name: "Langschwert" },
          en: { name: "Longsword" },
        },
      },
    },
  ]);
  await checkCopies(page);
  expect(fixture(snapshot)).toBe(before);
  await page.reload();
  await expect(page.getByRole("radio")).toHaveCount(2);
  expect(fixture(snapshot)).toBe(before);
  await pauseClock(other);
  await other.goto("/sheet");
  await other.getByLabel("E-Mail-Adresse").fill("Sam.a+Table@example.test");
  await other.locator("input[name=password]").fill("Café at the table ");
  await other.getByRole("button", { name: "Anmelden", exact: true }).click();
  const chosen = other.getByRole("radio", { name: /Langschwert.*000202/ });
  await chosen.check();
  await refresh(other);
  await expect(chosen).toBeChecked();
  await expect(chosen).toHaveValue(second);
  expect(fixture(snapshot)).toBe(before);
  fixture(`DELETE FROM app.items WHERE id='${second}'`);
  const after = fixture(snapshot);
  await refresh(other);
  await expect(other.getByRole("status")).toContainText(second);
  await expect(other.getByRole("radio")).not.toBeChecked();
  await expect(other.getByRole("radio")).toHaveValue(first);
  await other.screenshot({
    path: test.info().outputPath("missing.png"),
    fullPage: true,
  });
  await refresh(page);
  await expect(page.getByRole("radio")).toHaveValue(first);
  expect(fixture(snapshot)).toBe(after);
}

export async function checkCopies(page: Page) {
  const a = page.getByRole("radio", { name: /Langschwert.*000201.*Menge 1/ });
  const b = page.getByRole("radio", { name: /Langschwert.*000202.*Menge 1/ });
  await a.tap();
  await expect(a).toBeChecked();
  await expect(a).toHaveValue(first);
  await a.press("ArrowDown");
  await expect(b).toBeFocused();
  await expect(b).not.toHaveCSS("outline-style", "none");
  await expect(a).not.toBeChecked();
  await expect(b).toBeChecked();
  await expect(b).toHaveValue(second);
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const mode of ["dark", "light"]) {
      await expect(page.getByRole("switch")).toHaveAttribute(
        "aria-checked",
        String(mode === "dark"),
      );
      for (const english of [false, true]) {
        const row = english
          ? page.getByRole("radio", { name: /Longsword.*000202.*Quantity 1/ })
          : b;
        await expect(row).toBeChecked();
        await expect(row).toHaveValue(second);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: test
            .info()
            .outputPath(
              `inventory-${width}-${mode}-${english ? "en" : "de"}.png`,
            ),
          fullPage: true,
        });
        await page
          .getByRole("button", { name: english ? "Deutsch" : "English" })
          .click();
      }
      await page.getByRole("switch").click();
    }
  }
}
