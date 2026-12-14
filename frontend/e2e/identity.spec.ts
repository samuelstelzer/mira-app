import { expect, test } from "./fixture";

test("01 · Erneutes Öffnen liest dieselbe Figur nach Umbenennung", async ({
  page,
  db,
}) => {
  await page.goto("/");
  await expect(page.getByText("Mira Thalwind", { exact: true })).toBeVisible();
  await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
  db("UPDATE characters SET name = 'Alva Westwind', level = 6");
  await page.reload();
  await expect(page.getByText("Alva Westwind", { exact: true })).toBeVisible();
  await expect(page.getByText("Stufe 6", { exact: true })).toBeVisible();
});
