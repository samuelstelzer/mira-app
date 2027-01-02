import { expect, test, type Page } from "@playwright/test";
import { checkRows } from "./cataloguePresentation";

async function tabToResults(page: Page) {
  await page.getByRole("searchbox").press("Tab");
  await expect(
    page.getByRole("button", { name: /Clear search|Eingabe löschen/ }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: /Back to overview|Zur Übersicht/ }),
  ).toBeFocused();
  const filters = page
    .getByRole("group", { name: /Categories|Kategorien/ })
    .getByRole("button");
  const count = (await page.getByRole("combobox").isVisible())
    ? 1
    : await filters.count();
  for (let i = 0; i <= count; i++) await page.keyboard.press("Tab");
}

async function returnFromRule(page: Page, heading: RegExp, part: string) {
  const detail = page.getByRole("article");
  await expect(detail.getByRole("heading", { level: 1 })).toHaveText(heading);
  await expect(detail).toContainText(part);
  const back = page.getByRole("button", {
    name: /Zurück zu den Treffern|Back to results/,
  });
  await expect(back).toBeFocused();
  await back.press("Enter");
  await expect(
    page.getByRole("listitem").getByRole("button", { pressed: true }),
  ).toBeFocused();
}
export async function checkSearch(page: Page) {
  const input = page.getByRole("searchbox", {
    name: "Deutscher oder englischer Name",
  });
  const items = page.getByRole("listitem");
  const status = page.getByRole("status");
  await input.fill("   ");
  await expect(status).toContainText("Namen eingeben");
  await expect(
    page.getByText("Auswahl aus Beispielpublikationen"),
  ).toBeVisible();
  await input.fill("l");
  await expect(items.filter({ hasText: "A Blessing" })).toHaveCount(1);
  await expect(items.filter({ hasText: "Segnen" })).toHaveCount(1);
  await input.fill("less");
  await expect(items).toHaveText([
    /Ein Segen.*A Blessing/,
    /Segnen.*Bless/,
    /Zephyr.*Alternativname · Englisch\s*Bless/,
  ]);
  await input.fill(" bLeSs ");
  await expect(items).toHaveText([
    /Zauber.*Segnen.*Englisch · Bless/,
    /Zephyr.*Alternativname · Englisch\s*Bless/,
    /Ein Segen.*A Blessing/,
  ]);
  await expect(status).toHaveText("3 Treffer");
  await checkRows(items);
  await expect(input).toBeFocused();
  await items.first().getByRole("button").press("Space");
  await returnFromRule(page, /Segnen/, "Meersalz");
  const selected = items.getByRole("button", { pressed: true });
  await expect(selected).toHaveText(/✓/);
  await expect(selected).toHaveCSS("box-shadow", "none");
  await expect(selected).toHaveCSS("outline-style", "solid");
  await expect(selected).toHaveCSS("outline-width", "2px");
  await expect(selected).toHaveCSS("outline-offset", "-2px");
  await selected.press("Tab");
  await expect(selected).not.toHaveCSS("box-shadow", "none");
  const next = items.nth(1).getByRole("button");
  await expect(next).toBeFocused();
  await expect(next).toHaveCSS("outline-style", "solid");
  await items.last().getByRole("button").hover();
  await expect(selected).toContainText("Segnen");
  await page.screenshot({
    path: test.info().outputPath("search-selection.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("button", { pressed: true })).toContainText(
    "Bless",
  );
  const field = page.getByRole("searchbox");
  await expect(field).toHaveValue(" bLeSs ");
  await field.fill("Segnen");
  await expect(items).toHaveText([/Spell.*Bless.*German · Segnen/]);
  await expect(status).toHaveText("1 match");
  await page.getByRole("button", { name: "Deutsch" }).click();
  await field.fill("Beacon");
  await expect(items).toHaveText([/Beacon\s*EN/]);
  await field.fill("Pathfinder");
  await expect(items).toHaveText([/Klasse.*Pfadfinderin.*Pathfinder/]);
  await field.fill("absent");
  await expect(status).toContainText("Keine Treffer");
  await page.getByRole("button", { name: "Eingabe löschen" }).press("Enter");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await expect(status).toContainText("Namen eingeben");
}

export async function checkRecordedNames(page: Page) {
  const field = page.getByRole("searchbox");
  const items = page.getByRole("listitem");
  await field.fill("  lunar GUARD ");
  await expect(items).toHaveText([
    /Mondschutz.*Alternativname · Englisch\s*Lunar Guard/,
  ]);
  await expect(items.getByText("Lunar Guard")).toHaveAttribute("lang", "en");
  await items.getByRole("button").press("Space");
  await returnFromRule(page, /Mondschutz/, "2014");
  await page.getByRole("button", { name: "English" }).click();
  await expect(field).toHaveValue("  lunar GUARD ");
  await expect(items.getByRole("button", { pressed: true })).toContainText(
    "Moon Ward",
  );
  await expect(items).toHaveText([
    /Moon Ward.*Alternative name · English\s*Lunar Guard/,
  ]);
  await field.fill("Silver Shelter");
  await expect(items).toHaveText([
    /Moon Ward.*Former name · English\s*Silver Shelter/,
  ]);
  await field.fill("Silberhort");
  await expect(items).toHaveText([
    /Moon Ward.*Former name · German\s*Silberhort/,
  ]);
  await page.getByRole("button", { name: "Deutsch" }).click();
  await field.fill("Verhüllter Mond");
  await expect(page.getByRole("status")).toContainText("Keine Treffer");
  await expect(items).toHaveCount(0);
}

export async function checkVariants(page: Page) {
  const field = page.getByRole("searchbox");
  const groups = page.getByRole("listitem");
  const choices = groups.getByRole("button");
  await field.fill("Moon Ward");
  await expect(groups).toHaveText([
    /Zauber.*Mondschutz.*Moon Ward.*2014.*2024/,
  ]);
  await expect(groups.getByText("Mondschutz", { exact: true })).toHaveCount(1);
  await expect(groups.getByText("Moon Ward", { exact: true })).toHaveCount(1);
  await expect(choices).toHaveCount(2);
  await expect(groups.getByRole("button", { pressed: false })).toHaveCount(2);
  await expect(choices.first()).toHaveAccessibleName(
    /Mondschutz.*2014.*Salt Atlas/,
  );
  await expect(choices.last()).toHaveAccessibleName(
    /Mondschutz.*2024.*Hill Almanac/,
  );
  await choices.last().press("Space");
  await returnFromRule(page, /Mondschutz/, "2024");
  await page.getByRole("button", { name: "English" }).click();
  await expect(field).toHaveValue("Moon Ward");
  await expect(
    groups.getByRole("button", { pressed: true }),
  ).toHaveAccessibleName(/Moon Ward.*2024/);
  await field.fill("Silver Shelter");
  await expect(choices).toHaveText([
    /Moon Ward.*Former name.*Silver Shelter.*2014/,
  ]);
  await expect(choices).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Deutsch" }).click();
  await field.fill("Echo");
  await expect(groups).toHaveText([
    /Echo.*2024.*Salt Atlas/,
    /Echo.*2024.*Hill Almanac/,
  ]);
  await choices.first().click();
  await returnFromRule(page, /Echo/, "Salzatlas");
  await expect(groups.getByRole("button", { pressed: true })).toHaveText([
    /Salt Atlas/,
  ]);
  await choices.last().press("Enter");
  await returnFromRule(page, /Echo/, "Hill Almanac");
  await expect(groups.getByRole("button", { pressed: true })).toHaveText([
    /Hill Almanac/,
  ]);
  await field.fill("Mist");
  await expect(groups).toHaveText([
    /Nebel.*2024.*Abendnebel.*2014/,
    /Echo.*Mist Echo/,
  ]);
  await expect(groups.first().getByRole("button")).toHaveCount(2);
  await field.fill("f");
  await expect(choices.filter({ hasText: "Pfadfinderin" })).toContainText(
    /Klasse.*2024/,
  );
  await expect(choices.filter({ hasText: "Frost" })).toContainText(
    /Zauber.*2024/,
  );
}

export async function checkPublishedDetail(page: Page) {
  const field = page.getByRole("searchbox");
  const article = page.getByRole("article");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const theme of ["dark", "light"]) {
      for (const language of ["de", "en"]) {
        const en = language === "en";
        await field.fill(en ? "Segnen" : "Bless");
        const result = page.getByRole("listitem").getByRole("button", {
          name: en ? /Bless.*German/ : /Segnen.*Englisch/,
        });
        await expect(result).toContainText("2024 · Salt Atlas");
        await result.press("Enter");
        await expect(article).toContainText(en ? "Sea salt" : "Meersalz");
        await expect(article.locator("dd").last()).toContainText(
          en ? "Minimum value unknown" : "Mindestwert unbekannt",
        );
        await expect(article).toContainText(
          en ? "tide turns" : "Gezeitenwende",
        );
        await expect(article).toContainText(
          en ? "Salt Atlas (2024)" : "Salzatlas (2024)",
        );
        await expect(article).toContainText(
          en ? "Tides · p. 23" : "Gezeiten · S. 17",
        );
        const back = page.getByRole("button", {
          name: en ? "Back to results" : "Zurück zu den Treffern",
        });
        await expect(back).toBeFocused();
        await expect(back).not.toHaveCSS("outline-style", "none");
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: test
            .info()
            .outputPath(["detail", width, theme, language].join("-") + ".png"),
          fullPage: true,
        });
        await back.click();
        await expect(result).toBeFocused();
        await page
          .getByRole("button", { name: en ? "Deutsch" : "English" })
          .click();
      }
      await page.getByRole("switch").click();
    }
  }
}
export async function checkRelated(page: Page, app: boolean) {
  await page.setViewportSize({ width: 320, height: 450 });
  await page.getByRole("searchbox").fill("Silver Shelter");
  await page.getByRole("listitem").getByRole("button").press("Enter");
  const article = page.getByRole("article");
  const reading = page.getByRole("group", { name: "Lesesprache" });
  const variant = page.getByRole("navigation").getByRole("button");
  await expect(article).toContainText("Ein blasser Ring");
  const original = page.url();
  const size = () => page.evaluate(() => history.length);
  const initial = await size();
  await expect(article).not.toContainText("Redaktion");
  await expect(variant).toHaveCount(1);
  await reading.getByRole("button", { name: "English" }).press("Enter");
  await expect(article).toContainText("A pale ring");
  await expect(article).toContainText("Night watch · p. 34");
  await expect(variant).toHaveAccessibleName(/Moon Ward.*2024.*Hill Almanac/);
  if (app)
    await page.route(
      "**/api/rules/*2024",
      async (route) => {
        await page.context().setOffline(true);
        await route.continue();
      },
      { times: 1 },
    );
  await variant.focus();
  const top = await page.evaluate(() => scrollY);
  expect(top).toBeGreaterThan(0);
  try {
    await variant.press("Enter");
    if (app)
      await expect(
        page.getByRole("status").filter({ hasText: "Verbindung unterbrochen" }),
      ).toBeVisible();
    await expect(page.getByRole("alert")).toContainText("Moon Ward (2024)");
    await expect(article).toContainText("A pale ring");
    expect(page.url()).toBe(original);
    expect(await size()).toBe(initial);
    await page.screenshot({
      path: test.info().outputPath("retry.png"),
      fullPage: true,
    });
  } finally {
    if (app) await page.context().setOffline(false);
  }
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(article).toContainText("A silver circle");
  await expect(article).toContainText("Silver paths · p. 71");
  await expect(article).not.toContainText("Salt Atlas");
  if (app) {
    expect(page.url()).toContain("2024");
    expect(await size()).toBe(initial + 1);
    await page.context().setOffline(true);
    await page.goBack();
  } else
    await page
      .getByRole("button", { name: "Zurück zur vorigen Variante" })
      .click();
  await expect(article).toContainText("A pale ring");
  await expect(variant).toBeFocused();
  expect(page.url()).toBe(original);
  expect(await page.evaluate(() => scrollY)).toBe(top);
  if (app) {
    await expect(page.getByRole("alert")).toContainText(
      "zuletzt geladene Fassung",
    );
    await page.screenshot({
      path: test.info().outputPath("offline-back.png"),
      fullPage: true,
    });
    await page.context().setOffline(false);
    await page.getByRole("button", { name: "Erneut versuchen" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(article).toContainText("A pale ring");
  }
}
export async function checkReadingLanguages(page: Page) {
  const field = page.getByRole("searchbox");
  const article = page.getByRole("article");
  const reading = page.getByRole("group", {
    name: /Lesesprache|Reading language/,
  });
  const result = page.getByRole("listitem").getByRole("button");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const theme of ["dark", "light"]) {
      for (const lang of ["de", "en"]) {
        const de = lang === "de";
        await field.fill("Moon Ward");
        await result.last().tap();
        await expect(article).toHaveAttribute("lang", lang);
        await expect(article).toContainText(
          de ? "Redaktionelle Übersetzung · Mira" : "A silver circle",
        );
        await expect(article).toContainText(
          de ? "EN · Silver paths" : "Silver paths · p. 71",
        );
        const button = reading.getByRole("button", {
          name: de ? "English" : "Deutsch",
        });
        await button.press("Enter");
        await expect(button).toBeFocused();
        await expect(button).not.toHaveCSS("outline-style", "none");
        await expect(article).toContainText(
          de ? "A silver circle" : "Redaktionelle Übersetzung · Mira",
        );
        await expect(article).not.toContainText(
          de ? "Mira" : "A silver circle",
        );
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: test.info().outputPath([width, theme, lang].join("-") + ".png"),
          fullPage: true,
        });
        await page
          .getByRole("button", {
            name: de ? "Zurück zu den Treffern" : "Back to results",
          })
          .tap();
        await expect(field).toHaveValue("Moon Ward");
        await page
          .getByRole("button", {
            name: de ? "English" : "Deutsch",
            exact: true,
          })
          .click();
      }
      await page.getByRole("switch").click();
    }
  }
  await field.fill("Abendnebel");
  await result.click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /Nebel.*2024/ })
    .click();
  await expect(article.getByRole("heading", { level: 1 })).toHaveText("Nebel");
  await expect(article).toContainText("Salzatlas");
}
export async function checkDirectReturn(page: Page) {
  const field = page.getByRole("searchbox");
  const choices = page.getByRole("listitem").getByRole("button");
  const article = page.getByRole("article");
  const previous = page.getByRole("button", {
    name: /Zurück zur vorigen Variante|Back to previous variant/,
  });
  const results = page.getByRole("button", {
    name: /Zurück zu den Treffern|Back to results/,
  });
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 640 });
    for (const theme of ["dark", "light"]) {
      for (const language of ["de", "en"]) {
        const de = language === "de";
        await field.fill("Silver Shelter");
        await expect(choices).toHaveText([/Silver Shelter.*2014/]);
        await choices.tap();
        await expect(article).toContainText("2014");
        await page.getByRole("navigation").getByRole("button").tap();
        await expect(article.locator("header")).toContainText("2024");
        await expect(previous).toBeInViewport();
        await expect(previous).toBeFocused();
        await previous.press("Tab");
        await expect(results).toBeFocused();
        await expect(results).not.toHaveCSS("outline-style", "none");
        await expect(results).toBeInViewport();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: test
            .info()
            .outputPath([width, theme, language].join("-") + ".png"),
        });
        await results.tap();
        await expect(field).toHaveValue("Silver Shelter");
        await expect(choices).toHaveText([/Silver Shelter.*2014/]);
        await expect(choices).toBeFocused();
        await expect(choices).toHaveAttribute("aria-pressed", "true");
        await page
          .getByRole("button", { name: de ? "English" : "Deutsch" })
          .tap();
      }
      await page.getByRole("switch").tap();
    }
  }
}

export function searchTests() {
  test("does not revive a cleared or edited search after history navigation and reload", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Nachschlagewerk/ }).click();
    const field = page.getByRole("searchbox");
    const rows = page.getByRole("listitem");
    const selected = rows.getByRole("button", { pressed: true });
    const filters = page.getByRole("group", { name: "Kategorien" });
    async function selectMatch() {
      await field.fill("Bless");
      await rows.first().getByRole("button").click();
      await returnFromRule(page, /Segnen/, "Meersalz");
    }
    await selectMatch();
    await page.getByRole("button", { name: "Zur Übersicht" }).click();
    await page.goBack();
    await expect(
      page.getByRole("link", { name: /Nachschlagewerk/ }),
    ).toBeVisible();
    await page.goForward();
    await expect(field).toHaveValue("");
    await expect(rows).toHaveCount(4);
    await expect(selected).toHaveCount(0);
    await selectMatch();
    await page.getByRole("button", { name: "Zur Übersicht" }).click();
    await page.reload();
    await expect(field).toHaveValue("");
    await expect(rows).toHaveCount(4);
    await selectMatch();
    await field.fill(" f ");
    await filters.getByRole("button", { name: /Klassen.*1/ }).click();
    await page.reload();
    await expect(field).toHaveValue(" f ");
    await expect(rows).toHaveText([/Pfadfinderin/]);
    await expect(selected).toHaveCount(0);
    await page.goBack();
    await expect(
      page.getByRole("link", { name: /Nachschlagewerk/ }),
    ).toBeVisible();
  });
  test("keeps whitespace and the caret when the final letter leaves a category active", async ({
    page,
  }) => {
    await page.goto("/#/catalogue");
    const field = page.getByRole("searchbox");
    await field.fill(" f ");
    await page
      .getByRole("group", { name: "Kategorien" })
      .getByRole("button", { name: /Klassen.*1/ })
      .click();
    await field.press("End");
    await field.press("ArrowLeft");
    await field.press("Backspace");
    await expect(page).toHaveURL(/#\/catalogue\/class$/);
    await expect(page.getByRole("listitem")).toHaveText([/Pfadfinderin/]);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("  ");
    await expect(field).toHaveJSProperty("selectionStart", 1);
    await field.press("f");
    await expect(field).toHaveValue(" f ");
  });
  test("combines category browsing with live name matches and returns to the filtered result", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Namenssuche/ })).toHaveCount(
      0,
    );
    await page.getByRole("link", { name: /Nachschlagewerk/ }).click();
    const field = page.getByRole("searchbox");
    const overview = page.getByRole("button", { name: "Zur Übersicht" });
    const rows = page.getByRole("listitem");
    const image = async (name: string) => {
      await page.mouse.move(0, 0);
      await page.screenshot({
        path: test.info().outputPath(name + ".png"),
        fullPage: true,
      });
    };
    await expect(rows).toHaveCount(4);
    await image("overview");
    const before = await field.boundingBox();
    await field.fill(" f ");
    await expect(field).toBeFocused();
    const filters = page.getByRole("group", { name: "Kategorien" });
    await expect(
      filters.getByRole("button", { name: /Klassen.*1/ }),
    ).toBeVisible();
    await expect(field).toHaveJSProperty("value", " f ");
    expect((await field.boundingBox())?.y).toBe(before?.y);
    await image("find");
    await filters.getByRole("button", { name: /Monster/ }).click();
    await expect(page.getByRole("status")).toContainText("Keine Treffer");
    await expect(rows).toHaveCount(0);
    await filters.getByRole("button", { name: /Klassen/ }).click();
    await expect(rows).toHaveCount(1);
    await page.setViewportSize({ width: 390, height: 800 });
    const selector = page.getByRole("combobox", { name: "Filter" });
    await expect(selector).toHaveValue("class");
    await image("narrow");
    const match = rows.getByRole("button", { name: /Pfadfinderin/ });
    await match.tap();
    await expect(page).toHaveURL(/#\/rule\/trail:class:pathfinder:2024$/);
    await returnFromRule(page, /Pfadfinderin/, "Trefferwürfel");
    await expect(match).toBeFocused();
    await expect(field).toHaveValue(" f ");
    await expect(selector).toHaveValue("class");
    await field.press("Escape");
    await expect(field).toBeFocused();
    await expect(rows).toHaveText([/Pfadfinderin/]);
    await expect(page).toHaveURL(/#\/catalogue\/class$/);
    await overview.tap();
    await expect(rows).toHaveCount(4);
    await page.setViewportSize({ width: 320, height: 680 });
    await page.getByRole("button", { name: /Zauber 21/ }).tap();
    await expect(rows).toHaveCount(19);
    await field.fill("Moon Ward");
    const newer = rows.getByRole("button", { name: /2024/ });
    await newer.tap();
    await expect(page).toHaveURL(/#\/rule\/lantern:spell:moon-ward:2024$/);
    await returnFromRule(page, /Mondschutz/, "2024");
    await expect(selector).toHaveValue("spell");
    await field.press("Escape");
    await expect(rows).toHaveCount(19);
    await expect(rows.filter({ hasText: "Mondschutz" })).not.toContainText(
      "2024",
    );
    await page.getByRole("button", { name: "English" }).tap();
    await page.getByRole("switch").tap();
    await field.fill("Bless");
    await expect(rows).toHaveCount(3);
    await image("mobile");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
  });
  test("can still browse after name search fails and search after the overview fails", async ({
    page,
  }) => {
    await page.route("**/api/catalogue", (route) => route.abort(), {
      times: 1,
    });
    await page.goto("/#/catalogue");
    await expect(page.getByRole("alert")).toBeVisible();
    const field = page.getByRole("searchbox");
    await field.fill("Bless");
    await expect(page.getByRole("listitem")).toHaveCount(3);
    await page.getByRole("button", { name: "Erneut versuchen" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await field.press("Escape");
    await page.getByRole("button", { name: /Zauber 21/ }).click();
    await page.route("**/api/name-search?*", (route) => route.abort(), {
      times: 1,
    });
    await field.fill("Bless");
    await expect(page.getByRole("alert")).toContainText("Suche");
    await page.getByRole("button", { name: "Erneut versuchen" }).click();
    await expect(page.getByRole("listitem")).toHaveCount(3);
    await expect(
      page
        .getByRole("group", { name: "Kategorien" })
        .getByRole("button", { name: /Zauber.*3/ }),
    ).toHaveAttribute("aria-current", "true");
    await field.press("Escape");
    await expect(page.getByRole("listitem")).toHaveCount(19);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
  test("returns directly to the single former-name match", async ({ page }) => {
    await page.goto("/#/search");
    await checkDirectReturn(page);
  });
  test("restores the original list stepwise and directly, keeping skipped details for Forward", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 450 });
    await page.goto("/#/search");
    const field = page.getByRole("searchbox");
    const items = page.getByRole("listitem");
    const match = items.getByRole("button", { name: /Mondschutz.*2014/ });
    const article = page.getByRole("article");
    const related = page.getByRole("navigation").getByRole("button");
    const results = page.getByRole("button", {
      name: "Zurück zu den Treffern",
    });
    const position = () => page.evaluate(() => scrollY);
    await field.fill("  O ");
    const category = page.getByRole("combobox");
    await category.selectOption("spell");
    await expect(match).not.toBeInViewport();
    await match.focus();
    const top = await position();
    expect(top).toBeGreaterThan(0);
    const labels = items.locator(".heading, .entry");
    const order = await labels.allTextContents();
    expect(order.join(" ")).toContain("Sternenobservatoriums");
    async function expectList() {
      await expect(category).toHaveValue("spell");
      await expect(match).toBeFocused();
      await expect(match).toHaveAttribute("aria-pressed", "true");
      await expect(field).toHaveValue("  O ");
      expect(await labels.allTextContents()).toEqual(order);
      expect(await position()).toBe(top);
    }
    for (const direct of [false, true]) {
      await match.press("Enter");
      await expect(article).toContainText("Ein blasser Ring");
      await page
        .getByRole("group", { name: "Lesesprache" })
        .getByRole("button", { name: "English" })
        .press("Enter");
      await expect(article).toContainText("A pale ring");
      await related.focus();
      const readingTop = await position();
      expect(readingTop).toBeGreaterThan(0);
      await related.press("Enter");
      await expect(article).toContainText("A silver circle");
      if (!direct) {
        await page.goBack();
        await expect(article).toContainText("A pale ring");
        await expect(related).toBeFocused();
        expect(await position()).toBe(readingTop);
        await page.goBack();
        await expectList();
        continue;
      }
      await related.press("Enter");
      await expect(article).toContainText("A pale ring");
      await results.press("Enter");
      await expectList();
      await page.screenshot({ path: test.info().outputPath("selection.png") });
      await page.goForward();
      await expect(article).toContainText("A pale ring");
      await expect(related).toBeFocused();
      expect(await position()).toBe(readingTop);
      await page.goForward();
      await expect(article).toContainText("A silver circle");
      await page
        .getByRole("group", { name: "Lesesprache" })
        .getByRole("button", { name: "Deutsch" })
        .press("Enter");
      await expect(article).toContainText("Ein silberner Kreis");
      await page.goForward();
      await expect(article).toContainText("Ein blasser Ring");
      await results.press("Enter");
      await expectList();
      await page.goForward();
      await expect(article).toContainText("Ein blasser Ring");
    }
  });
  test("goes Back offline after a failed switch to the previous variant", async ({
    page,
    context,
  }) => {
    await page.goto("/#/rule/lantern:spell:moon-ward:2014");
    const variant = page.getByRole("navigation").getByRole("button");
    const article = page.getByRole("article");
    await variant.click();
    await expect(article).toContainText("Ein silberner Kreis");
    await context.setOffline(true);
    await variant.click();
    await expect(page.getByRole("alert")).toContainText("Mondschutz (2014)");
    await expect(article).toContainText("Ein silberner Kreis");
    await page.goBack();
    await expect(article).toContainText("Ein blasser Ring");
    await expect(page.getByRole("alert")).toContainText(
      "zuletzt geladene Fassung",
    );
  });
  test("retries the same variant and restores reading position", async ({
    page,
  }) => {
    await page.goto("/#/search");
    await checkRelated(page, true);
  });
  test("changes reading language independently", async ({ page }) => {
    await page.goto("/#/search");
    await checkReadingLanguages(page);
  });
  test("reads localized published evidence", async ({ page }) => {
    await page.goto("/#/search");
    await checkPublishedDetail(page);
  });
  test("restores position, untouched input and the actual variant with no typing history", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 500 });
    await page.goto("/");
    await page.getByRole("link", { name: /Nachschlagewerk/ }).click();
    const field = page.getByRole("searchbox");
    await field.fill("b");
    await field.fill(" e ");
    const items = page.getByRole("listitem");
    const button = items.getByRole("button", { name: /Zephyr/ });
    await button.focus();
    const top = await page.evaluate(() => scrollY);
    expect(top).toBeGreaterThan(0);
    const labels = items.locator(".entry");
    const list = await labels.allTextContents();
    await button.press("Enter");
    await expect(page.getByRole("article")).toContainText("Zephyr");
    await page.goBack();
    await expect(button).toBeFocused();
    await expect(field).toHaveValue(" e ");
    expect(await labels.allTextContents()).toEqual(list);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => scrollY)).toBe(top);
    await page.goForward();
    await expect(page.getByRole("article")).toContainText("Zephyr");
    await page.getByRole("button", { name: "Zurück zu den Treffern" }).tap();
    await expect(button).toBeFocused();
    await page.goBack();
    await expect(
      page.getByRole("link", { name: /Nachschlagewerk/ }),
    ).toBeVisible();
  });
  test("opens a fresh link with no query and keeps gaps next to known facts", async ({
    page,
    context,
  }) => {
    await page.goto("/#/search");
    await page.getByRole("searchbox").fill("Dawn");
    await page.getByRole("listitem").getByRole("button").tap();
    await expect(page.getByRole("article")).toContainText("Morgenrot");
    const direct = await context.newPage();
    const requests: string[] = [];
    direct.on("request", (r) => {
      if (r.url().includes("/api/")) requests.push(r.url());
    });
    await direct.goto(page.url());
    const detail = direct.getByRole("article");
    for (const part of [
      "Morgenrot",
      "Strittig",
      "eingeschränkt",
      "Nicht erforderlich",
      "Original · EN",
      "daybreak",
      "Salt Atlas",
      "EN · Sunrise · p. 45",
    ])
      await expect(detail).toContainText(part);
    expect(requests).toHaveLength(1);
    await direct.screenshot({ path: test.info().outputPath("partial.png") });
    await direct.getByRole("button", { name: "Zur Namenssuche" }).tap();
    await expect(direct.getByRole("searchbox")).toHaveValue("");
    await direct.getByRole("searchbox").fill("Beacon");
    await direct.getByRole("listitem").getByRole("button").tap();
    await expect(detail).toContainText("Nur Name und Fundstelle");
    await expect(detail).toContainText("Hill Almanac");
    await direct.close();
  });
  test("keeps denied data out of direct links and restores a changed list without a substitute", async ({
    page,
  }) => {
    const denied = page.waitForResponse("**/api/rules/*");
    await page.goto("/#/rule/lantern:spell:sealed:2024");
    expect((await denied).status()).toBe(404);
    const response = await page.request.get((await denied).url());
    expect(await response.json()).toEqual({ code: "rule_unavailable" });
    await expect(page.getByRole("alert")).toHaveText(
      "Diese Regel ist nicht verfügbar.",
    );
    await page.getByRole("button", { name: "Zur Namenssuche" }).tap();
    const field = page.getByRole("searchbox");
    await field.fill("Moon Ward");
    const spells = page
      .getByRole("group", { name: "Kategorien" })
      .getByRole("button", { name: /Zauber/ });
    await spells.click();
    await page.getByRole("button", { name: /Mondschutz.*2014/ }).tap();
    const detail = page.getByRole("article");
    await expect(detail).toContainText("2014");
    await expect(detail).toContainText("Salzatlas");
    await expect(detail).toContainText("Hill Almanac");
    await page.getByRole("navigation").getByRole("button").tap();
    await expect(detail).toContainText("Ein silberner Kreis");
    await page.route(
      "**/api/name-search?*",
      async (route) => {
        const response = await route.fetch();
        const rows: { edition: string }[] = await response.json();
        await route.fulfill({
          response,
          json: rows.filter((r) => r.edition !== "2014"),
        });
      },
      { times: 1 },
    );
    await page.getByRole("button", { name: "Zurück zu den Treffern" }).tap();
    await expect(page.getByRole("alert")).toContainText("nicht mehr verfügbar");
    await expect(page.getByRole("region", { name: "Zauber" })).toBeFocused();
    await expect(
      page.getByRole("listitem").getByRole("button", { pressed: false }),
    ).toContainText("2024");
    await expect(spells).toHaveAttribute("aria-current", "true");
    await page
      .getByRole("group", { name: "Kategorien" })
      .getByRole("button", { name: /Alle Kategorien/ })
      .click();
    await field.fill("Pathfinder");
    await page.getByRole("listitem").getByRole("button").click();
    await expect(detail).toContainText("Trefferwürfel W10");
  });
  test("retries a failed load and keeps the loaded rule readable offline", async ({
    page,
    context,
  }) => {
    await page.route("**/api/rules/*", (route) => route.abort(), { times: 1 });
    await page.goto("/#/rule/lantern:spell:bless:2024");
    await expect(page.getByRole("alert")).toContainText("nicht geladen");
    await page.getByRole("button", { name: "Erneut versuchen" }).tap();
    await expect(page.getByRole("article")).toContainText("Meersalz");
    await context.setOffline(true);
    await expect(page.getByRole("status")).toContainText(
      "Verbindung unterbrochen",
    );
    await expect(page.getByRole("article")).toContainText("Meersalz");
    await context.setOffline(false);
    await expect(page.getByRole("status")).toHaveCount(0);
  });

  test("groups only matching variants without a default edition", async ({
    page,
  }) => {
    await page.goto("/#/search");
    const response = page.waitForResponse("**/api/name-search?*");
    await checkVariants(page);
    expect(await (await response).json()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "lantern:spell:moon-ward:2014",
          edition: "2014",
          conceptId: "lantern:concept:moon-ward",
        }),
        expect.objectContaining({
          id: "lantern:spell:moon-ward:2024",
          edition: "2024",
          conceptId: "lantern:concept:moon-ward",
        }),
      ]),
    );
  });
  test("explains one variant and delivers only its strongest permitted reason", async ({
    page,
  }) => {
    await page.goto("/#/search");
    await checkRecordedNames(page);
    for (const [query, kind] of [
      ["Lunar Guard", "alternative"],
      ["Silver Shelter", "historical"],
    ] as const) {
      const response = page.waitForResponse("**/api/name-search?*");
      await page.getByRole("searchbox").fill(query);
      expect(await (await response).json()).toEqual([
        {
          id: "lantern:spell:moon-ward:2014",
          conceptId: "lantern:concept:moon-ward",
          edition: "2014",
          source: "Salt Atlas",
          category: "spell",
          de: "Mondschutz",
          en: "Moon Ward",
          matched: { language: "en", kind, name: query },
          exact: true,
        },
      ]);
    }
  });
  test("finds authorized names without a character or category", async ({
    page,
  }) => {
    const paths: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/")) paths.push(path);
    });
    await page.goto("/");
    await page.goto("/#/search");
    await checkSearch(page);
    for (const term of [
      "Verhüllter Mond",
      "Salt Atlas",
      "lantern",
      "Sealed",
      "Gesperrt",
      "Old text",
      "daybreak",
    ]) {
      const response = page.waitForResponse("**/api/name-search?*");
      await page.getByRole("searchbox").fill(term);
      expect(await (await response).json()).toEqual([]);
    }
    expect(new Set(paths)).toEqual(
      new Set([
        "/api/name-search",
        "/api/rules/lantern%3Aspell%3Abless%3A2024",
      ]),
    );
    await page.goBack();
    await expect(
      page.getByRole("link", { name: /Nachschlagewerk/ }),
    ).toBeVisible();
  });
  test("recovers with the same query after a network failure", async ({
    page,
  }) => {
    await page.goto("/#/search");
    await page.route("**/api/name-search?*", (route) => route.abort(), {
      times: 1,
    });
    const input = page.getByRole("searchbox");
    await input.fill("Bless");
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("Bless");
    await page.getByRole("button", { name: "Erneut versuchen" }).tap();
    await expect(page.getByRole("listitem")).toHaveCount(3);
  });
  test("discards earlier responses and errors after editing or clearing", async ({
    page,
  }) => {
    await page.goto("/#/search");
    const input = page.getByRole("searchbox");
    for (const clear of [false, true])
      for (const fail of [false, true]) {
        let received = () => {};
        const ready = new Promise<void>((resolve) => {
          received = resolve;
        });
        let release = () => {};
        const gate = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route("**/api/name-search?q=Bless", async (route) => {
          const response = await route.fetch();
          received();
          await gate;
          if (fail) await route.abort();
          else await route.fulfill({ response });
        });
        try {
          await input.fill("Bless");
          await ready;
          await expect(page.getByRole("status")).toContainText("Suche läuft");
          if (clear)
            await page.getByRole("button", { name: "Eingabe löschen" }).tap();
          else await input.fill("Beacon");
          await expect(page.getByRole("status")).toContainText(
            clear ? "Namen eingeben" : "1 Treffer",
          );
        } finally {
          release();
          await page.unrouteAll({ behavior: "wait" });
        }
        await expect(input).toBeFocused();
        await expect(page.getByRole("status")).toContainText(
          clear ? "Namen eingeben" : "1 Treffer",
        );
        await expect(page.getByRole("alert")).toHaveCount(0);
        await expect(page.getByRole("listitem")).toHaveText(
          clear ? [] : [/Beacon/],
        );
      }
  });
  test("keeps matched names readable with touch and keyboard", async ({
    page,
  }) => {
    await page.goto("/#/search");
    const input = page.getByRole("searchbox");
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const theme of ["dark", "light"]) {
        await expect(page.getByRole("switch")).toHaveAttribute(
          "aria-checked",
          String(theme === "dark"),
        );
        for (const language of ["de", "en"]) {
          const en = language === "en";
          await input.fill("Moon Ward");
          const editions = page.getByRole("listitem").getByRole("button");
          await expect(editions).toHaveCount(2);
          await editions.first().tap();
          await returnFromRule(page, /Moon Ward|Mondschutz/, "2014");
          await expect(editions.first()).toHaveAttribute(
            "aria-pressed",
            "true",
          );
          await editions.first().press("Tab");
          await expect(editions.last()).toBeFocused();
          await expect(editions.last()).not.toHaveCSS("outline-style", "none");
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width);
          await page.screenshot({
            path: test
              .info()
              .outputPath(
                ["variants", width, theme, language].join("-") + ".png",
              ),
            fullPage: true,
          });
          await input.fill(en ? "Lunar Guard" : "Silver Shelter");
          const recorded = page.getByRole("listitem").getByRole("button");
          await expect(recorded).toContainText(
            en ? "Alternative name" : "Früherer Name",
          );
          await recorded.tap();
          await returnFromRule(page, /Moon Ward|Mondschutz/, "2014");
          await expect(recorded).toHaveAttribute("aria-pressed", "true");
          await tabToResults(page);
          await expect(recorded).toBeFocused();
          await expect(recorded).not.toHaveCSS("outline-style", "none");
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width);
          await page.screenshot({
            path: test
              .info()
              .outputPath(
                ["recorded", width, theme, language].join("-") + ".png",
              ),
            fullPage: true,
          });
          await input.fill(en ? "Schwur" : "Oath");
          const result = page.getByRole("listitem").getByRole("button");
          await expect(result).toContainText("Sternenobservatoriums");
          await expect(result).toContainText("Astronomical Observatory");
          await tabToResults(page);
          await expect(result).toBeFocused();
          await expect(result).not.toHaveCSS("outline-style", "none");
          await page.keyboard.press("Space");
          await returnFromRule(page, /Schwur|Oath/, "Hill Almanac");
          await expect(result).toHaveAttribute("aria-pressed", "true");
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width);
          await page.screenshot({
            path: test
              .info()
              .outputPath([width, theme, language].join("-") + ".png"),
            fullPage: true,
          });
          await page
            .getByRole("button", {
              name: en ? "Clear search" : "Eingabe löschen",
            })
            .tap();
          await expect(input).toBeFocused();
          await page
            .getByRole("button", { name: en ? "Deutsch" : "English" })
            .tap();
        }
        await page.getByRole("switch").tap();
      }
    }
  });
}
