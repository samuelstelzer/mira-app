import { expect, test } from "./fixture";

const states = [
  { scene: "SB2–SB3", current: 31, maximum: 42 },
  { scene: "SB4", current: null, maximum: 42 },
  { scene: "SB5", current: 0, maximum: 42 },
  { scene: "SB6", current: 42, maximum: 42 },
];

for (const { scene, current, maximum } of states) {
  const points = `${current ?? "Unbekannt"} / ${maximum}`;
  test(`${scene} · ${points} TP`, async ({ page, db }) => {
    db(`UPDATE characters SET current_hit_points = ${current ?? "NULL"},
        max_hit_points = ${maximum} WHERE id = 'mira-thalwind'`);
    await page.goto("/");
    await expect(
      page.getByText("Mira Thalwind", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
    await expect(page.getByText(points, { exact: true })).toBeVisible();
    const bar = page.getByRole("progressbar");
    if (current === null) {
      await expect(bar).toHaveCount(0);
    } else {
      await expect(bar).toBeVisible();
      await expect(bar).toHaveAttribute("value", String(current));
      await expect(bar).toHaveAttribute("max", String(maximum));
    }
    await expect(page.getByText("Bloodied", { exact: true })).toHaveCount(0);
  });
}
