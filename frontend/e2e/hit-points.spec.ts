import { expect, test } from "./fixture";
test("T02/T04 · Nur maximale TP aus dem Bogen", async ({ page, db }) => {
  await page.goto("/");
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  db("UPDATE characters SET max_hit_points=47");
  await page.reload();
  await expect(page.getByText("47", { exact: true })).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("/ 47");
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});
