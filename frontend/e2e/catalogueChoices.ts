import { expect, test, type Page } from "@playwright/test";

export async function checkCatalogueChoices(page: Page) {
  const groups = page.getByRole("listitem");
  const selected = page.getByRole("button", { pressed: true });
  await expect(groups.first()).toHaveText(/Abendnebel.*Nebel/);
  await expect(groups.nth(1)).toHaveText(/Beacon\s*EN/);
  await expect(selected).toHaveCount(0);
  const pair = groups.filter({ hasText: "Segnen" }).filter({ hasText: "2014" });
  await expect(pair.getByText("Segnen", { exact: true })).toHaveCount(1);
  await expect(pair.getByRole("button")).toHaveCount(2);
  await expect(groups.filter({ hasText: "Segnen" })).toHaveCount(2);
  const choices = [
    [
      "bless:2014",
      /Zauber.*Segnen.*2014.*Salt Atlas/,
      /Spell.*Bless.*2014.*Salt Atlas/,
    ],
    [
      "bless:2024",
      /Zauber.*Segnen.*2024.*Salt Atlas/,
      /Spell\s+Bless\s+2024.*Salt Atlas/,
    ],
    [
      "hill-bless:2024",
      /Zauber.*Segnen.*2024.*Hill Almanac/,
      /Spell\s+Bless\s+2024.*Hill Almanac/,
    ],
    ["mist-veil:2014", /Zauber.*Abendnebel.*2014/, /Spell.*Mist Veil.*2014/],
    ["mist:2024", /Zauber.*Nebel.*2024/, /Spell.*Mist.*2024/],
  ] as const;
  for (const [suffix, de, en] of choices) {
    const id = "lantern:spell:" + suffix;
    const german = page.getByRole("button", { name: de });
    await german.press("Space");
    const article = page.getByRole("article");
    await expect(article).toContainText("Zauber · " + suffix.slice(-4));
    if (suffix === "bless:2014") {
      await expect(article).toContainText("Muschelschale");
      await expect(article).toContainText("Hill Almanac");
      await expect(article).toContainText("Salzatlas");
    } else if (suffix === "bless:2024") {
      await expect(article).toContainText("Meersalz");
      await expect(article).not.toContainText("Hill Almanac");
    } else if (suffix === "hill-bless:2024") {
      await expect(article).toContainText("Hill Almanac");
      await expect(article).not.toContainText(
        /Meersalz|Salzatlas|Muschelschale/,
      );
    } else
      await expect(article.getByRole("heading", { level: 1 })).toHaveText(
        suffix === "mist:2024" ? "Nebel" : "Abendnebel",
      );
    await expect(page.getByRole("navigation")).toHaveCount(
      suffix === "hill-bless:2024" ? 0 : 1,
    );
    await page
      .getByRole("button", { name: "Zurück zur Kategorie" })
      .press("Enter");
    await expect(german).toBeFocused();
    await expect(german).not.toHaveCSS("outline-style", "none");
    await expect(selected).toHaveAttribute("value", id);
    await page.getByRole("button", { name: "English" }).tap();
    const english = page.getByRole("button", { name: en });
    await expect(english).toHaveAttribute("aria-pressed", "true");
    await expect(selected).toHaveAttribute("value", id);
    await english.tap();
    await expect(article).toContainText("Spell · " + suffix.slice(-4));
    await page.getByRole("button", { name: "Back to category" }).tap();
    await expect(english).toBeFocused();
    await expect(selected).toHaveAttribute("value", id);
    await page.getByRole("button", { name: "Deutsch" }).tap();
    await expect(german).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByRole("button", { name: /Schwur der/ }).press("Enter");
  await expect(page.getByRole("article")).toContainText(
    "Sternenobservatoriums",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    await page.evaluate(() => innerWidth),
  );
  await page.screenshot({
    path: test.info().outputPath("long-name.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Zurück zur Kategorie" }).tap();
  await page.getByRole("button", { name: /Beacon/ }).tap();
  await expect(page.getByRole("article")).toContainText(
    "Nur Name und Fundstelle",
  );
  await expect(page.getByRole("article")).toContainText("Hill Almanac");
  await page.getByRole("button", { name: "Zurück zur Kategorie" }).tap();
}

export async function checkEvidence(
  page: Page,
  width: number,
  theme: string,
  language: string,
) {
  const en = language === "en";
  const article = page.getByRole("article");
  for (const text of en
    ? [
        "Seashell",
        "English original",
        "Hold a seashell",
        "Salt Atlas (2024)",
        "p. 14",
        "Official clarification · Salt Atlas",
        "Summary · Mira",
        "Editorial conclusion · Mira",
        "The shell can be reused.",
      ]
    : [
        "Muschelschale",
        "Offizielle Übersetzung",
        "Halte eine Muschelschale",
        "Salzatlas (2024)",
        "S. 12",
        "Offizielle Klarstellung · Salt Atlas",
        "Zusammenfassung · Mira",
        "Redaktioneller Schluss · Mira",
        "Die Schale lässt sich erneut verwenden.",
      ])
    await expect(article).toContainText(text);
  await expect(article).toContainText("Revision 2");
  await expect(article).toContainText("Hill Almanac");
  const citations = article
    .getByRole("list", { name: en ? "Sources" : "Fundstellen" })
    .getByRole("listitem");
  await expect(citations).toHaveCount(2);
  await expect(citations.first()).toContainText(en ? "p. 14" : "S. 12");
  await expect(citations.last()).toContainText(
    en ? "No location recorded" : "Kein Fundort erfasst",
  );
  await expect(article.getByRole("button")).toHaveCount(0);
  const back = page.getByRole("button", {
    name: en ? "Back to category" : "Zurück zur Kategorie",
  });
  await expect(back).toBeFocused();
  await expect(back).not.toHaveCSS("outline-style", "none");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    width,
  );
  await page.screenshot({
    path: test
      .info()
      .outputPath(["evidence", width, theme, language].join("-") + ".png"),
    fullPage: true,
  });
  await back.press("Enter");
}
export async function checkLostChoice(page: Page, nested = false) {
  await page
    .getByRole("button", {
      name: nested ? "Zur Zauberliste" : "Zurück zur Kategorie",
    })
    .press("Enter");
  await expect(page.getByRole("alert")).toContainText("nicht mehr verfügbar");
  await expect(page.getByRole("region", { name: "Zauber" })).toBeFocused();
  await expect(page.getByRole("alert")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { pressed: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Segnen.*2014/ })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: /Segnen.*2024.*Salt Atlas/ }),
  ).toBeEnabled();
  await page.screenshot({ path: test.info().outputPath("withdrawn.png") });
}
