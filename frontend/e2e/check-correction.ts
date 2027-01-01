import { expect, type Page, type TestInfo } from "@playwright/test";
export async function checkCorrection(
  page: Page,
  info: TestInfo,
  section: string,
  buttons = ["Korrektur speichern", "Save correction"],
) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".correction footer")).toBeVisible();
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    for (const light of [false, true]) {
      const theme = page.getByRole("switch");
      if ((await theme.isChecked()) === light) await theme.tap();
      for (const english of [false, true]) {
        const toggle = page.getByRole("button", {
          name: english ? "English" : "Deutsch",
          exact: true,
        });
        if (await toggle.isVisible()) await toggle.tap();
        const save = page.getByRole("button", {
          name: buttons[english ? 1 : 0],
          exact: true,
        });
        await expect(save).toBeEnabled();
        await save.focus();
        await save.press("Shift+Tab");
        await page.keyboard.press("Tab");
        await expect(save).toBeFocused();
        await expect(save).not.toHaveCSS("outline-style", "none");
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        const fits = await page
          .locator(".correction fieldset input")
          .evaluateAll((inputs) =>
            inputs.every(
              (input) =>
                input.getBoundingClientRect().right <=
                (input.closest("fieldset")?.getBoundingClientRect().right ??
                  0) +
                  1,
            ),
          );
        expect(fits).toBe(true);
        await page.screenshot({
          path: info.outputPath(
            [
              section,
              width,
              light ? "light" : "dark",
              english ? "en" : "de",
            ].join("-") + ".png",
          ),
          fullPage: true,
        });
      }
    }
  }
  const german = page.getByRole("button", { name: "Deutsch", exact: true });
  if (await german.isVisible()) await german.tap();
}
