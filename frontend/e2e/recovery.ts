import { expect, test, type Page } from "@playwright/test";

export async function checkWarning(page: Page, loadedAt: number) {
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Keine Verbindung zum Netzwerk.");
  await expect(alert.locator("time")).toHaveAttribute(
    "datetime",
    new Date(loadedAt).toISOString(),
  );
  const retry = page.getByRole("button", { name: "Erneut versuchen" });
  await page.getByRole("switch").focus();
  await page.keyboard.press("Tab");
  await expect(retry).toBeFocused();
  await expect(retry).not.toHaveCSS("outline-style", "none");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const theme of ["dark", "light"]) {
      for (const language of ["de", "en"]) {
        const english = language === "en";
        await expect(alert).toContainText(
          english ? "Read only · Last updated" : "Nur lesbar · Stand vom",
        );
        await expect(page.getByRole("switch")).toHaveAttribute(
          "aria-checked",
          String(theme === "dark"),
        );
        await expect(page.getByText("42", { exact: true })).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: test
            .info()
            .outputPath(`recovery-${width}-${theme}-${language}.jpg`),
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

export async function pauseClock(page: Page) {
  const start = Date.UTC(2026, 11, 28);
  await page.clock.install({ time: start });
  const now = start + 60_000;
  await page.clock.pauseAt(now);
  return now;
}
