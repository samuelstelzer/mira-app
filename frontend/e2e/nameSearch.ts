import { expect, test, type Page } from "@playwright/test";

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
  await expect(input).toBeFocused();
  await items.first().getByRole("button").press("Space");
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

export function searchTests() {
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
    await page.getByRole("link", { name: /Namenssuche/ }).press("Enter");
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
    expect(new Set(paths)).toEqual(new Set(["/api/name-search"]));
    await page.goBack();
    await expect(page.getByRole("link", { name: /Namenssuche/ })).toBeVisible();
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
        let release = () => {};
        const gate = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route(
          "**/api/name-search?q=Bless",
          async (route) => {
            const response = await route.fetch();
            await gate;
            if (fail) await route.abort();
            else await route.fulfill({ response });
          },
          { times: 1 },
        );
        try {
          await input.fill("Bless");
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
          await input.fill(en ? "Lunar Guard" : "Silver Shelter");
          const recorded = page.getByRole("listitem").getByRole("button");
          await expect(recorded).toContainText(
            en ? "Alternative name" : "Früherer Name",
          );
          await recorded.tap();
          await expect(recorded).toHaveAttribute("aria-pressed", "true");
          await input.press("Tab");
          await page.keyboard.press("Tab");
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
          await input.press("Tab");
          await page.keyboard.press("Tab");
          await expect(result).toBeFocused();
          await expect(result).not.toHaveCSS("outline-style", "none");
          await page.keyboard.press("Space");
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
