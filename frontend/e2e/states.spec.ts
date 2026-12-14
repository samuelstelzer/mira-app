import { expect, test } from "./fixture";

const states = [
  { scene: "SB2–SB3", current: 31, maximum: 42, bloodied: false },
  { scene: "SB4", current: null, maximum: 42, bloodied: false },
  { scene: "SB5", current: 0, maximum: 42, bloodied: true },
  { scene: "SB6", current: 42, maximum: 42, bloodied: false },
  { scene: "SB10", current: 21, maximum: 42, bloodied: false },
  { scene: "SB11", current: 20, maximum: 42, bloodied: true },
  { scene: "SB12", current: 21, maximum: 43, bloodied: true },
];

for (const { scene, current, maximum, bloodied } of states) {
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
    const hint = page.getByText("Bloodied", { exact: true });
    if (bloodied) await expect(hint).toBeVisible();
    else await expect(hint).toHaveCount(0);
  });
}
