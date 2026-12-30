import { test, expect, type Page } from "@playwright/test";

const cataloguePath = (suffix: string) =>
  "/api/rules/" +
  encodeURIComponent("lantern:spell:" + suffix) +
  "?from=catalogue";

export async function checkInterruptedSwitch(page: Page, app: boolean) {
  const reads: string[] = [];
  if (app)
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname.startsWith("/api/"))
        reads.push(url.pathname + url.search);
    });
  const article = page.getByRole("article");
  const variant = page.getByRole("navigation").getByRole("button");
  const position = () => page.evaluate(() => scrollY);
  const length = () => page.evaluate(() => history.length);
  const current = cataloguePath("bless:2014");
  const next = cataloguePath("bless:2024");
  await page.getByRole("button", { name: /Segnen.*2014/ }).press("Enter");
  await expect(article).toContainText("Muschelschale");
  await expect(variant).toHaveAccessibleName(/Segnen.*2024.*Salt Atlas/);
  const initial = page.url();
  const depth = await length();
  if (app) {
    expect(initial).toMatch(/catalogue\/rule\/lantern:spell:bless:2014$/);
    expect(reads).toEqual([current]);
    await page.route(
      "**" + next,
      async (route) => {
        await page.context().setOffline(true);
        await route.continue();
      },
      { times: 1 },
    );
  }
  await variant.focus();
  const top = await position();
  expect(top).toBeGreaterThan(0);
  const retry = page.getByRole("button", { name: "Erneut versuchen" });
  try {
    await variant.press("Enter");
    await expect(page.getByRole("alert")).toContainText("Segnen (2024)");
    await expect(article).toContainText("Zauber · 2014");
    await expect(article).toContainText("Muschelschale");
    await expect(article).not.toContainText("Meersalz");
    await expect(retry).toBeFocused();
    await expect(retry).toBeInViewport({ ratio: 1 });
    await expect(retry).not.toHaveCSS("outline-style", "none");
    if (app) {
      await expect(page.getByRole("status")).toContainText(
        "Verbindung unterbrochen",
      );
      expect(reads).toEqual([current, next]);
    }
    expect(page.url()).toBe(initial);
    expect(await length()).toBe(depth);
    await page.screenshot({ path: test.info().outputPath("interrupted.png") });
  } finally {
    if (app) await page.context().setOffline(false);
  }
  await retry.press("Enter");
  await expect(article).toContainText("Zauber · 2024");
  await expect(article).toContainText("Meersalz");
  await expect(article).toContainText("Gezeiten · S. 17");
  await expect(article).not.toContainText(/Muschelschale|Hill Almanac/);
  await expect(page.getByRole("alert")).toHaveCount(0);
  const target = page.url();
  if (app) {
    expect(reads).toEqual([current, next, next]);
    expect(target).toMatch(/catalogue\/rule\/lantern:spell:bless:2024$/);
    expect(await length()).toBe(depth + 1);
    await page.goBack();
  } else
    await page
      .getByRole("button", { name: "Zurück zur vorigen Variante" })
      .tap();
  await expect(article).toContainText("Muschelschale");
  await expect(variant).toBeFocused();
  expect(await position()).toBe(top);
  expect(page.url()).toBe(initial);
  if (app) {
    await page.goForward();
    await expect(article).toContainText("Meersalz");
    expect(page.url()).toBe(target);
    expect(await length()).toBe(depth + 1);
  }
}

export async function checkRelatedNames(page: Page) {
  const article = page.getByRole("article");
  const back = page.getByRole("button", { name: "Zurück zur Kategorie" });
  await page.getByRole("button", { name: /Mondschutz.*2014/ }).tap();
  await expect(article).toContainText("Ein blasser Ring");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await back.tap();
  await page.getByRole("button", { name: /Abendnebel.*2014/ }).tap();
  await expect(article).toContainText("Hill Almanac");
  const variant = page.getByRole("navigation").getByRole("button");
  await expect(variant).toHaveAccessibleName(/Nebel.*2024.*Salt Atlas/);
  await variant.tap();
  await expect(article.getByRole("heading", { level: 1 })).toHaveText("Nebel");
  await expect(article).toContainText("Salzatlas");
  await expect(article).not.toContainText("Hill Almanac");
  await expect(variant).toHaveAccessibleName(/Abendnebel.*2014.*Hill Almanac/);
}

export async function checkBrokenSwitch(page: Page) {
  await page.getByRole("button", { name: /Segnen.*2014/ }).tap();
  const original = page.url();
  const depth = await page.evaluate(() => history.length);
  await page.getByRole("navigation").getByRole("button").tap();
  await expect(page.getByRole("alert")).toContainText(
    "Regelverweis ist ungültig",
  );
  await expect(page.getByRole("article")).toContainText("Muschelschale");
  expect(page.url()).toBe(original);
  expect(await page.evaluate(() => history.length)).toBe(depth);
}
