import { expect, test } from "./fixture";
test("T03 · Geänderte Charakterwerte werden aus PostgreSQL gelesen", async ({
  page,
  db,
}) => {
  db(
    "UPDATE characters SET armor_class=18,initiative_bonus=-2,speed_feet=25,ability_strength=9",
  );
  await page.goto("/");
  await expect(page.getByText("18", { exact: true })).toBeVisible();
  await expect(page.getByText("−2", { exact: true })).toBeVisible();
  await expect(page.getByText("25 Fuß")).toBeVisible();
  await expect(
    page.getByRole("term").filter({ hasText: "Stärke" }),
  ).toContainText("STR");
  await expect(
    page.getByRole("definition").filter({ hasText: "Modifikator −1, Wert 9" }),
  ).toBeVisible();
});
