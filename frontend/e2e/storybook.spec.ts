import { test, expect } from "@playwright/test";
import { checkPreview } from "./spellPreview";
import { checkSources } from "./spellGrants";
import { checkPresentation } from "./presentation";
import { checkMaterialOrigins } from "./materialOrigins";
for (const width of [320, 1280]) {
  for (const language of ["de", "en"]) {
    for (const theme of ["dark", "light"]) {
      for (const [journey, check] of [
        ["source", checkSources],
        ["preview", checkPreview],
      ] as const) {
        test([journey, language, theme, width].join("-"), async ({ page }) => {
          await page.setViewportSize({ width, height: 620 });
          await page.goto(
            "/iframe.html?id=spielansicht--quellenwechsel&viewMode=story",
          );
          await page.getByRole("button", { name: /Zauber/ }).click();
          if (language === "en")
            await page.getByRole("button", { name: "English" }).click();
          if (theme === "light") await page.getByRole("switch").click();
          await check(page, width, language === "en", false);
        });
      }
    }
  }
}
test("Mira Story", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
  await expect(page.getByText("Mira Thalwind", { exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});

for (const [id, text] of [
  ["laden", "Spielstand wird geladen …"],
  ["fehlende-figur", "Figur nicht gefunden."],
  ["ungueltiger-bogen", "Der Charakterbogen enthält ungültige Daten."],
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
      await expect(page.getByText("42", { exact: true })).toBeVisible();
    }
  });
}

test("retains the last snapshot on failure and refreshes on retry", async ({
  page,
}) => {
  const start = Date.UTC(2026, 11, 20);
  await page.clock.setFixedTime(start);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    "/iframe.html?id=spielansicht-abruf--aktualisierung&viewMode=story",
  );
  const hp = page.getByText("42", { exact: true });
  await expect(hp).toBeVisible();
  await page.clock.setFixedTime(start + 60_000);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const warning = page.getByRole("alert");
  await expect(warning).toContainText("Aktualisierung fehlgeschlagen");
  await expect(hp).toBeVisible();
  const retry = page.getByRole("button", { name: "Erneut versuchen" });
  await retry.focus();
  await page.screenshot({
    path: test.info().outputPath("aktualisierung.jpg"),
    fullPage: true,
  });
  await retry.press("Enter");
  await expect(warning).toHaveCount(0);
  await expect(page.getByText("43", { exact: true })).toBeVisible();
});

test("keeps Nera's list readable and selectable in both languages and themes", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=spielansicht--nera&viewMode=story");
  await page.setViewportSize({ width: 320, height: 800 });
  const entry = page.getByRole("button", { name: /Zauber/ });
  await expect(entry).toBeVisible({ timeout: 15000 });
  await page
    .getByRole("img")
    .evaluateAll(async (images) =>
      Promise.all(images.map((image) => (image as HTMLImageElement).decode())),
    );
  await page.screenshot({
    path: test.info().outputPath("nera.jpg"),
    fullPage: true,
  });
  await entry.press("Enter");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const theme of ["dark", "light"]) {
      for (const language of ["de", "en"]) {
        const en = language === "en";
        const heading = page.getByRole("heading", {
          name: en ? "Spells" : "Zauber",
        });
        await expect(heading).toBeVisible();
        await expect(page.getByRole("switch")).toHaveAttribute(
          "aria-checked",
          String(theme === "dark"),
        );
        await expect(page.getByRole("listitem")).toHaveCount(6);
        const prepared = page.getByRole("button", {
          name: en
            ? /Rank 1 Starlight Pathfinder · 2014 Prepared/
            : /Rang 1 Sternenlicht Pfadfinderin · 2014 Vorbereitet/,
        });
        await prepared.press("Space");
        const detail = page.getByRole("article", {
          name: en ? "Starlight" : "Sternenlicht",
        });
        await expect(detail).toContainText(
          en ? "Rank 1 · Evocation" : "Rang 1 · Hervorrufung",
        );
        await expect(detail).toContainText(
          en ? "Celestial Lights · p. 23" : "Himmelslichter · S. 17",
        );
        await expect(
          detail
            .getByRole("region", { name: en ? "Components" : "Komponenten" })
            .locator("dd"),
        ).toHaveText(
          en
            ? ["Required", "Not required", "Star sand", "Unknown", "Consumed"]
            : [
                "Erforderlich",
                "Nicht erforderlich",
                "Sternensand",
                "Unbekannt",
                "Wird verbraucht",
              ],
        );
        await expect(detail.locator("blockquote")).toContainText(
          en ? "Speak the name of a star." : "Sprich den Namen eines Sterns.",
        );
        await expect(
          detail
            .getByRole("table", {
              name: en
                ? "Damage dice before modifiers"
                : "Schadenswürfel vor Modifikatoren",
            })
            .getByRole("cell")
            .last(),
        ).toHaveText(en ? "4d6" : "4W6");
        await expect(detail).toContainText(
          en
            ? "The reflection is never a second target."
            : "Die Spiegelung ist kein zweites Ziel.",
        );
        await expect(detail).toContainText(
          en ? "spellcasting ability modifier" : "Zauberattributsmodifikator",
        );
        await checkMaterialOrigins(detail, en);
        const back = detail.getByRole("button", {
          name: en ? "Back to spells" : "Zurück zu den Zaubern",
        });
        await expect(back).toBeFocused();
        await expect(back).not.toHaveCSS("outline-style", "none");
        await expect(heading).toBeVisible({ visible: width === 1280 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: test
            .info()
            .outputPath(`detail-${width}-${theme}-${language}.jpg`),
          fullPage: true,
        });
        await back.press("Enter");
        await expect(prepared).toBeFocused();
        await expect(prepared).toHaveAttribute("aria-pressed", "true");
        await expect(prepared).not.toHaveCSS("outline-style", "none");
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: test
            .info()
            .outputPath(`spells-${width}-${theme}-${language}.jpg`),
          fullPage: true,
        });
        const minimal = page.getByRole("button", {
          name: en ? /Mist Call/ : /Nebelruf/,
        });
        await minimal.click();
        const article = page.getByRole("article");
        await expect(article.locator("dl,blockquote")).toHaveCount(0);
        await expect(article).toContainText(
          en ? "Rank unknown" : "Rang unbekannt",
        );
        await expect(article).toContainText(
          en ? "By the Lake · p. 48" : "Am See · S. 34",
        );
        await page.screenshot({
          path: test
            .info()
            .outputPath(`minimal-${width}-${theme}-${language}.jpg`),
          fullPage: true,
        });
        await article.getByRole("button").click();
        await expect(minimal).toBeFocused();
        await page
          .getByRole("button", { name: en ? "Deutsch" : "English" })
          .click();
      }
      await page.getByRole("switch").click();
    }
  }
  await page.getByRole("searchbox").fill("pfad");
  await page.getByRole("checkbox").check();
  await expect(page.getByRole("status")).toHaveText("Keine passenden Zauber.");
  await page.getByRole("button", { name: "Zurücksetzen" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(6);
  await page.getByRole("button", { name: "Übersicht" }).click();
  await expect(entry).toBeFocused();
});

test("keeps gaps readable next to confirmed values at 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/iframe.html?id=spielansicht--nera&viewMode=story");
  await page.getByRole("button", { name: /Zauber/ }).click();
  for (const [name, value] of [
    [/Sternenpfad/, "5 GM"],
    [/Funkenflug/, "Strittig"],
    [/Mondspur/, "Nicht erforderlich"],
    [/Nachtwache/, "Aus Nutzungsgründen eingeschränkt"],
  ] as const) {
    await page.getByRole("button", { name }).click();
    const detail = page.getByRole("article");
    await expect(
      detail.getByRole("region", { name: "Komponenten" }).locator("dd").nth(3),
    ).toHaveText(value);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    if (name.test("Sternenpfad")) {
      await expect(detail).not.toContainText("Redaktioneller Schluss");
      await expect(detail).not.toContainText("Night Notes");
      await expect(detail).toContainText("Trefferpunkte zurückgewinnen");
      await expect(detail).toContainText("Berührung");
      await expect(detail.getByRole("table")).toHaveCount(0);
    }
    if (name.test("Nachtwache"))
      await page.screenshot({
        path: test.info().outputPath("restricted.jpg"),
        fullPage: true,
      });
    await detail.getByRole("button").click();
  }
});
test("keeps a German citation without German wording", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    "/iframe.html?id=spielansicht--deutsche-fundstelle&viewMode=story",
  );
  const original = page.getByRole("region", {
    name: "Veröffentlichter Wortlaut",
  });
  await expect(original).toContainText("EN · Revision 1");
  await expect(original).toContainText("Fundstelle · DE");
  await expect(original).toContainText("DE · Revision 2");
  await expect(original).toContainText("Himmelslichter · S. 17");
  await expect(original.getByRole("link")).toHaveAttribute(
    "href",
    "https://example.test/17",
  );
  await expect(original).not.toContainText("Veröffentlichte Übersetzung");
  await original.screenshot({
    path: test.info().outputPath("citation-de.jpg"),
  });
});
test("labels the English source on a German sheet without a German location", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    "/iframe.html?id=spielansicht--englische-fundstelle&viewMode=story",
  );
  const detail = page.getByRole("article", { name: "Nebelruf" });
  await expect(detail).toContainText("EN · Trails at Night (2017)");
  await expect(detail).toContainText("By the Lake · S. 48");
  await expect(detail).not.toContainText("Wege durch die Nacht");
  await page.screenshot({
    path: test.info().outputPath("citation.jpg"),
    fullPage: true,
  });
});
test("wraps long spell and class names at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    "/iframe.html?id=spielansicht--lange-zaubernamen&viewMode=story",
  );
  await page.getByRole("button", { name: /Zauber/ }).click();
  await expect(
    page.getByRole("button", { name: /Wintersturmlichtungspfadfinderin/ }),
  ).toHaveCount(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({
    path: test.info().outputPath("long-spells.jpg"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: /Wintersturmlichtungspfadfinderin/ })
    .first()
    .click();
  await expect(page.getByRole("article")).toContainText(
    "Wintersturmlichtungspfadfinderin",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({
    path: test.info().outputPath("long-detail.jpg"),
    fullPage: true,
  });
});
test("renders the overview without image references", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht--ohne-bilder&viewMode=story");
  await expect(page.getByText("Mira Thalwind", { exact: true })).toBeVisible();
  await expect(page.getByRole("img")).toHaveCount(0);
  await expect(page.getByText("35 Fuß")).toBeVisible();
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("ohne-bilder.jpg") });
});

test("matches the Mondwacht layout across viewport sizes", async ({ page }) => {
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const landscape = page.waitForResponse((response) =>
      response.url().endsWith("/tal.png"),
    );
    await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
    await expect(page.getByText("35 Fuß")).toBeVisible();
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

test("switches themes without changing character values", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  const mode = page.getByRole("switch", { name: "Dunkelmodus" });
  await expect(mode).toHaveAttribute("aria-checked", "true");
  const health = page.getByText("42", { exact: true });
  await expect(health).toHaveCSS("color", "rgb(101, 210, 190)");
  await mode.press("Space");
  await expect(mode).toBeFocused();
  await expect(mode).toHaveAttribute("aria-checked", "false");
  await expect(health).toHaveCSS("color", "rgb(40, 102, 77)");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(231, 216, 184)",
  );
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  await mode.click();
  await expect(mode).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(14, 26, 41)",
  );
  await page.goto("/iframe.html?id=spielansicht--light&viewMode=story");
  await expect(mode).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  await page.getByRole("img").evaluateAll(async (images) => {
    await Promise.all(
      images.map((image) => (image as HTMLImageElement).decode()),
    );
  });
  await page.screenshot({
    path: test.info().outputPath("light.jpg"),
    fullPage: true,
  });
});

test("shows both theme palettes on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/iframe.html?id=design-theme--overview&viewMode=story");
  await expect(page.getByRole("heading", { name: "Mondwacht" })).toBeVisible();
  const accent = page.getByText("--color-accent", { exact: true });
  const sample = () =>
    accent.evaluate((el) => getComputedStyle(el, "::before").backgroundColor);
  await expect(accent).toBeVisible();
  expect(await sample()).toBe("rgb(101, 210, 190)");
  await page.screenshot({
    path: test.info().outputPath("theme-dark.jpg"),
    fullPage: true,
  });
  await page.getByRole("switch").click();
  expect(await sample()).toBe("rgb(40, 102, 77)");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("heading", { name: "Spacing" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({
    path: test.info().outputPath("theme-light.jpg"),
    fullPage: true,
    animations: "disabled",
  });
});

for (const motion of ["no-preference", "reduce"] as const) {
  test(`keeps the theme icon in place with motion preference ${motion}`, async ({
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

test("displays the overview across languages, themes and widths", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
  await checkPresentation(page);
});
test("shows zero movement and negative initiative", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht--slow&viewMode=story");
  await expect(page.getByText("0 Fuß")).toBeVisible();
  await expect(page.locator("dd").filter({ hasText: "−1" }).first()).toHaveText(
    "−1",
  );
});

test("keeps a long retry label visible on a narrow screen", async ({
  page,
}) => {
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
