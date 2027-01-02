import { expect, type Page, type TestInfo } from "@playwright/test";
export async function checkPartialSheet(page: Page, info: TestInfo) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const light of [false, true]) {
      const theme = page.getByRole("switch");
      if ((await theme.isChecked()) === light) await theme.tap();
      for (const english of [false, true]) {
        const change = page.getByRole("button", {
          name: english ? "English" : "Deutsch",
        });
        if (await change.isVisible()) await change.tap();
        await expect(
          page.getByText(english ? "Hit points" : "Trefferpunkte", {
            exact: true,
          }),
        ).toBeVisible();
        const unknown = english ? "Unknown" : "Unbekannt";
        await expect(
          page.locator("dl.scores").getByText(unknown, { exact: true }),
        ).toHaveCount(5);
        await expect(page.locator(".derived strong")).toHaveText([
          "13",
          unknown,
        ]);
        const armorLabel = page.locator(".derived span").first();
        await expect(armorLabel).toHaveText(
          english ? "Armor Class" : "Rüstungsklasse",
        );
        expect(
          await armorLabel.evaluate((label) => {
            const range = document.createRange();
            range.selectNodeContents(label);
            return range.getClientRects().length;
          }),
        ).toBe(1);
        await expect(page.getByText("+3", { exact: true })).toHaveCount(2);
        await expect(page.getByText("16", { exact: true })).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: info.outputPath(
            [width, light ? "light" : "dark", english ? "en" : "de"].join("-") +
              ".png",
          ),
          fullPage: true,
        });
      }
    }
  }
}
