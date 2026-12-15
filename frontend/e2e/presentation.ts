import { expect, test, type Page } from "@playwright/test";

export async function checkPresentation(page: Page) {
  const mode = page.getByRole("switch");
  const bar = page.getByRole("progressbar");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const dark of [true, false]) {
      for (const english of [false, true]) {
        await test.step(`${width} · ${dark ? "dark" : "light"} · ${english ? "EN" : "DE"}`, async () => {
          await expect(mode).toHaveAttribute("aria-checked", String(dark));
          await expect(mode).toHaveAccessibleName(
            english ? "Dark mode" : "Dunkelmodus",
          );
          await expect(
            page.getByRole("heading", { name: "Mira Thalwind" }),
          ).toBeVisible();
          await expect(
            page.getByText(english ? "Level 5" : "Stufe 5", { exact: true }),
          ).toBeVisible();
          await expect(
            page.getByText(english ? "Max HP" : "Max. TP", {
              exact: true,
            }),
          ).toBeVisible();
          await expect(page.getByRole("main")).toHaveCSS("text-align", "start");
          await expect(page.getByRole("main")).toHaveCSS(
            "padding-left",
            width === 320 ? "16px" : "48px",
          );
          await expect(page.getByText("42", { exact: true })).toBeInViewport({
            ratio: 1,
          });
          await expect(bar).toHaveCount(0);
          await expect(
            page.getByText(english ? "35 ft" : "35 Fuß", { exact: true }),
          ).toBeVisible();
          await expect(
            page.getByText(english ? "AC" : "RK", { exact: true }),
          ).toBeVisible();
          await expect(
            page.getByRole("heading", {
              name: english ? "Abilities" : "Attribute",
            }),
          ).toBeVisible();
          await expect(
            page.getByRole("definition").filter({
              hasText: english
                ? "Modifier +1, score 12"
                : "Modifikator +1, Wert 12",
            }),
          ).toBeVisible();
          await expect(page.locator("dd strong")).toHaveText([
            "+1",
            "+3",
            "+2",
            "+0",
            "+2",
            "−1",
          ]);
          await expect(page.locator("dd span[aria-hidden]")).toHaveText([
            "12",
            "16",
            "14",
            "10",
            "15",
            "8",
          ]);
          await expect(page.getByText("Bloodied", { exact: true })).toHaveCount(
            0,
          );
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width);
          await page
            .getByRole("button", { name: english ? "Deutsch" : "English" })
            .click();
        });
      }
      await mode.click();
    }
  }
}
