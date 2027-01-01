import { expect, test, type Page } from "@playwright/test";
async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()?.width,
  );
  expect(
    await page
      .locator("article th,article td,article dd")
      .evaluateAll((nodes) =>
        nodes.every((node) => node.scrollWidth <= node.clientWidth + 1),
      ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath(name + ".png"),
    fullPage: true,
  });
}
export async function checkProfile(
  page: Page,
  width: number,
  theme: "light" | "dark",
) {
  await page.setViewportSize({ width, height: 840 });
  if (theme === "light") await page.getByRole("switch").tap();
  const article = page.getByRole("article");
  await expect(article.locator("dt")).toHaveText([
    "Trefferpunkte",
    "Initiative",
  ]);
  await expect(article.locator("dd")).toHaveText([
    /Festwert\s*45\s*oder\s*Wurf\s*6W10 \+ 12/,
    /Festwert\s*10\s*oder\s*Modifikator\s*\+0/,
  ]);
  await expect(article).toContainText("(auch bei Ebbe)");
  await expect(article).toContainText("Wächter der Küste · S. 24");
  await expect(article.getByRole("button")).toHaveCount(0);
  await capture(page, "profile-de");
  await page
    .getByRole("group")
    .getByRole("button", { name: "English" })
    .press("Enter");
  await expect(article.locator("dd")).toHaveText([
    /Fixed\s*45\s*or\s*Roll\s*6d10 \+ 12/,
    /Fixed\s*10\s*or\s*Modifier\s*\+0/,
  ]);
  await expect(article).toContainText("Coastal guardians · p. 29");
  await capture(page, "profile-en");
  await page.addStyleTag({ content: "html{font-size:150%}" });
  await capture(page, "profile-en-large");
}
export async function checkForms(
  page: Page,
  width: number,
  theme: "light" | "dark",
) {
  await page.setViewportSize({ width, height: 840 });
  if (theme === "light") await page.getByRole("switch").tap();
  const article = page.getByRole("article");
  const select = article.getByRole("combobox");
  await expect(select).toHaveValue("");
  const table = article.getByRole("table");
  await expect(table.getByRole("row").nth(1).locator("th,td")).toHaveText([
    "Kristall",
    "0,5 kg",
    "10 GM",
  ]);
  await expect(table.getByRole("row").nth(2).locator("th,td")).toHaveText([
    "Stab",
    "2 kg",
    "5 GM",
  ]);
  await expect(table.getByRole("row").nth(3).locator("th,td")).toHaveText([
    "Muschel",
    "Nicht freigegeben",
    "Unbekannt",
  ]);
  await expect(article).toContainText("Fokusformen · S. 12");
  if (width === 320) {
    await page.evaluate(() => document.fonts.ready);
    const headings = table.locator("thead th span");
    await expect(headings).toHaveCount(2);
    for (const heading of await headings.all()) {
      const offset = await heading.evaluate((label) => {
        const icon = label.querySelector("svg")!.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(label.lastChild!);
        const word = range.getBoundingClientRect();
        return Math.abs(
          icon.left + icon.width / 2 - word.left - word.width / 2,
        );
      });
      expect(offset).toBeLessThan(1);
    }
  }
  await capture(page, "forms-de");
  await select.press("ArrowDown");
  await expect(article.locator("dd")).toHaveText(["0,5 kg", "10 GM"]);
  await expect(select).toBeFocused();
  await expect(select).not.toHaveCSS("outline-style", "none");
  await capture(page, "crystal-de");
  await page.getByRole("group").getByRole("button", { name: "English" }).tap();
  await expect(article.locator("dd")).toHaveText(["0.5 kg", "10 GP"]);
  await expect(article).toContainText("Focus forms · p. 15");
  await select.selectOption({ label: "Staff" });
  await expect(article.locator("dd")).toHaveText(["2 kg", "5 GP"]);
  await capture(page, "staff-en");
  await select.selectOption("");
  await expect(table.getByRole("row").nth(1).locator("th,td")).toHaveText([
    "Crystal",
    "0.5 kg",
    "10 GP",
  ]);
  await expect(table.getByRole("row").nth(2).locator("th,td")).toHaveText([
    "Staff",
    "2 kg",
    "5 GP",
  ]);
  await capture(page, "forms-en");
  await page.addStyleTag({ content: "html{font-size:150%}" });
  await capture(page, "forms-en-large");
}
