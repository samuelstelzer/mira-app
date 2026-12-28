import { expect, test, type Page } from "@playwright/test";

export async function checkConnection(page: Page, loadedAt: number) {
  const trigger = page.getByRole("button", { name: "Verbunden" });
  await page.getByRole("switch").focus();
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  await expect(trigger).not.toHaveCSS("outline-style", "none");
  await trigger.press("Enter");
  await page.keyboard.press("Tab");
  const refresh = page.getByRole("button", { name: "Jetzt aktualisieren" });
  await expect(refresh).toBeFocused();
  await expect(refresh).not.toHaveCSS("outline-style", "none");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect((await trigger.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await trigger.tap();
  const panel = page.getByRole("complementary");
  await expect(panel.locator("time")).toHaveAttribute(
    "datetime",
    new Date(loadedAt).toISOString(),
  );
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const theme of ["dark", "light"]) {
      for (const language of ["de", "en"]) {
        const en = language === "en";
        await expect(page.getByRole("switch")).toHaveAttribute(
          "aria-checked",
          String(theme === "dark"),
        );
        await expect(panel.locator("dd")).toHaveText([
          en ? "Connected" : "Verbunden",
          /\d/,
          en ? "Unknown" : "Unbekannt",
          en ? "None" : "Keine",
        ]);
        const action = panel.getByRole("button", {
          name: en ? "Refresh now" : "Jetzt aktualisieren",
        });
        await panel
          .getByRole("button", { name: en ? "Connected" : "Verbunden" })
          .press("Tab");
        await expect(action).toBeFocused();
        await expect(action).toBeInViewport({ ratio: 1 });
        expect((await action.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: test
            .info()
            .outputPath(`connection-${width}-${theme}-${language}.jpg`),
          fullPage: true,
        });
        await page
          .getByRole("button", { name: en ? "Deutsch" : "English" })
          .click();
      }
      await page.getByRole("switch").click();
    }
  }
}
