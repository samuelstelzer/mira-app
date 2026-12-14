import { expect, test } from "./fixture";
import { checkPresentation, scenes } from "./presentation";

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
        english ? "Mira · Play view" : "Mira · Spielansicht",
      );
    });
  });
}

test("07d · SB4 wechselt per Tastatur ohne einen Balken zu erfinden", async ({
  page,
  db,
}) => {
  db(
    "UPDATE characters SET current_hit_points = NULL WHERE id = 'mira-thalwind'",
  );
  await page.goto("/");
  const bar = page.getByRole("progressbar");
  await expect(page.getByText("Unbekannt / 42", { exact: true })).toBeVisible();
  await expect(bar).toHaveCount(0);

  const english = page.getByRole("button", { name: "English" });
  await english.focus();
  await expect(english).toBeFocused();
  await expect(english).not.toHaveCSS("outline-style", "none");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Unknown / 42", { exact: true })).toBeVisible();
  await expect(page.getByText("Mira Thalwind", { exact: true })).toBeVisible();
  await expect(page.getByText("Level 5", { exact: true })).toBeVisible();
  await expect(bar).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.keyboard.press("Space");
  await expect(page.getByText("Unbekannt / 42", { exact: true })).toBeVisible();
  await expect(bar).toHaveCount(0);
});

test.describe("Touch", () => {
  test.use({ hasTouch: true });

  test("07d · SB5 behält leere TP, Balken und Hinweis beim Wechsel", async ({
    page,
    db,
  }) => {
    db(
      "UPDATE characters SET current_hit_points = 0 WHERE id = 'mira-thalwind'",
    );
    await page.goto("/");
    await expect(page.getByText("0 / 42", { exact: true })).toBeVisible();
    for (const [language, label] of [
      ["English", "Hit Points"],
      ["Deutsch", "Trefferpunkte"],
    ] as const) {
      await page.getByRole("button", { name: language }).tap();
      await expect(page.getByText("0 / 42", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("progressbar", { name: label }),
      ).toHaveAttribute("value", "0");
      await expect(page.getByText("Bloodied", { exact: true })).toBeVisible();
    }
  });
});

for (const { id, current } of scenes) {
  test(`T07 · PostgreSQL · ${id}`, async ({ page, db }) => {
    db(
      `UPDATE characters SET current_hit_points = ${current ?? "NULL"} WHERE id = 'mira-thalwind'`,
    );
    const revision = () =>
      db("SELECT xmin FROM characters WHERE id = 'mira-thalwind'");
    const before = revision();
    await page.goto("/");
    await checkPresentation(page, current);
    expect(revision()).toBe(before);
  });
}
