import { expect, test } from "./fixture";

test("T02/T04 · Nach erneutem Öffnen erscheinen die gespeicherten TP", async ({
  page,
  db,
}) => {
  await page.goto("/");
  const bar = page.getByRole("progressbar");
  await expect(page.getByText("31 / 42", { exact: true })).toBeVisible();
  await expect(bar).toHaveAttribute("value", "31");
  await expect(bar).toHaveAttribute("max", "42");
  db(
    "UPDATE characters SET current_hit_points = 17 WHERE id = 'mira-thalwind'",
  );
  await page.reload();
  await expect(page.getByText("17 / 42", { exact: true })).toBeVisible();
  await expect(bar).toHaveAttribute("value", "17");
  await expect(bar).toHaveAttribute("max", "42");
  await expect(page.getByText("Mira Thalwind", { exact: true })).toBeVisible();
  await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
});
