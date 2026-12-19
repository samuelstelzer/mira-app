import { expect, test } from "./fixture";
import { checkPresentation } from "../presentation";

for (const locale of ["en", "en-GB", "de-DE", "fr-FR"]) {
  test.describe(locale, () => {
    test.use({ locale });

    test("07a · Sprache beim Öffnen", async ({ page }) => {
      await page.goto("/");
      const english = locale === "en" || locale === "en-GB";
      await expect(
        page.getByText(english ? "Level 5" : "Stufe 5", { exact: true }),
      ).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute(
        "lang",
        english ? "en" : "de",
      );
      await expect(page).toHaveTitle(
        english ? "Mira · Character Sheet" : "Mira · Charakterbogen",
      );
    });
  });
}

test("07d · Sprache per Tastatur wechseln", async ({ page }) => {
  await page.goto("/");
  const english = page.getByRole("button", { name: "English" });
  await page.keyboard.press("Tab");
  await expect(english).toBeFocused();
  await expect(english).not.toHaveCSS("outline-style", "none");
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByText("35 ft")).toBeVisible();
  await expect(page.getByText("DEX", { exact: true })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByText("35 Fuß")).toBeVisible();
  await expect(page.getByText("GES", { exact: true })).toBeVisible();
});
test.describe("Touch", () => {
  test.use({ hasTouch: true });
  test("07d · Sprache per Touch wechseln", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "English" }).tap();
    await expect(page.getByText("35 ft")).toBeVisible();
    await page.getByRole("button", { name: "Deutsch" }).tap();
    await expect(page.getByText("35 Fuß")).toBeVisible();
  });
});
test("T07 · PostgreSQL", async ({ page, db }) => {
  const revision = () => db("SELECT xmin FROM characters");
  const before = revision();
  await page.goto("/");
  await checkPresentation(page);
  expect(revision()).toBe(before);
});
