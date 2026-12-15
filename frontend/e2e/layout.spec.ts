import { expect, test } from "./fixture";

test.use({ locale: "de-DE" });

test("05 · dieselbe Figur beim Wechsel der Breite mit den passenden Illustrationen", async ({
  page,
}) => {
  await page.goto("/");
  const portrait = page.getByRole("img", { name: "Porträt von Mira Thalwind" });
  const fullBody = page.getByRole("img", { name: "Mira Thalwind auf Reisen" });
  for (const width of [360, 1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(
      page.getByRole("heading", { name: "Mira Thalwind" }),
    ).toBeVisible();
    await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
    await expect(page.getByText("42", { exact: true })).toBeVisible();
    const speed = page.getByText("35 Fuß");
    await expect(speed).toBeVisible();
    await expect(portrait).toBeVisible();
    await expect
      .poll(() =>
        portrait.evaluate((image: HTMLImageElement) => image.naturalWidth),
      )
      .toBeGreaterThan(0);
    if (width === 1280) {
      await expect(fullBody).toBeVisible();
      await expect(fullBody).toBeInViewport({ ratio: 1 });
      await expect(speed).toBeInViewport({ ratio: 1 });
      await expect
        .poll(() =>
          fullBody.evaluate((image: HTMLImageElement) => image.naturalWidth),
        )
        .toBeGreaterThan(0);
    } else {
      await expect(fullBody).toBeHidden();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
});

test("05 · langer Name lässt Stufe und TP auch ohne Bilder lesbar", async ({
  page,
  db,
}) => {
  const name = "Alva vom Wintersturmlichtungshain an der Silbermondküste";
  db(`UPDATE characters SET name = '${name}'`);
  // Nur die Illustrationen fehlen. Die Figur kommt weiterhin aus PostgreSQL.
  await page.route("**/*.png", (route) => route.abort());
  await page.goto("/");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const heading = page.getByRole("heading", { name });
    const level = page.getByText("Stufe 5", { exact: true });
    const hp = page.getByText("42", { exact: true });
    await expect(heading).toBeVisible();
    await expect(level).toBeVisible();
    await expect(hp).toBeVisible();
    const titleBox = await heading.boundingBox();
    const levelBox = await level.boundingBox();
    const hpBox = await hp.boundingBox();
    if (!titleBox || !levelBox || !hpBox)
      throw new Error("Unvollständige Spielansicht");
    expect(levelBox.y + levelBox.height).toBeLessThanOrEqual(titleBox.y);
    expect(
      titleBox.y + titleBox.height <= hpBox.y ||
        titleBox.x + titleBox.width <= hpBox.x,
    ).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
});
