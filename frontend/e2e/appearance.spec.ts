import { expect, test } from "./fixture";

test.use({ hasTouch: true, locale: "de-DE" });

test("06 · Dunkelmodus wechselt per Touch und Tastatur ohne Schreibzugriff", async ({
  page,
  db,
}) => {
  const snapshot = () =>
    db(
      "SELECT xmin, name, level, current_hit_points, max_hit_points FROM characters WHERE id = 'mira-thalwind'",
    );
  const before = snapshot();
  await page.goto("/");
  const mode = page.getByRole("switch", { name: "Dunkelmodus" });
  const health = page.getByRole("progressbar");
  await expect(health).toBeVisible();
  const color = () => health.evaluate((el) => getComputedStyle(el).accentColor);
  const darkAccent = await color();
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await mode.tap({ timeout: 5000 });
    await expect(mode).toHaveAttribute("aria-checked", "false");
    expect(await color()).not.toBe(darkAccent);
    await expect(
      page.getByText("Mira Thalwind", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
    await expect(page.getByText("31 / 42", { exact: true })).toBeVisible();
    await mode.press("Space");
    await expect(mode).toBeFocused();
    await expect(mode).not.toHaveCSS("outline-style", "none");
    await expect(mode).toHaveAttribute("aria-checked", "true");
    expect(await color()).toBe(darkAccent);
  }
  expect(snapshot()).toBe(before);
});
