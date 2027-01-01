import { expect, test, type Page } from "@playwright/test";
import { checkRows } from "./cataloguePresentation";

async function checkCatalogueHistory(page: Page, app: boolean) {
  const list = page.getByRole("region", { name: "Zauber" });
  const choice = list.getByRole("button", { name: /Segnen.*2014.*Salt Atlas/ });
  const position = () => page.evaluate(() => scrollY);
  await expect(choice).toBeVisible();
  await expect(choice).not.toBeInViewport();
  await choice.focus();
  const top = await position();
  expect(top).toBeGreaterThan(0);
  const order = () =>
    list
      .getByRole("button")
      .evaluateAll((buttons) =>
        buttons.map((button) => button.getAttribute("value")),
      );
  const original = await order();
  const listUrl = page.url();
  const article = page.getByRole("article");
  const variant = page.getByRole("navigation").getByRole("button");
  const direct = page.getByRole("button", { name: "Zur Zauberliste" });
  const back = page.getByRole("button", {
    name: "Zurück zur vorigen Variante",
  });
  const reading = page.getByRole("group", { name: "Lesesprache" });

  async function expectList() {
    await expect(choice).toBeFocused();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await expect(list.getByRole("button", { pressed: true })).toHaveCount(1);
    expect(page.url()).toBe(listUrl);
    expect(await order()).toEqual(original);
    expect(await position()).toBe(top);
  }

  for (const skip of [false, true]) {
    await choice.press("Enter");
    await expect(article).toContainText("Muschelschale");
    await reading.getByRole("button", { name: "English" }).tap();
    await expect(article).toContainText("Seashell");
    await variant.focus();
    const readingTop = await position();
    expect(readingTop).toBeGreaterThan(0);
    await variant.press("Enter");
    await expect(article).toContainText("Sea salt");
    await expect(back).toBeInViewport({ ratio: 1 });
    await expect(direct).toBeInViewport({ ratio: 1 });
    if (!skip) {
      if (app) await page.goBack();
      else await back.tap();
      await expect(article).toContainText("Seashell");
      await expect(variant).toBeFocused();
      expect(await position()).toBe(readingTop);
      if (app) await page.goBack();
      else
        await page.getByRole("button", { name: "Zurück zur Kategorie" }).tap();
      await expectList();
      continue;
    }
    await variant.tap();
    await expect(article).toContainText("Seashell");
    await direct.tap();
    await expectList();
    await page.screenshot({ path: test.info().outputPath("selection.png") });
    if (app) {
      await page.goForward();
      await expect(article).toContainText("Seashell");
      await expect(variant).toBeFocused();
      expect(await position()).toBe(readingTop);
      await page.goForward();
      await expect(article).toContainText("Sea salt");
      await page.goForward();
      await expect(article).toContainText("Seashell");
      await direct.press("Enter");
      await expectList();
    }
  }
  await list.getByRole("button", { name: /Segnen.*Hill Almanac/ }).tap();
  await expect(article).toHaveAttribute("lang", "de");
  await expect(article).toContainText("Eine Glocke läutet");
  await page.getByRole("button", { name: "Zurück zur Kategorie" }).tap();
  await page.getByRole("button", { name: "Alle Kategorien" }).tap();
  await expect(page.getByRole("button", { name: /Zauber \d+/ })).toBeFocused();
}

async function checkCatalogueControls(
  page: Page,
  width: 320 | 1280,
  theme: "dark" | "light",
) {
  await page.setViewportSize({ width, height: 640 });
  if (theme === "light") await page.getByRole("switch").tap();
  await expect(page.getByRole("switch")).toHaveAttribute(
    "aria-checked",
    String(theme === "dark"),
  );
  for (const language of ["de", "en"] as const) {
    const de = language === "de";
    const list = page.getByRole("region", { name: de ? "Zauber" : "Spells" });
    const choice = list.getByRole("button", {
      name: de ? /Segnen.*2014.*Salt Atlas/ : /Bless.*2014.*Salt Atlas/,
    });
    await expect(
      list.getByRole("button", {
        name: de ? /Schwur der.*Sternenobservatoriums/ : /Oath of.*Observatory/,
      }),
    ).toBeVisible();
    await expect(
      list.getByRole("button", {
        name: de
          ? /Segnen.*2024.*Hill Almanac/
          : /Spell\s+Bless\s+2024.*Hill Almanac/,
      }),
    ).toBeEnabled();
    await expect(
      list.getByRole("button", {
        name: de
          ? /Segnen.*2024.*Salt Atlas/
          : /Spell\s+Bless\s+2024.*Salt Atlas/,
      }),
    ).toBeEnabled();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await checkRows(list.getByRole("listitem"));
    if (width === 320) await choice.tap();
    else await choice.press("Enter");
    const variant = page.getByRole("navigation").getByRole("button");
    if (width === 320) await variant.tap();
    else await variant.press("Enter");
    const previous = page.getByRole("button", {
      name: de ? "Zurück zur vorigen Variante" : "Back to previous variant",
    });
    const direct = page.getByRole("button", {
      name: de ? "Zur Zauberliste" : "Back to spells",
    });
    await expect(previous).toBeFocused();
    await expect(previous).toBeInViewport({ ratio: 1 });
    await previous.press("Tab");
    await expect(direct).toBeFocused();
    await expect(direct).not.toHaveCSS("outline-style", "none");
    await expect(direct).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.screenshot({
      path: test.info().outputPath("return-" + language + ".png"),
    });
    if (width === 320) await direct.tap();
    else await direct.press("Enter");
    await expect(choice).toBeFocused();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    if (de) await page.getByRole("button", { name: "English" }).tap();
  }
}

export function catalogueReturnTests(target: "app" | "story") {
  const app = target === "app";
  async function openList(page: Page) {
    if (app) await page.goto("/#/catalogue");
    else await page.goto("/iframe.html?id=katalog--kategorien&viewMode=story");
    const spells = page.getByRole("button", {
      name: app ? "Zauber 21" : "Zauber 9",
    });
    await expect(spells).toBeVisible();
    await expect(page.getByRole("list")).toHaveCSS("row-gap", "16px");
    await spells.tap();
  }
  test("catalogue return through nested editions", async ({ page }) => {
    const unexpected: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (
        path.startsWith("/api/") &&
        !path.startsWith("/api/catalogue") &&
        !path.startsWith("/api/rules/")
      )
        unexpected.push(path);
    });
    await page.setViewportSize({ width: 320, height: 480 });
    await openList(page);
    await checkCatalogueHistory(page, app);
    expect(unexpected).toEqual([]);
  });
  for (const width of [320, 1280] as const) {
    for (const theme of ["dark", "light"] as const) {
      test("catalogue return " + width + " " + theme, async ({ page }) => {
        await openList(page);
        await checkCatalogueControls(page, width, theme);
      });
    }
  }
}
