import { expect, type Page, type TestInfo } from "@playwright/test";

export async function checkCharacterEntry(page: Page, info: TestInfo) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const start = page.getByRole("button", { name: "Figur erfassen" });
  await start.press("Enter");
  const name = page.getByLabel("Name der Figur");
  await expect(name).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("alert")).toContainText("Namen");
  const scores = page
    .getByRole("group", { name: "Grundwerte" })
    .getByRole("textbox");
  await expect(scores).toHaveCount(6);
  await expect(scores.first()).toBeFocused();
  await expect(scores.first()).not.toHaveCSS("outline-style", "none");
  for (const [i, value] of ["12", "15", "10", "8", "14", "11"].entries())
    await scores.nth(i).fill(value);
  await page.getByRole("checkbox", { name: /Standard 2024/ }).check();
  await page.getByLabel("Persönliches TP-Maximum").fill("97");
  await page.getByLabel("Zusätzliche Sprache").fill("Gnomisch");
  const longName = "Nera " + "Morgenstern".repeat(12);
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
          page.getByLabel(
            english ? "Personal HP maximum" : "Persönliches TP-Maximum",
          ),
        ).toHaveValue("97");
        await expect(
          page.getByLabel(english ? "Extra language" : "Zusätzliche Sprache"),
        ).toHaveValue("Gnomisch");
        const field = page.getByLabel(english ? "Strength" : "Stärke");
        await field.tap();
        await expect(field).toHaveValue(english ? "13" : "12");
        await field.fill(english ? "12" : "13");
        await expect(page.getByRole("alert")).toContainText(
          english ? "name" : "Namen",
        );
        await expect(page.getByLabel("Charisma")).toHaveValue("11");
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
  await page.getByLabel("Character name").fill(longName);
  await page.getByRole("button", { name: "Deutsch" }).tap();
  await expect(name).toHaveValue(longName);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Entwurf verwerfen" }).tap();
  await expect(start).toBeFocused();
  await start.tap();
  await expect(name).toHaveValue("");
  await expect(scores.first()).toHaveValue("");
  await page.getByRole("button", { name: "Entwurf verwerfen" }).click();
}
