import { expect, type Page } from "@playwright/test";

export async function checkCatalogueChoices(page: Page) {
  const groups = page.getByRole("listitem");
  const selected = page.getByRole("button", { pressed: true });
  await expect(groups.first()).toHaveText(/Abendnebel.*Nebel/);
  await expect(groups.nth(1)).toHaveText(/Beacon\s*EN/);
  await expect(selected).toHaveCount(0);
  const pair = groups.filter({ hasText: "Segnen" }).filter({ hasText: "2014" });
  await expect(pair.getByText("Segnen", { exact: true })).toHaveCount(1);
  await expect(pair.getByRole("button")).toHaveCount(2);
  await expect(groups.filter({ hasText: "Segnen" })).toHaveCount(2);
  const choices = [
    [
      "bless:2014",
      /Zauber.*Segnen.*2014.*Salt Atlas/,
      /Spell.*Bless.*2014.*Salt Atlas/,
    ],
    [
      "bless:2024",
      /Zauber.*Segnen.*2024.*Salt Atlas/,
      /Spell\s+Bless\s+2024.*Salt Atlas/,
    ],
    [
      "hill-bless:2024",
      /Zauber.*Segnen.*2024.*Hill Almanac/,
      /Spell\s+Bless\s+2024.*Hill Almanac/,
    ],
    ["mist-veil:2014", /Zauber.*Abendnebel.*2014/, /Spell.*Mist Veil.*2014/],
    ["mist:2024", /Zauber.*Nebel.*2024/, /Spell.*Mist.*2024/],
  ] as const;
  for (const [suffix, de, en] of choices) {
    const id = "lantern:spell:" + suffix;
    const german = page.getByRole("button", { name: de });
    await german.press("Space");
    await expect(german).toBeFocused();
    await expect(german).not.toHaveCSS("outline-style", "none");
    await expect(selected).toHaveAttribute("value", id);
    await page.getByRole("button", { name: "English" }).tap();
    const english = page.getByRole("button", { name: en });
    await expect(english).toHaveAttribute("aria-pressed", "true");
    await expect(selected).toHaveAttribute("value", id);
    await english.tap();
    await expect(selected).toHaveCount(0);
    await english.tap();
    await expect(selected).toHaveAttribute("value", id);
    await page.getByRole("button", { name: "Deutsch" }).tap();
    await expect(german).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.getByRole("article")).toHaveCount(0);
}
