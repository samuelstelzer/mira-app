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
  await expect(article).toContainText("Hill Almanac");
  await expect(article).toContainText("EN · p. 31");
  await expect(article.locator("details")).toHaveCount(0);
  await expect(
    article.getByText(/Dieser Hinweis bleibt sichtbar/),
  ).toBeVisible();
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
  await expect(article.getByText(/Keep this notice visible/)).toBeVisible();
  await expect(article).toContainText("A bell rings");
  await checkReadingFont(article.getByText(/A bell rings/), width, theme);
  await expect(article).toContainText("Hill Almanac");
  await expect(article.getByRole("heading", { name: /Mira/ })).toHaveCount(0);
  await expect(article).toContainText(
    "Translated by Mira. Keep this notice visible.",
  );
  await expect(article).not.toContainText(/Salzatlas|Sea salt/);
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
    "Minimum value unknown · Consumed",
  ]);
  await expect(article).toContainText("Tides · p. 23");
  const source = article.getByRole("listitem").getByRole("link");
  const summary = article.locator("summary");
  const licence = article.locator("details a");
  await expect(source).toHaveAttribute(
    "href",
    "https://example.org/salt-atlas/tides",
  );
  await expect(source).toHaveAccessibleName(/Salt Atlas.*Tides.*external link/);
  await expect(source).not.toContainText("PDF");
  await expect(summary).toContainText("Salzverlag · Atlas-Lizenz 1.0");
  await expect(licence).toBeHidden();
  await capture("minimum-en");
  await summary.press("Enter");
  await expect(licence).toBeVisible();
  await expect(licence).toHaveAttribute(
    "href",
    "https://example.org/licence#atlas",
  );
  await expect(
    article.getByText(/Completeness is not guaranteed/),
  ).toBeVisible();
  await capture("notice-en");
  await summary.press("Space");
  await expect(licence).toBeHidden();
  await language.getByRole("button", { name: "Deutsch" }).tap();
  await expect(article).toContainText("Zauber · 2024");
  await expect(article.locator("dt")).toHaveText([
    "Verbal",
    "Gesten",
    "Material",
  ]);
  await expect(article.locator("dd")).toHaveText([
    "Erforderlich",
    "Nicht erforderlich",
    "Meersalz",
    "Mindestwert unbekannt · Wird verbraucht",
  ]);
  await expect(article).toContainText("Gezeiten · S. 17");
  await expect(source).toHaveAccessibleName(
    /Salzatlas.*Revision\s+2.*PDF.*Gezeiten.*externer Link/,
  );
  await expect(source).toHaveAttribute(
    "href",
    "https://example.org/salzatlas.pdf#page=17",
  );
  await expect(source).not.toHaveAttribute("download");
  await page.evaluate(() => document.fonts.ready);
  const bounds = (text: string) =>
    source
      .getByText(text, { exact: true })
      .evaluate((el) => el.getBoundingClientRect().toJSON());
  const title = await bounds("Salzatlas (2024)");
  const revision = await bounds("Revision 2");
  const badge = await bounds("PDF");
  const location = await bounds("DE · Gezeiten · S. 17");
  expect(badge.left).toBeGreaterThan(revision.right);
  expect(badge.top).toBeLessThan(revision.bottom);
  expect(badge.bottom).toBeGreaterThan(revision.top);
  expect(location.left).toBeCloseTo(title.left, 0);
  expect(location.top).toBeGreaterThanOrEqual(badge.bottom);
  if (width === 320) {
    // Force the revision onto the second line even with compact system fonts.
    await page.setViewportSize({ width: 280, height: 800 });
    const wrapped = await bounds("Revision 2");
    const format = await bounds("PDF");
    expect(wrapped.top).toBeGreaterThan((await bounds("Salzatlas (2024)")).top);
    expect(format.left).toBeGreaterThan(wrapped.right);
    expect(format.top).toBeLessThan(wrapped.bottom);
    expect(format.bottom).toBeGreaterThan(wrapped.top);
    await source.screenshot({
      path: test.info().outputPath("wrapped-pdf.png"),
    });
    await page.setViewportSize({ width, height: 800 });
  }
  await expect(back).toHaveAccessibleName("Back to category");
  await expect(article.locator("dt svg[aria-hidden=true]")).toHaveCount(3);
  await capture("minimum-de");
  await summary.tap();
  await expect(licence).toBeVisible();
  await expect(licence).toHaveAttribute(
    "href",
    "https://example.org/lizenz#atlas",
  );
  await expect(
    article.getByText(/Keine Gewähr für die Vollständigkeit/),
  ).toBeVisible();
  await expect(article).not.toContainText("https://");
  await capture("notice-de");
  await summary.tap();
  await expect(licence).toBeHidden();
  await back.press("Enter");
  await expect(
    page.getByRole("button", { name: /Bless.*2024.*Salt Atlas/ }),
  ).toBeFocused();
  await page.getByRole("button", { name: /Bless.*2014.*Salt Atlas/ }).tap();
  await expect(article.locator("dd")).toHaveText([
    "Required",
    "Required",
    "Seashell",
    "No minimum value · Retained",
  ]);
  await capture("retained-en");
  await language.getByRole("button", { name: "Deutsch" }).tap();
  await expect(article.locator("dd")).toHaveText([
    "Erforderlich",
    "Erforderlich",
    "Muschelschale",
    "Kein Mindestwert · Bleibt erhalten",
  ]);
  await capture("retained-de");
  await page.addStyleTag({ content: "html{font-size:150%}" });
  await capture("retained-de-large");
}
