import { expect, test } from "./fixture";

test.use({ hasTouch: true, locale: "de-DE" });

for (const input of ["Tastatur", "Touch"]) {
  test(`04 · fehlende Figur nach Wiederherstellung per ${input} laden`, async ({
    page,
    db,
  }) => {
    db("DELETE FROM characters WHERE id = 'mira-thalwind'");
    await page.goto("/");
    await expect(page.getByRole("alert")).toHaveText("Figur nicht gefunden.");
    await expect(page.getByText("Mira Thalwind")).toHaveCount(0);
    db("INSERT INTO characters SELECT * FROM e2e_seed");
    const retry = page.getByRole("button", { name: "Erneut versuchen" });
    if (input === "Tastatur") {
      await page.getByRole("switch").focus();
      await page.keyboard.press("Tab");
      await expect(retry).toBeFocused();
      await expect(retry).not.toHaveCSS("outline-style", "none");
      await page.keyboard.press("Enter");
    } else {
      expect((await retry.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await retry.tap();
    }
    await expect(
      page.getByText("Mira Thalwind", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
    await expect(retry).toHaveCount(0);
  });
}
