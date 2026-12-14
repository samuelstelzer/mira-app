import { expect, test, type Page } from "@playwright/test";

export const scenes = [
  { id: "mira", current: 31 },
  { id: "unknown", current: null },
  { id: "empty", current: 0 },
] as const;

export async function checkPresentation(page: Page, current: number | null) {
  const mode = page.getByRole("switch");
  const bar = page.getByRole("progressbar");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const light of [false, true]) {
      for (const english of [false, true]) {
        await test.step(`${width} · ${light ? "Pergament" : "Dunkelblau"} · ${english ? "EN" : "DE"}`, async () => {
          await expect(mode).toHaveAttribute("aria-checked", String(light));
          await expect(mode).toHaveAccessibleName(
            english ? "Parchment" : "Pergament",
          );
          await expect(
            page.getByRole("heading", { name: "Mira Thalwind" }),
          ).toBeVisible();
          await expect(
            page.getByText(english ? "Level 5" : "Stufe 5", { exact: true }),
          ).toBeVisible();
          await expect(
            page.getByText(english ? "Hit Points" : "Trefferpunkte", {
              exact: true,
            }),
          ).toBeVisible();
          await expect(page.getByRole("main")).toHaveCSS("text-align", "start");
          await expect(page.getByRole("main")).toHaveCSS(
            "padding-left",
            width === 320 ? "16px" : "48px",
          );
          const value = current ?? (english ? "Unknown" : "Unbekannt");
          await expect(
            page.getByText(`${value} / 42`, { exact: true }),
          ).toBeInViewport({ ratio: 1 });
          if (current === null) {
            await expect(bar).toHaveCount(0);
          } else {
            await expect(bar).toBeInViewport({ ratio: 1 });
            await expect(bar).toHaveAttribute("value", String(current));
            await expect(bar).toHaveAttribute("max", "42");
          }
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
