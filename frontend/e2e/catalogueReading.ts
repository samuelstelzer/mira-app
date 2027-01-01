import { expect, test, type Page } from "@playwright/test";
import { checkReadingFont } from "./cataloguePresentation";

export async function checkCatalogueReading(
  page: Page,
  width: number,
  theme: "dark" | "light",
) {
  await page.setViewportSize({ width, height: 800 });
  const article = page.getByRole("article");
  const language = page.getByRole("group", {
    name: /Lesesprache|Reading language/,
  });
  const back = page.getByRole("button", {
    name: /Zurück zur Kategorie|Back to category/,
  });
  const capture = async (name: string) => {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.screenshot({
      path: test.info().outputPath(name + ".png"),
      fullPage: true,
    });
  };
  if (theme === "light") await page.getByRole("switch").tap();
  await expect(page.getByRole("switch")).toHaveAttribute(
    "aria-checked",
    String(theme === "dark"),
  );

  const hill = page.getByRole("button", { name: /Segnen.*Hill Almanac/ });
  await hill.press("Enter");
  await expect(article).toContainText("Redaktionelle Übersetzung · Mira");
  await expect(article).toContainText("Eine Glocke läutet");
  await checkReadingFont(article.getByText(/Eine Glocke läutet/), width, theme);
  await expect(article.getByRole("heading", { level: 1 })).toHaveCSS(
    "font-weight",
    "500",
  );
  await expect(back).toHaveCSS("font-weight", "600");
  await expect(article).toContainText("EN · Hill Almanac");
  await expect(article).toContainText("EN · p. 31");
  await capture("editorial");
  const original = page.url();
  const length = await page.evaluate(() => history.length);
  const english = language.getByRole("button", { name: "English" });
  await english.press("Space");
  await expect(english).toBeFocused();
  await expect(english).not.toHaveCSS("outline-style", "none");
  await expect(english).toHaveAttribute("aria-pressed", "true");
  await expect(article).toHaveAttribute("lang", "en");
  await expect(article).toContainText("English original");
  await expect(article).toContainText("A bell rings");
  await checkReadingFont(article.getByText(/A bell rings/), width, theme);
  await expect(article).toContainText("Hill Almanac");
  await expect(article).not.toContainText(/Mira|Salzatlas|Sea salt/);
  await expect(back).toHaveAccessibleName("Zurück zur Kategorie");
  expect(page.url()).toBe(original);
  expect(await page.evaluate(() => history.length)).toBe(length);
  await capture("original");
  await back.tap();
  await expect(hill).toBeFocused();
  await hill.tap();
  await expect(article).toHaveAttribute("lang", "de");
  await expect(article).toContainText("Eine Glocke läutet");
  await back.tap();

  await page.getByRole("button", { name: /Mondschutz.*2014/ }).press("Enter");
  await expect(article).toContainText("Offizielle Übersetzung");
  await expect(article).toContainText("Ein blasser Ring");
  await expect(article).not.toContainText(
    /Redaktionelle Übersetzung|Eine blasse Linie/,
  );
  await back.tap();

  await page.getByRole("button", { name: /Morgenrot/ }).tap();
  await expect(article.getByRole("heading", { level: 1 })).toHaveText(
    "Morgenrot",
  );
  await expect(article).toContainText("Rang 1");
  await expect(article.locator("dt")).toHaveText([
    "Verbal",
    "Gesten",
    "Material",
  ]);
  await expect(article.locator("dd")).toHaveText([
    "Strittig",
    "Aus Nutzungsgründen eingeschränkt",
    "Nicht erforderlich",
  ]);
  await expect(article).toContainText("Original · EN");
  await expect(article.locator("p[lang=en]")).toContainText("daybreak");
  await checkReadingFont(article.locator("p[lang=en]"), width, theme);
  await expect(article).toContainText("EN · Sunrise · p. 45");
  await capture("gaps-de");
  await english.tap();
  await expect(article.locator("dd")).toHaveText([
    "Disputed",
    "Restricted by usage rights",
    "Not required",
  ]);
  await expect(article).toContainText("Sunrise · p. 45");
  await capture("gaps-en");
  await back.tap();

  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("button", { name: /Bless.*2024.*Salt Atlas/ }).tap();
  await expect(article).toHaveAttribute("lang", "en");
  await expect(article.locator("dd")).toHaveText([
    "Required",
    "Not required",
    "Sea salt",
    "Unknown",
    "Consumed",
  ]);
  await expect(article).toContainText("Tides · p. 23");
  await capture("minimum-en");
  await language.getByRole("button", { name: "Deutsch" }).tap();
  await expect(article).toContainText("Zauber · 2024");
  await expect(article.locator("dt")).toHaveText([
    "Verbal",
    "Gesten",
    "Material",
    "Mindestwert",
    "Verbrauch",
  ]);
  await expect(article.locator("dd")).toHaveText([
    "Erforderlich",
    "Nicht erforderlich",
    "Meersalz",
    "Unbekannt",
    "Wird verbraucht",
  ]);
  await expect(article).toContainText("Gezeiten · S. 17");
  await expect(back).toHaveAccessibleName("Back to category");
  await capture("minimum-de");
  await back.press("Enter");
  await expect(
    page.getByRole("button", { name: /Bless.*2024.*Salt Atlas/ }),
  ).toBeFocused();
}
