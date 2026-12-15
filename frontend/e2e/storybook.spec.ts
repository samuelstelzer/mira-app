import { test, expect } from "@playwright/test";
import { checkPresentation, scenes } from "./presentation";
test("Mira Story", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
  await expect(page.getByText("Mira Thalwind", { exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
  await expect(page.getByText("31 / 42", { exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("value", "31");
});

for (const [id, text] of [
  ["laden", "Spielstand wird geladen …"],
  ["fehlende-figur", "Figur nicht gefunden."],
  ["technischer-fehler", "Spielstand konnte nicht geladen werden."],
  ["neuer-versuch", "Spielstand konnte nicht geladen werden."],
] as const) {
  test(id, async ({ page }) => {
    await page.goto(`/iframe.html?id=spielansicht-abruf--${id}&viewMode=story`);
    await expect(page.getByText(text, { exact: true })).toBeVisible({
      timeout: 15000,
    });
    if (id === "neuer-versuch") {
      await page.getByRole("button", { name: "Erneut versuchen" }).click();
      await expect(page.getByText("31 / 42", { exact: true })).toBeVisible();
    }
  });
}

test("05 · Mondwacht", async ({ page }) => {
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const landscape = page.waitForResponse((response) =>
      response.url().endsWith("/tal.png"),
    );
    await page.goto("/iframe.html?id=spielansicht--unknown&viewMode=story");
    await expect(page.getByText("Unbekannt / 42")).toBeVisible();
    expect((await landscape).ok()).toBe(true);
    await expect(page.getByRole("img")).toHaveCount(width === 320 ? 1 : 2);
    await page.getByRole("img").evaluateAll(async (images) => {
      await Promise.all(
        images.map((image) => (image as HTMLImageElement).decode()),
      );
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.screenshot({
      path: test.info().outputPath(`mondwacht-${width}.jpg`),
    });
  }
});

test("06 · Light und Dark für denselben Spielstand", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
  await expect(page.getByText("31 / 42", { exact: true })).toBeVisible();
  const mode = page.getByRole("switch", { name: "Dunkelmodus" });
  await expect(mode).toHaveAttribute("aria-checked", "true");
  const health = page.getByRole("progressbar");
  await expect(health).toHaveCSS("accent-color", "rgb(101, 210, 190)");
  await mode.press("Space");
  await expect(mode).toBeFocused();
  await expect(mode).toHaveAttribute("aria-checked", "false");
  await expect(health).toHaveCSS("accent-color", "rgb(40, 102, 77)");
  await expect(page.getByText("31 / 42", { exact: true })).toBeVisible();
  await mode.click();
  await expect(mode).toHaveAttribute("aria-checked", "true");
  await page.goto("/iframe.html?id=spielansicht--light&viewMode=story");
  await expect(mode).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText("31 / 42", { exact: true })).toBeVisible();
  await page.getByRole("img").evaluateAll(async (images) => {
    await Promise.all(
      images.map((image) => (image as HTMLImageElement).decode()),
    );
  });
  await page.screenshot({ path: test.info().outputPath("light.jpg") });
});

for (const motion of ["no-preference", "reduce"] as const) {
  test(`06a · Modussymbol bleibt an derselben Stelle · ${motion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
    const mode = page.getByRole("switch", { name: "Dunkelmodus" });
    const icon = mode.locator("svg");
    await expect(icon).toBeVisible();
    const animated = await icon.locator(".sun").evaluate((sun) =>
      getComputedStyle(sun)
        .transitionDuration.split(",")
        .some((time) => parseFloat(time) > 0),
    );
    expect(animated).toBe(motion === "no-preference");
    const position = await icon.boundingBox();
    await mode.click();
    await expect(mode).toHaveAttribute("aria-checked", "false");
    expect(await icon.boundingBox()).toEqual(position);
    await expect(icon.locator(".sun")).toHaveCSS("opacity", "1");
    await expect(icon.locator(".moon")).toHaveCSS("opacity", "0");
    await mode.click();
    await expect(icon.locator(".moon")).toHaveCSS("opacity", "1");
    await expect(icon.locator(".sun")).toHaveCSS("opacity", "0");
  });
}

for (const { id, current } of scenes) {
  test(`T07 · Storybook · ${id}`, async ({ page }) => {
    await page.goto(`/iframe.html?id=spielansicht--${id}&viewMode=story`);
    await checkPresentation(page, current);
  });
}

test("07e · lange Beschriftung auf kleinem Display", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    "/iframe.html?id=spielansicht-abruf--lange-beschriftung&viewMode=story",
  );
  await expect(
    page.getByRole("button", {
      name: "Den zuletzt gespeicherten Spielstand erneut laden",
    }),
  ).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});
