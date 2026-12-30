import { test, expect, type Page } from "@playwright/test";

export const panel = (page: Page) => page.locator("[data-damage]");
export const field = (page: Page) => panel(page).getByRole("textbox");
export function drafts(page: Page) {
  return page.evaluate(() =>
    Object.keys(localStorage)
      .filter((key) => key.includes(":damage:"))
      .map((key) => localStorage.getItem(key)),
  );
}
export async function begin(page: Page, amount = "8") {
  await panel(page).getByRole("button").click();
  await field(page).fill(amount);
}

export async function presentation(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const mobile of [true, false]) {
    await page.setViewportSize(
      mobile ? { width: 320, height: 820 } : { width: 1280, height: 940 },
    );
    for (const english of [false, true]) {
      if (english) await page.getByRole("button", { name: "English" }).click();
      const section = panel(page);
      const input = field(page);
      const activate = async () =>
        mobile
          ? section.getByRole("button").tap()
          : section.getByRole("button").press("Enter");
      await activate();
      await expect(input).toBeFocused();
      await page.keyboard.type("8");
      await expect(section.locator("dd")).toHaveText([
        "35 / 60 → 32 / 60",
        "5 → 0",
        "5",
        "3",
        "0",
      ]);
      await expect(section).toContainText(
        english ? "Unsent" : "Nicht gesendet",
      );
      await expect(section).toContainText(english ? "Absorbed" : "Aufgefangen");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(page.viewportSize()?.width);
      await page
        .locator("main img")
        .evaluateAll((images) =>
          Promise.all(
            images.map((image) => (image as HTMLImageElement).decode()),
          ),
        );
      await page.screenshot({
        path: test
          .info()
          .outputPath(
            (mobile ? "phone" : "desktop") + (english ? "-en" : "-de") + ".png",
          ),
        fullPage: true,
      });
      await input.fill("4");
      await expect(section.locator("dd")).toHaveText([
        "35 / 60 → 35 / 60",
        "5 → 1",
        "4",
        "0",
        "0",
      ]);
      if (!mobile) {
        await page.keyboard.press("Tab");
        await expect(section.getByRole("button")).toBeFocused();
      }
      await activate();
      await expect(input).toHaveCount(0);
      await expect(section.getByRole("button")).toBeFocused();
      if (english) await page.getByRole("button", { name: "Deutsch" }).click();
      await page.getByRole("switch").click();
    }
    await page.getByRole("switch").click();
  }
}
