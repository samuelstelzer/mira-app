import { test, expect, type Page } from "@playwright/test";
import { checkPresentation } from "./presentation";
import { checkWarning, pauseClock } from "./recovery";
import { checkConnection } from "./connection";
import { presentation } from "./damage";
import {
  checkInterruptedSwitch,
  checkRelatedNames,
  checkBrokenSwitch,
} from "./catalogueVariant";
import { catalogueReturnTests } from "./catalogueReturn";
import { checkCatalogueReading } from "./catalogueReading";
import {
  checkCatalogueChoices,
  checkEvidence,
  checkLostChoice,
} from "./catalogueChoices";
import {
  checkDirectReturn,
  checkPublishedDetail,
  checkRelated,
  checkReadingLanguages,
  checkRecordedNames,
  checkSearch,
  checkVariants,
} from "./nameSearch";
test("retries the same variant and restores reading position", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=namenssuche--variantenwechsel&viewMode=story",
  );
  await checkRelated(page, false);
});
test.describe("touch reading", () => {
  test.use({ hasTouch: true });
  test("returns directly to the single former-name match", async ({ page }) => {
    await page.goto("/iframe.html?id=namenssuche--suchen&viewMode=story");
    await checkDirectReturn(page);
  });
  test("changes reading language independently", async ({ page }) => {
    await page.goto("/iframe.html?id=namenssuche--suchen&viewMode=story");
    await checkReadingLanguages(page);
  });
});
test("keeps the previous detail for a broken variant", async ({ page }) => {
  await page.goto("/iframe.html?id=namenssuche--verweisfehler&viewMode=story");
  await page.getByRole("searchbox").fill("Moon Ward");
  await page.getByRole("listitem").getByRole("button").last().click();
  await page.getByRole("navigation").getByRole("button").click();
  await expect(page.getByRole("alert")).toContainText(
    "Regelverweis ist ungültig",
  );
  await expect(page.getByRole("article")).toContainText("Ein silberner Kreis");
});
test("reads localized published evidence", async ({ page }) => {
  await page.goto("/iframe.html?id=namenssuche--suchen&viewMode=story");
  await checkPublishedDetail(page);
});
test("marks a disputed component with an English-only passage", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/iframe.html?id=namenssuche--suchen&viewMode=story");
  await page.getByRole("searchbox").fill("Dawn");
  const button = page.getByRole("listitem").getByRole("button");
  await expect(button).toContainText("Morgenrot");
  await button.press("Enter");
  const article = page.getByRole("article");
  for (const part of [
    "Morgenrot",
    "Strittig",
    "eingeschränkt",
    "Nicht erforderlich",
    "Original · EN",
    "daybreak",
    "Salt Atlas",
    "Sunrise",
    "S. 45",
  ])
    await expect(article).toContainText(part);
  await page.screenshot({
    path: test.info().outputPath("partial.png"),
    fullPage: true,
  });
});
test("retries a failed detail and returns without choosing a replacement after access loss", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/iframe.html?id=namenssuche--detailfehler&viewMode=story");
  await page.getByRole("searchbox").fill("Moon Ward");
  const older = page.getByRole("button", { name: /Mondschutz.*2014/ });
  await older.press("Enter");
  await expect(page.getByRole("alert")).toContainText("nicht geladen");
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(page.getByRole("article")).toContainText("2014");
  const back = page.getByRole("button", { name: "Zurück zu den Treffern" });
  await back.click();
  await expect(older).toBeFocused();
  await page.getByRole("button", { name: /Mondschutz.*2024/ }).click();
  await expect(page.getByRole("alert")).toContainText("nicht verfügbar");
  await expect(page.getByRole("article")).toHaveCount(0);
  await back.click();
  await expect(page.getByRole("alert")).toContainText("nicht mehr verfügbar");
  await expect(
    page.getByRole("listitem").getByRole("button", { pressed: false }),
  ).toContainText("2014");
  await page.screenshot({
    path: test.info().outputPath("lost.png"),
    fullPage: true,
  });
});
test("groups matching spell variants and separates unrelated names", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/iframe.html?id=namenssuche--suchen&viewMode=story");
  await checkVariants(page);
  for (const [query, filename, count] of [
    ["Mist", "mixed.png", 3],
    ["Echo", "sources.png", 2],
    ["Moon Ward", "editions.png", 2],
  ] as const) {
    await page.getByRole("searchbox").fill(query);
    await expect(
      page.getByRole("listitem").getByRole("button", { pressed: false }),
    ).toHaveCount(count);
    await expect(page.getByRole("status")).toHaveText(count + " Treffer");
    await expect(page.getByRole("listitem").last()).toContainText(query);
    if (query === "Echo")
      await expect(page.getByText("Echo", { exact: true })).toHaveCount(2);
    await page.screenshot({
      path: test.info().outputPath(filename),
      fullPage: true,
    });
  }
});
test("searches in both languages and keeps focus on clearing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/iframe.html?id=namenssuche--suchen&viewMode=story");
  await checkSearch(page);
  await page.getByRole("searchbox").fill("Bless");
  await expect(page.getByRole("status")).toHaveText("3 Treffer");
  await page.screenshot({ path: test.info().outputPath("matches.png") });
});
test("explains alternative and former spell names", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/iframe.html?id=namenssuche--suchen&viewMode=story");
  await checkRecordedNames(page);
  await page.getByRole("searchbox").fill("Lunar Guard");
  await expect(page.getByRole("listitem")).toContainText("Alternativname");
  await page.screenshot({ path: test.info().outputPath("alternative.png") });
});
for (const state of ["laden", "wiederholen"]) {
  test("name search " + state, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(
      "/iframe.html?id=namenssuche--" + state + "&viewMode=story",
    );
    const input = page.getByRole("searchbox");
    await input.fill("Bless");
    if (state === "laden")
      await expect(page.getByRole("status")).toHaveText("Suche läuft …");
    else await expect(page.getByRole("alert")).toBeVisible();
    await expect(input).toBeFocused();
    await page.screenshot({ path: test.info().outputPath(state + ".png") });
    if (state === "wiederholen") {
      await page
        .getByRole("button", { name: "Erneut versuchen" })
        .press("Enter");
      await expect(page.getByRole("status")).toHaveText("3 Treffer");
    }
  });
}
for (const [id, message] of [
  ["laden", "Einträge werden geladen …"],
  ["leer", "Noch keine Kategorien verfügbar."],
] as const) {
  test("catalogue " + id, async ({ page }) => {
    await page.goto("/iframe.html?id=katalog--" + id + "&viewMode=story");
    await expect(page.getByRole("status")).toHaveText(message, {
      timeout: 15000,
    });
    await page.screenshot({ path: test.info().outputPath(id + ".png") });
  });
}
test.describe("catalogue choices", () => {
  catalogueReturnTests("story");
  test("catalogue return after losing the original choice", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 600 });
    await page.goto(
      "/iframe.html?id=katalog--auswahl-entfallen&viewMode=story",
    );
    const spells = page.getByRole("button", { name: "Zauber 9" });
    await spells.tap();
    await page.getByRole("button", { name: /Segnen.*2014/ }).tap();
    await page.getByRole("navigation").getByRole("button").tap();
    await expect(page.getByRole("article")).toContainText("Meersalz");

    await checkLostChoice(page, true);
    await page.getByRole("button", { name: "Alle Kategorien" }).tap();
    await expect(spells).toBeFocused();
  });
  for (const [story, check] of [
    ["variantenwechsel", (page: Page) => checkInterruptedSwitch(page, false)],
    ["variantenfehler", checkBrokenSwitch],
    ["kategorien", checkRelatedNames],
  ] as const) {
    test("catalogue variant " + story, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 540 });
      await page.goto("/iframe.html?id=katalog--" + story + "&viewMode=story");
      await page.getByRole("button", { name: "Zauber 9" }).tap();
      await check(page);
    });
  }
  for (const [story, expected] of [
    ["entzogen", "nicht verfügbar"],
    ["verweisfehler", "Regelverweis ist ungültig"],
    ["lesefehler", "nicht geladen"],
  ] as const) {
    test("catalogue detail " + story, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto("/iframe.html?id=katalog--" + story + "&viewMode=story");
      await page.getByRole("button", { name: "Zauber 9" }).tap();
      await page.getByRole("button", { name: /Segnen.*2014/ }).press("Enter");
      await expect(page.getByRole("alert")).toContainText(expected);
      await expect(page.getByRole("article")).toHaveCount(0);
      await page.screenshot({ path: test.info().outputPath(story + ".png") });
      if (story === "entzogen") await checkLostChoice(page);
      if (story === "lesefehler") {
        await page.getByRole("button", { name: "Erneut versuchen" }).tap();
        await expect(page.getByRole("article")).toContainText("Muschelschale");
      }
    });
  }
  for (const width of [320, 1280]) {
    for (const theme of ["dark", "light"] as const) {
      test("reads catalogue gaps " + width + " " + theme, async ({ page }) => {
        await page.goto("/iframe.html?id=katalog--kategorien&viewMode=story");
        await page.getByRole("button", { name: "Zauber 9" }).tap();
        await checkCatalogueReading(page, width, theme);
      });
    }
  }
  test("reads the credited catalogue evidence in both themes and languages", async ({
    page,
  }) => {
    await page.goto("/iframe.html?id=katalog--kategorien&viewMode=story");
    await page.getByRole("button", { name: "Zauber 9" }).tap();
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const theme of ["dark", "light"]) {
        for (const language of ["de", "en"]) {
          const en = language === "en";
          const choice = page.getByRole("button", {
            name: en ? /Bless.*2014/ : /Segnen.*2014/,
          });
          await choice.press("Enter");
          await checkEvidence(page, width, theme, language);
          await expect(choice).toBeFocused();
          await page
            .getByRole("button", { name: en ? "Deutsch" : "English" })
            .tap();
        }
        await page.getByRole("switch").tap();
      }
    }
  });
  test.use({ hasTouch: true });
  test("keeps every variant addressable by keyboard and touch", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/iframe.html?id=katalog--kategorien&viewMode=story");
    await page.getByRole("button", { name: "Zauber 9" }).tap();
    await checkCatalogueChoices(page);
    await page.screenshot({
      path: test.info().outputPath("choices.png"),
      fullPage: true,
    });
  });
});
test("returns to the same category after retry or an empty list", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/iframe.html?id=katalog--wiederholen&viewMode=story");
  const spells = page.getByRole("button", { name: "Zauber 9" });
  await spells.press("Enter");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("retry.png") });
  await page.getByRole("button", { name: "Erneut versuchen" }).press("Enter");
  await page.getByRole("button", { name: /Segnen.*2014/ }).press("Space");
  await page
    .getByRole("button", { name: "Zurück zur Kategorie" })
    .press("Enter");
  await page.getByRole("button", { name: "English" }).click();
  await expect(
    page.getByRole("button", { name: /Bless.*2014/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "All categories" }).click();
  await expect(page.getByRole("button", { name: "Spells 9" })).toBeFocused();
  await page.getByRole("button", { name: "Classes 0" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "No entries available in this category.",
  );
  await page.screenshot({ path: test.info().outputPath("empty-category.png") });
  await page.getByRole("button", { name: "All categories" }).click();
  await expect(page.getByRole("button", { name: "Classes 0" })).toBeFocused();
});
test("reviews unsent damage in both themes and languages", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht-abruf--schaden&viewMode=story");
  await presentation(page);
});
test("selects the rule set while leaving an empty name", async ({ page }) => {
  await page.goto("/iframe.html?id=konto-einstieg--leer&viewMode=story");
  await page.getByRole("button", { name: "Figur erfassen" }).click();
  await page.getByRole("checkbox", { name: /Standard 2024/ }).check();
  await expect(page.getByRole("alert")).toContainText("Namen");
  await expect(
    page.getByRole("button", { name: "Figur speichern" }),
  ).toBeDisabled();
  await page.getByLabel("Name der Figur").fill("Nera");
  await expect(
    page.getByRole("button", { name: "Figur speichern" }),
  ).toBeEnabled();
});
for (const [id, de, en] of [
  ["nebenan", "anderer Auftrag", "Another request"],
  ["aktualisierung", "Kontoprüfung", "Keep editing"],
  ["konflikt", "bereits eine Figur", "already saved"],
  ["unbestaetigt", "unbestätigt", "unconfirmed"],
  ["abgelehnt", "nicht verfügbar", "unavailable"],
] as const) {
  test("shows first save state " + id, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(
      "/iframe.html?id=konto-einstieg--" + id + "&viewMode=story",
    );
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 820 });
      for (const light of [false, true]) {
        const theme = page.getByRole("switch");
        if ((await theme.isChecked()) === light) await theme.tap();
        for (const english of [false, true]) {
          const change = page.getByRole("button", {
            name: english ? "English" : "Deutsch",
          });
          if (await change.isVisible()) await change.tap();
          await expect(page.getByText(english ? en : de)).toBeVisible();
          if (id === "unbestaetigt") {
            const retry = page.getByRole("button", {
              name: english ? "Check save again" : "Speicherung erneut prüfen",
            });
            await expect(retry).toBeEnabled();
            await retry.focus();
            await retry.press("Shift+Tab");
            await page.keyboard.press("Tab");
            await expect(retry).toBeFocused();
            await expect(retry).not.toHaveCSS("outline-style", "none");
          }
          if (id === "konflikt") {
            await expect(
              page.getByText(english ? "Dexterity 9" : "Geschicklichkeit 9", {
                exact: true,
              }),
            ).toBeVisible();
          }
          const save = page.getByRole("button", {
            name: english ? "Save character" : "Figur speichern",
          });
          if (id === "abgelehnt") await expect(save).toBeEnabled();
          else await expect(save).toBeDisabled();
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width);
          await page.screenshot({
            path: info.outputPath(
              [id, width, light ? "light" : "dark", english ? "en" : "de"].join(
                "-",
              ) + ".png",
            ),
            fullPage: true,
          });
        }
      }
    }
  });
}
import { checkPartialSheet } from "./partial-sheet";
test("shows only known results on a partial sheet", async ({ page }, info) => {
  await page.goto(
    "/iframe.html?id=spielansicht-teilstand--nera&viewMode=story",
  );
  await checkPartialSheet(page, info);
});
import { checkCharacterEntry } from "./character-entry";
test("enters and discards a character", async ({ page }, info) => {
  await page.goto("/iframe.html?id=konto-einstieg--leer&viewMode=story");
  await checkCharacterEntry(page, info);
});
test("keeps exhausted and unknown slots on the sheet and spell list", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/iframe.html?id=spielansicht--zauberplaetze&viewMode=story");
  const slots = page.getByRole("region", { name: /Zauberplätze|Spell slots/ });
  await expect(slots.locator("dd")).toHaveText([
    "0 von 4",
    "Unbekannt von 2",
    "1 von 1",
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await slots.screenshot({ path: info.outputPath("slots-de.png") });
  const entry = page.getByRole("button", { name: /Zauber/ });
  await entry.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Übersicht" })).toBeFocused();
  await expect(slots).toHaveCount(1);
  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("switch").tap();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(slots.locator("dd")).toHaveText([
    "0 of 4",
    "Unknown of 2",
    "1 of 1",
  ]);
  await page.screenshot({
    path: info.outputPath("slots-en.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Overview" }).tap();
  await expect(page.getByRole("button", { name: /Spells/ })).toBeFocused();
});
test("explains an unconfirmed activity", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(
    "/iframe.html?id=konto-verbindung--unterbrochen&viewMode=story",
  );
  await expect(page.getByRole("status")).toContainText(
    "Die bisherige Anmeldefrist gilt weiter",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({ path: info.outputPath("offline-de.png") });
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("switch").click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("status")).toContainText(
    "Your previous session deadline still applies",
  );
  await page.screenshot({ path: info.outputPath("offline-en.png") });
});
test("explains incomplete session cleanup in both languages", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(
    "/iframe.html?id=konto-anmeldung--bereinigung&viewMode=story",
  );
  await expect(page.getByRole("alert")).toContainText("Browserspeicher");
  await expect(
    page.getByRole("button", { name: "Erneut versuchen" }),
  ).toBeEnabled();
  await page.screenshot({ path: info.outputPath("cleanup-de.png") });
  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("switch").tap();
  await expect(page.getByRole("alert")).toContainText("browser storage");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({ path: info.outputPath("cleanup-en.png") });
});
test("warns before signing out and offers retry on a narrow touch screen", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/iframe.html?id=konto-anmeldung--angemeldet&viewMode=story");
  await page.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await expect(page.getByRole("button", { name: "Abbrechen" })).toBeFocused();
  await expect(page.getByRole("alert")).toContainText("bereits gespeichert");
  await page.screenshot({
    path: info.outputPath("warning.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Trotzdem abmelden" }).click();
  await expect(
    page.getByRole("button", { name: "Abmeldung erneut versuchen" }),
  ).toBeFocused();
  await page.getByRole("switch").click();
  await page.getByRole("button", { name: "English" }).click();
  await expect(
    page.getByRole("button", { name: "Retry sign-out" }),
  ).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: info.outputPath("locked.png") });
});

for (const [id, de, en] of [
  ["leer", "Noch keine Figur", "No characters yet"],
  ["mehrere", "Mehrere Figuren", "Multiple characters"],
  ["verweigert", "Figur nicht verfügbar", "Character unavailable"],
  ["abgelaufen", "Sitzung beendet", "Session ended"],
] as const) {
  test("account " + id, async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(
      "/iframe.html?id=konto-einstieg--" + id + "&viewMode=story",
    );
    await expect(page.getByRole("heading", { name: de })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    await page.screenshot({ path: info.outputPath(id + "-de.png") });
    await page.getByRole("button", { name: "English" }).click();
    await page.getByRole("switch").click();
    await expect(page.getByRole("heading", { name: en })).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: info.outputPath(id + "-en.png") });
  });
}

for (const [id, values, bloodied] of [
  ["trefferpunkte", ["29", "60", "9"], true],
  ["luecken", ["0", "Unbekannt", "Unbekannt"], false],
] as const) {
  test("health " + id, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(
      "/iframe.html?id=spielansicht-abruf--" + id + "&viewMode=story",
    );
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const theme of ["dark", "light"]) {
        for (const lang of ["de", "en"]) {
          const header = page.locator("main header");
          await expect(header.locator("b,strong")).toHaveText(
            values.map((v) =>
              v === "Unbekannt" && lang === "en" ? "Unknown" : v,
            ),
          );
          await expect(header.getByText("Bloodied")).toHaveCount(
            bloodied ? 1 : 0,
          );
          await expect(
            header.getByText(lang === "en" ? "Temporary HP" : "Temporäre TP"),
          ).toBeVisible();
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width);
          await page.screenshot({
            path: info.outputPath([id, width, theme, lang].join("-") + ".png"),
            fullPage: true,
          });
          await page
            .getByRole("button", {
              name: lang === "de" ? "English" : "Deutsch",
            })
            .press("Enter");
        }
        await page.getByRole("switch").tap();
      }
    }
  });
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
  ["technischer-fehler", "Der Server ist vorübergehend nicht verfügbar."],
  ["neuer-versuch", "Der Server ist vorübergehend nicht verfügbar."],
] as const) {
  test(id, async ({ page }) => {
    if (id === "neuer-versuch") await pauseClock(page);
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

test("refreshes from the connection details by keyboard", async ({ page }) => {
  const start = await pauseClock(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/iframe.html?id=spielansicht-abruf--verbindung&viewMode=story",
  );
  await expect(page.getByText("17", { exact: true })).toBeVisible();
  await checkConnection(page, start);
  await page
    .getByRole("button", { name: "Jetzt aktualisieren" })
    .press("Enter");
  await expect(page.getByRole("button", { name: "Verbunden" })).toBeFocused();
  await expect(page.locator("mark")).toHaveText(["21"]);
  await expect(page.locator("mark")).toHaveCSS("animation-name", "none");
  await page.clock.runFor(2000);
  await expect(page.locator("mark")).toHaveCount(0);
});

test("retains the last snapshot on failure and refreshes on retry", async ({
  page,
}) => {
  const start = await pauseClock(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    "/iframe.html?id=spielansicht-abruf--aktualisierung&viewMode=story",
  );
  const hp = page.getByText("42", { exact: true });
  await expect(hp).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const warning = page.getByRole("alert");
  await checkWarning(page, start);
  await expect(hp).toBeVisible();
  const retry = page.getByRole("button", { name: "Erneut versuchen" });
  await retry.press("Enter");
  await expect(warning).toHaveCount(0);
  await expect(page.getByText("43", { exact: true })).toBeVisible();
  await expect(page.locator("mark")).toHaveText(["43"]);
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
        await expect(page.getByRole("listitem")).toHaveCount(2);
        const prepared = page.getByRole("button", {
          name: en
            ? /Rank 1 Starlight Pathfinder · 2014 Prepared/
            : /Rang 1 Sternenlicht Pfadfinderin · 2014 Vorbereitet/,
        });
        await prepared.press("Space");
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
        await prepared.press("Space");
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
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Übersicht" }).click();
  await expect(entry).toBeFocused();
});

test("wraps long spell and class names at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    "/iframe.html?id=spielansicht--lange-zaubernamen&viewMode=story",
  );
  await page.getByRole("button", { name: /Zauber/ }).click();
  await expect(
    page.getByRole("button", { name: /Wintersturmlichtungspfadfinderin/ }),
  ).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({
    path: test.info().outputPath("long-spells.jpg"),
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

for (const [story, label] of [
  ["link", "Anzeigename"],
  ["konto-erstellt", "Anzeigename"],
  ["andere-sitzung", "Anzeigename"],
  ["abschluss-unklar", "Anzeigename"],
  ["link-ungueltig", "Link ungültig"],
  ["link-ausfall", "Prüfung nicht verfügbar"],
] as const) {
  test("preview " + story, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 320, height: 820 });
    await page.goto(
      "/iframe.html?id=konto-anmeldung--" + story + "&viewMode=story",
    );
    await expect(page.getByText(label, { exact: false })).toBeVisible();
    if (
      story === "konto-erstellt" ||
      story === "abschluss-unklar" ||
      story === "andere-sitzung"
    ) {
      await page.getByLabel("Anzeigename").fill("Ana");
      await page.locator("input[name=password]").fill("zephyric");
      await page
        .getByRole("button", { name: "Konto erstellen" })
        .press("Enter");
      await expect(page.getByRole("heading")).toHaveText(
        story === "abschluss-unklar"
          ? "Registrierung unklar"
          : "Konto erstellt",
      );
      if (story === "andere-sitzung")
        await expect(page.getByText(/Melde dich zuerst ab/)).toBeVisible();
      else
        await expect(
          page.getByRole("button", { name: "Zur Anmeldung" }),
        ).toBeFocused();
    }
    if (story === "link") {
      await page.getByLabel("Anzeigename").press("Enter");
      await expect(page.getByRole("alert")).toHaveCount(2);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    await page.screenshot({
      path: info.outputPath("mobile.png"),
      fullPage: true,
    });
    await page.getByRole("switch").click();
    await page.getByRole("button", { name: "English" }).click();
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(
      page.getByRole("button", {
        name:
          story === "andere-sitzung"
            ? "Sign out on this browser"
            : "Back to sign in",
      }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath("desktop.png"),
      fullPage: true,
    });
  });
}
for (const [story, expected] of [
  ["registrierung", "Spam"],
  ["anfrage-unklar", "unklar"],
  ["anfrage-ausfall", "nicht verfügbar"],
] as const) {
  test("registration " + story, async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(
      "/iframe.html?id=konto-anmeldung--" + story + "&viewMode=story",
    );
    await page.getByRole("button", { name: "Registrieren" }).click();
    const email = page.getByLabel("E-Mail-Adresse");
    await expect(email).toBeFocused();
    await email.fill("Sam.with.a.long.name+weekly-table@example.test");
    await email.press("Enter");
    await expect(page.getByText(expected, { exact: false })).toBeVisible();
    await page.screenshot({
      path: info.outputPath("mobile.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "English" }).click();
    await page.getByRole("switch").click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(
      page.getByRole("button", { name: "Request again" }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath("desktop.png"),
      fullPage: true,
    });
  });
}

import { checkCorrection } from "./check-correction";
test("shows the correction and its sources", async ({ page }, info) => {
  await page.goto(
    "/iframe.html?id=spielansicht-korrektur--scores&viewMode=story",
  );
  await checkCorrection(page, info, "scores");
});

test("shows the older background supplements", async ({ page }, info) => {
  await page.goto(
    "/iframe.html?id=spielansicht-korrektur--origin&viewMode=story",
  );
  await checkCorrection(page, info, "origin");
});

test("shows expertise alongside its independent save", async ({
  page,
}, info) => {
  await page.goto(
    "/iframe.html?id=spielansicht-korrektur--training&viewMode=story",
  );
  await checkCorrection(page, info, "training");
});

test("compares competing score drafts", async ({ page }, info) => {
  await page.goto(
    "/iframe.html?id=spielansicht-korrektur--conflict&viewMode=story",
  );
  await checkCorrection(page, info, "conflict", [
    "Entwurf behalten",
    "Keep draft",
  ]);
});

test("shows recorded levels and their gaps", async ({ page }, info) => {
  await page.goto(
    "/iframe.html?id=spielansicht-korrektur--levels&viewMode=story",
  );
  await checkCorrection(page, info, "levels");
});

test("previews a first rogue level", async ({ page }, info) => {
  await page.goto(
    "/iframe.html?id=spielansicht-korrektur--gain&viewMode=story",
  );
  await checkCorrection(page, info, "gain", [
    "Aufstieg bestätigen",
    "Confirm level",
  ]);
});

test("reviews fixed hit points, a pending reaction and a split increase", async ({
  page,
}, info) => {
  await page.goto(
    "/iframe.html?id=spielansicht-korrektur--advancement&viewMode=story",
  );
  await expect(page.locator(".path")).toContainText(
    /Reaktionswahl offen|Reaction choice open/,
  );
  await checkCorrection(page, info, "advancement");
});
test("confirms a game session with keyboard focus in both layouts", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto(
    "/iframe.html?id=spielansicht-abruf--spielabend&viewMode=story",
  );
  await expect(page.getByText("Spielabend 47")).toBeVisible();
  await page.screenshot({
    path: info.outputPath("proposal.png"),
    fullPage: true,
  });
  const button = page.getByRole("button", { name: "Spielabend starten" });
  await button.focus();
  await expect(button).not.toHaveCSS("outline-style", "none");
  await button.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Spielabend 47" }),
  ).toBeFocused();
  await expect(page.getByText("Aktiv · Gespeichert")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({
    path: info.outputPath("playing.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Pausieren" }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "Spielabend 47" }),
  ).toBeFocused();
  await expect(page.getByText("Pausiert · Gespeichert")).toBeVisible();
  await expect(page.getByText("1 Std. 00 Min.")).toBeVisible();
  await page.screenshot({
    path: info.outputPath("paused.png"),
    fullPage: true,
  });
  const finish = page.getByRole("button", { name: "Spielabend beenden" });
  await finish.press("Enter");
  await expect(page.getByLabel("Ende ändern", { exact: true })).toBeFocused();
  await expect(page.getByText("Noch nicht gespeichert")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({
    path: info.outputPath("finish-story.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Abbrechen" }).press("Enter");
  await expect(finish).toBeFocused();
  await page.getByRole("switch").tap();
  await page.getByRole("button", { name: "English" }).tap();
  await page.setViewportSize({ width: 1280, height: 840 });
  await expect(page.getByText("Paused · Saved")).toBeVisible();
  await page.screenshot({
    path: info.outputPath("paused-en.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Resume" }).tap();
  await expect(page.getByText("Active · Saved")).toBeVisible();
  await page.screenshot({
    path: info.outputPath("playing-en.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "End session" }).click();
  const field = page.getByLabel("Change end");
  const suggested = await field.inputValue();
  await field.fill(
    new Date(Date.parse(suggested + "Z") - 600000).toISOString().slice(0, 16),
  );
  await expect(page.getByText("1 h 05 min")).toBeVisible();
  await page.getByRole("button", { name: "Confirm end" }).click();
  await expect(page.getByText("Ended · Saved")).toBeVisible();
  await expect(page.getByText("1 h 05 min")).toBeVisible();
  await page.getByText("View session").click();
  await page.screenshot({
    path: info.outputPath("finished-story.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Start session" }).click();
  await expect(page.getByText("Active · Saved")).toBeVisible();
  await expect(page.getByText("Session 48")).toBeVisible();
});

test("shows the resume and pact spend together on both views", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto(
    "/iframe.html?id=spielansicht--mit-platz-fortsetzen&viewMode=story",
  );
  const slots = page.getByRole("region", { name: /Zauberplätze|Spell slots/ });
  await expect(slots).toContainText("Spielabend 12 fortsetzen");
  const confirm = slots.getByRole("button", {
    name: "Fortsetzen und 1 Platz ausgeben",
  });
  await confirm.focus();
  await expect(confirm).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await slots.screenshot({ path: info.outputPath("resume-story-de.png") });
  await page.getByRole("button", { name: /Zauber/ }).press("Enter");
  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("switch").tap();
  await page.setViewportSize({ width: 1280, height: 840 });
  await expect(slots).toContainText("Resume session 12");
  await expect(
    slots.getByRole("button", { name: "Resume and spend 1 slot" }),
  ).toBeVisible();
  await slots.screenshot({ path: info.outputPath("resume-story-en.png") });
});
test("shows the selected pact rank on both views", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto(
    "/iframe.html?id=spielansicht--platz-ausgeben&viewMode=story",
  );
  const slots = page.getByRole("region", { name: /Zauberplätze|Spell slots/ });
  await expect(slots.getByText("Danach übrig: 0")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await slots.screenshot({ path: info.outputPath("spend-de.png") });
  await page.getByRole("button", { name: /Zauber/ }).press("Enter");
  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("switch").tap();
  await page.setViewportSize({ width: 1280, height: 840 });
  await expect(slots.getByText("Remaining afterwards: 0")).toBeVisible();
  await slots.screenshot({ path: info.outputPath("spend-en.png") });
});

test("shows an unknown die count beside an independent preview", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto(
    "/iframe.html?id=spielansicht--trefferwuerfel&viewMode=story",
  );
  const region = page.getByRole("region", { name: /Trefferwürfel|Hit dice/ });
  await expect(region).toContainText("Unbekannt von 3");
  await expect(region).toContainText("Danach übrig: 1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await region.screenshot({ path: info.outputPath("dice-de.png") });
  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("switch").tap();
  await page.setViewportSize({ width: 1280, height: 840 });
  await expect(region).toContainText("Unknown of 3");
  await expect(region.getByLabel("Dice spent")).toHaveValue("1");
  await region.screenshot({ path: info.outputPath("dice-en.png") });
});

test("shows a linked fixed cost next to an unknown balance", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/iframe.html?id=spielansicht--zaehler&viewMode=story");
  const region = page.getByRole("region", {
    name: /Punkte und Anwendungen|Points and uses/,
  });
  await expect(region).toContainText("Unbekannt von 4");
  await expect(region).toContainText("Danach übrig: 1");
  await region.getByRole("button", { name: /Weitsprung/ }).press("Enter");
  await expect(
    region.getByRole("heading", { name: /Fähigkeit/ }),
  ).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await region.screenshot({ path: info.outputPath("counter-de.png") });
  await region.getByRole("button", { name: "Zurück zu Fokus" }).tap();
  await expect(region.getByRole("heading", { name: "Fokus" })).toBeFocused();
  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("switch").tap();
  await page.setViewportSize({ width: 1280, height: 840 });
  await expect(region).toContainText("Unknown of 4");
  await expect(region).toContainText("Remaining afterwards: 1");
  await region.screenshot({ path: info.outputPath("counter-en.png") });
});

test("presents a single confirmed cost choice for a long feat name", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/iframe.html?id=spielansicht--kostenwahl&viewMode=story");
  const region = page.getByRole("region", {
    name: /Talent · Sternenschritt|Feat · Star Step/,
  });
  await expect(region).toContainText("Wintersturmlichtung");
  await expect(region).toContainText("Der Platz bleibt erhalten");
  const confirm = region.getByRole("button", {
    name: "1 Gratisanwendung bestätigen",
  });
  await confirm.focus();
  await page.keyboard.press("Tab");
  await expect(region.getByRole("button", { name: "Verwerfen" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(confirm).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await region.screenshot({ path: info.outputPath("choice-story-de.png") });
  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("switch").tap();
  await page.setViewportSize({ width: 1280, height: 840 });
  await expect(region).toContainText("Shared slot · Rank 1");
  await expect(region).toContainText("Unchanged by this choice");
  await region.screenshot({ path: info.outputPath("choice-story-en.png") });
});
