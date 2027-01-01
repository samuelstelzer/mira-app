import { checkConsumed, checkSymbols } from "./spellComponents";
import { test, expect, type Page } from "@playwright/test";
import { checkPreview } from "./spellPreview";
import { checkSources } from "./spellGrants";
import { checkPresentation } from "./presentation";
import { checkMaterialOrigins } from "./materialOrigins";

const scenario = process.env.MIRA_TEST_CASE;
if (!scenario) throw new Error("Run mise run test:e2e with an isolated seed");

const reference = {
  hp: 42,
  armor: 16,
  initiative: "+3",
  feet: 35,
  strength: "12",
  strengthMod: "+1",
  dexterity: "16",
  dexterityMod: "+3",
};
const changes: Record<string, Partial<typeof reference>> = {
  T02: {},
  T14: {},
  E1: { feet: 30 },
  E2: { hp: 43 },
  E3: { dexterity: "18", dexterityMod: "+4", initiative: "+4", armor: 17 },
  STR9: { strength: "9", strengthMod: "−1" },
  T03: {
    strength: "9",
    strengthMod: "−1",
    dexterity: "6",
    dexterityMod: "−2",
    initiative: "−2",
    armor: 18,
    feet: 25,
  },
  T04: { hp: 47 },
};
async function checkOverview(page: Page, id: string) {
  if (id === "missing") {
    await expect(page.getByRole("alert")).toHaveText("Figur nicht gefunden.");
    await expect(page.getByText("Mira Thalwind")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Erneut versuchen" }),
    ).toBeVisible();
    return;
  }
  if (!Object.hasOwn(changes, id)) throw new Error("Unknown seed");
  const expected = { ...reference, ...changes[id] };
  await expect(
    page.getByRole("heading", { name: "Mira Thalwind" }),
  ).toBeVisible();
  await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
  await expect(page.locator("header strong")).toHaveText(String(expected.hp));
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect(page.getByRole("main")).not.toContainText("/ " + expected.hp);
  await expect(
    page.locator("dd").filter({ hasNot: page.locator("strong") }),
  ).toHaveText([
    String(expected.armor),
    expected.initiative,
    expected.feet + " Fuß",
  ]);
  await expect(page.locator("dd strong")).toHaveText([
    expected.strengthMod,
    expected.dexterityMod,
    "+2",
    "+0",
    "+2",
    "−1",
  ]);
  await expect(page.locator("dd span[aria-hidden]")).toHaveText([
    expected.strength,
    expected.dexterity,
    "14",
    "10",
    "15",
    "8",
  ]);
}

async function checkImages(page: Page, prefix: string) {
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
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
      path: test.info().outputPath(prefix + width + ".jpg"),
      fullPage: true,
    });
  }
}

if (scenario === "invalidSpell") {
  test("rejects missing 2014 rather than substituting the installed 2024 spell", async ({
    page,
  }) => {
    const response = page.waitForResponse("**/api/character");
    await page.goto(
      "/#/spells/trail:spell:star-path:2014/trail:class:pathfinder:2024/guidingLight",
    );
    const invalid = await response;
    expect(invalid.status()).toBe(500);
    expect(await invalid.json()).toEqual({ code: "character_invalid" });
    await expect(page.getByRole("alert")).toHaveText(
      "Der Charakterbogen enthält ungültige Daten.",
    );
    await expect(page.getByText("Sternenpfad")).toHaveCount(0);
    await expect(page.getByRole("article")).toHaveCount(0);
  });
} else if (scenario === "Nera") {
  for (const width of [320, 1280]) {
    test(
      "follows only the selected grant with one snapshot at " + width + "px",
      async ({ page }) => {
        const requests: string[] = [];
        page.on("request", (r) => {
          if (new URL(r.url()).pathname.startsWith("/api/"))
            requests.push(r.method());
        });
        await page.setViewportSize({ width, height: 620 });
        await page.goto("/#/spells");
        if (width === 1280)
          await page.getByRole("button", { name: "English" }).click();
        await checkSources(page, width, width === 1280, true);
        expect(requests).toEqual(["GET"]);
      },
    );
    test(
      "keeps rank and cost with the grant at " + width + "px",
      async ({ page }) => {
        const requests: string[] = [];
        page.on("request", (r) => {
          if (new URL(r.url()).pathname.startsWith("/api/"))
            requests.push(r.method());
        });
        await page.setViewportSize({ width, height: 720 });
        await page.goto("/#/spells");
        if (width === 1280)
          await page.getByRole("button", { name: "English" }).click();
        await checkPreview(page, width, width === 1280, true);
        expect(requests).toEqual(["GET"]);
      },
    );
    test(`reads the attack, healing and missing description at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await page.getByRole("button", { name: /Zauber/ }).click();
      const detail = page.getByRole("article");
      for (const en of [false, true]) {
        if (en) await page.getByRole("button", { name: "English" }).click();
        await page
          .getByRole("button", { name: en ? /Starlight/ : /Sternenlicht/ })
          .click();
        const casting = detail.getByRole("region", {
          name: en ? "Casting" : "Einsatz",
        });
        await expect(casting.locator("dd")).toHaveText(
          en
            ? [
                "1 action",
                "60 ft",
                "One target",
                "1 round",
                "No",
                "Unknown",
                "Outdoors only",
              ]
            : [
                "1 Aktion",
                "18 m",
                "Ein Ziel",
                "1 Runde",
                "Nein",
                "Unbekannt",
                "Nur unter freiem Himmel",
              ],
        );
        await expect(detail).toContainText(
          en
            ? "The reflection is never a second target."
            : "Die Spiegelung ist kein zweites Ziel.",
        );
        await expect(detail).toContainText(
          en ? "Light and cold" : "Licht und Kälte",
        );
        await expect(detail).toContainText(
          en
            ? "2d6 + 1d6 × (spell rank used − 1) + spellcasting ability modifier"
            : "2W6 + 1W6 × (eingesetzter Zauberrang − 1) + Zauberattributsmodifikator",
        );
        await expect(detail.getByRole("table").getByRole("cell")).toHaveText(
          en ? ["2d6", "3d6", "4d6"] : ["2W6", "3W6", "4W6"],
        );
        await checkMaterialOrigins(detail, en);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: test.info().outputPath(`attack-${en ? "en" : "de"}.jpg`),
          fullPage: true,
        });
        await detail
          .getByRole("button", {
            name: en ? "Back to spells" : "Zurück zu den Zaubern",
          })
          .click();
        await page
          .getByRole("button", { name: en ? /Star Path/ : /Sternenpfad/ })
          .click();
        await expect(detail).toContainText(
          en ? "Rank 2 · Abjuration" : "Rang 2 · Bannmagie",
        );
        await expect(detail).toContainText(
          en ? "Regain hit points" : "Trefferpunkte zurückgewinnen",
        );
        await expect(detail).toContainText(en ? "2d8 + 3" : "2W8 + 3");
        await expect(detail).toContainText(
          en ? "1d8 per rank above 2" : "1W8 zusätzlich je Rang über 2",
        );
        await expect(detail.getByRole("table")).toHaveCount(0);
        await expect(detail).not.toContainText(
          en ? "Editorial conclusion" : "Redaktioneller Schluss",
        );
        await expect(detail).not.toContainText("Night Notes");
        await expect(detail).not.toContainText(
          en ? "Ranged spell attack" : "Zauberfernangriff",
        );
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: test.info().outputPath(`healing-${en ? "en" : "de"}.jpg`),
          fullPage: true,
        });
        await detail
          .getByRole("button", {
            name: en ? "Back to spells" : "Zurück zu den Zaubern",
          })
          .click();
        await page
          .getByRole("button", { name: en ? /Night Watch/ : /Nachtwache/ })
          .click();
        await expect(
          detail
            .getByRole("region", { name: en ? "Effect" : "Wirkung" })
            .locator("dd")
            .first(),
        ).toHaveText(en ? "Unknown" : "Unbekannt");
        await expect(detail).toContainText("1 Minute", { ignoreCase: true });
        await expect(detail).toContainText(
          en ? "Watches · p. 27" : "Wachen · S. 21",
        );
        await detail
          .getByRole("button", {
            name: en ? "Back to spells" : "Zurück zu den Zaubern",
          })
          .click();
      }
    });
  }
  for (const width of [320, 1280]) {
    test("explains spell symbols at " + width + "px", async ({ page }) => {
      await page.goto("/#/spells");
      await checkSymbols(page, width);
    });
  }
  test("finds Nera's prepared variant on one snapshot", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const requests: string[] = [];
    page.on("request", (r) => {
      if (new URL(r.url()).pathname.startsWith("/api/"))
        requests.push(r.method() + " " + new URL(r.url()).pathname);
    });
    const response = page.waitForResponse("**/api/character");
    await page.goto("/");
    const { definitions, character } = await (await response).json();
    expect(
      definitions.filter((d: { type: string }) => d.type === "spell"),
    ).toHaveLength(7);
    expect(
      definitions
        .filter((d: { type: string }) => d.type === "publication")
        .map((d: { id: string }) => d.id)
        .sort(),
    ).toEqual(["trail:publication:night", "trail:publication:notes"]);
    expect(definitions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "rule-set", edition: "2024" }),
        expect.objectContaining({
          id: "trail:spell:starlight:2014",
          type: "spell",
          edition: "2014",
        }),
      ]),
    );
    expect(character.levels[1].selections.spells[0]).toEqual({
      grantKey: "guidingLight",
      spellId: "trail:spell:starlight:2014",
      prepared: true,
    });
    await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
    const entry = page.getByRole("button", { name: /Zauber/ });
    await entry.tap();
    const back = page.getByRole("button", { name: "Übersicht" });
    await expect(back).toBeFocused();
    await page.keyboard.press("Tab");
    const search = page.getByRole("searchbox");
    await expect(search).toBeFocused();
    await expect(page.getByRole("listitem")).toHaveCount(9);
    await expect(page.getByRole("listitem").last()).toContainText(
      "Nicht vorbereitet",
    );
    await search.fill("pfad");
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await page.getByRole("checkbox").tap();
    await expect(page.getByRole("status")).toHaveText(
      "Keine passenden Zauber.",
    );
    await search.fill(" STERN ");
    const spell = page.getByRole("button", {
      name: /Rang 1 Sternenlicht Pfadfinderin · 2014 Vorbereitet/,
    });
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await page.setViewportSize({ width: 320, height: 350 });
    await spell.focus();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const top = await page.evaluate(() => window.scrollY);
    expect(top).toBeGreaterThan(0);
    await spell.press("Enter");
    const detail = page.getByRole("article", { name: "Sternenlicht" });
    await expect(detail).toBeVisible();
    await expect(search).toBeHidden();
    await expect(detail).toContainText("Gewählte Variante · 2014");
    await expect(detail).toContainText("Rang 1 · Hervorrufung");
    await expect(detail).toContainText("Pfadfinderin");
    await expect(detail).toContainText("Vorbereitet");
    await expect(detail).toContainText("Wege durch die Nacht (2017)");
    await expect(detail).toContainText("Himmelslichter · S. 17");
    const components = detail.getByRole("region", { name: "Komponenten" });
    await checkConsumed(components, false);
    await expect(detail.getByRole("blockquote")).toContainText(
      "Der Sternensand verglüht dabei.",
    );
    await page.screenshot({
      path: test.info().outputPath("starlight.jpg"),
      fullPage: true,
    });
    await expect(page).toHaveURL(
      /#\/spells\/trail:spell:starlight:2014\/trail:class:pathfinder:2024\/guidingLight$/,
    );
    await page.goBack();
    await expect(spell).toBeFocused();
    await expect(spell).not.toHaveCSS("outline-style", "none");
    await expect(spell).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(top);
    await expect(search).toHaveValue(" STERN ");
    await expect(page.getByRole("checkbox")).toBeChecked();
    await spell.tap();
    await detail.getByRole("button", { name: "Zurück zu den Zaubern" }).tap();
    await expect(spell).toBeFocused();
    await expect(spell).not.toHaveCSS("outline-style", "none");
    await expect(spell).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(top);
    await expect(search).toHaveValue(" STERN ");
    await expect(page.getByRole("checkbox")).toBeChecked();
    await page.setViewportSize({ width: 320, height: 800 });
    await back.press("Enter");
    await expect(entry).toBeFocused();
    await entry.press("Enter");
    await expect(spell).toHaveAttribute("aria-pressed", "true");
    await expect(search).toHaveValue(" STERN ");
    await page.getByRole("button", { name: "Zurücksetzen" }).tap();
    await expect(search).toHaveValue("");
    await expect(page.getByRole("checkbox")).not.toBeChecked();
    await expect(page.getByRole("listitem")).toHaveCount(9);
    await page.getByRole("button", { name: /Sternenpfad/ }).tap();
    await page.getByRole("button", { name: "Zurück zu den Zaubern" }).tap();
    await expect(spell).toHaveAttribute("aria-pressed", "false");
    await back.tap();
    await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
    expect(requests).toEqual(["GET /api/character"]);
  });
  test("keeps the minimum and consumption on the selected spell and omits private wording", async ({
    page,
  }) => {
    const response = page.waitForResponse("**/api/character");
    await page.goto("/#/spells");
    const snapshot = await response;
    expect(await snapshot.text()).not.toContain("INTERNAL_COMPONENT_SENTINEL");
    const { definitions } = await snapshot.json();
    const watch = definitions.find(
      (row: { id: string }) => row.id === "trail:spell:night-watch:2024",
    );
    expect(watch.data.components.material.minimumValue).toEqual({
      status: "restricted",
    });
    const detail = page.getByRole("article");
    const restricted = "Aus Nutzungsgründen eingeschränkt";
    for (const [name, material, value, consumption] of [
      [/Sternenpfad/, "Kristall", "5 GM", "Bleibt erhalten"],
      [/Sternenlicht/, "Sternensand", "Unbekannt", "Wird verbraucht"],
      [/Funkenflug/, "Feuerstein", "Strittig", "Unbekannt"],
      [/Nachtwache/, "Feder", restricted, restricted],
      [/Mondspur/, "Kreide", "", "Wird verbraucht"],
    ] as const) {
      await page.getByRole("button", { name }).click();
      await expect(detail).toHaveAccessibleName(name);
      const section = detail.getByRole("region", { name: "Komponenten" });
      await expect(section.getByRole("strong")).toHaveText(material);
      if (!value) await expect(section).not.toContainText("Mindestwert");
      else
        await expect(section).toContainText(
          value === "5 GM" ? "Mindestens 5 GM" : "Mindestwert · " + value,
        );
      await expect(section).toContainText(
        consumption === "Wird verbraucht" || consumption === "Bleibt erhalten"
          ? consumption
          : "Verbrauch · " + consumption,
      );
      if (value !== "5 GM") await expect(detail).not.toContainText("GM");
      if (material !== "Sternensand")
        await expect(detail.locator("blockquote")).toHaveCount(0);
    }
    await page.getByRole("button", { name: /Nebelruf/ }).click();
    await expect(detail).toContainText("Am See · S. 34");
    await expect(
      detail.getByRole("region", { name: "Komponenten" }),
    ).toHaveCount(0);
    await expect(detail.locator("dl")).toHaveCount(0);
  });
  test("restores the filtered trigger after editing the desktop list and changing language", async ({
    page,
  }) => {
    await page.goto("/#/spells");
    const search = page.getByRole("searchbox");
    const filter = page.getByRole("checkbox");
    await search.fill("STERN");
    await filter.check();
    await page.getByRole("button", { name: /Sternenlicht/ }).click();
    await expect(page.getByRole("article")).toBeVisible();
    await filter.uncheck();
    await search.fill("Nebel");
    await page.getByRole("button", { name: "English" }).click();
    await page.goBack();
    await expect(search).toHaveValue("STERN");
    await expect(filter).toBeChecked();
    await expect(
      page.getByRole("button", { name: /Starlight/, pressed: true }),
    ).toBeFocused();
  });
  test("opens a fresh minimal spell link beside the sheet and returns to the list", async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/character")) requests.push(r.method());
    });
    await page.goto(
      "/#/spells/trail:spell:mist:2014/trail:class:pathfinder:2024/mistCall",
    );
    const detail = page.getByRole("article", { name: "Nebelruf" });
    await expect(detail).toContainText("Rang unbekannt");
    await expect(detail).toContainText("Am See · S. 34");
    const list = page.getByRole("list");
    await expect(list).toBeVisible();
    const box = await list.boundingBox();
    expect((await detail.boundingBox())?.x).toBeGreaterThan(
      (box?.x ?? 0) + (box?.width ?? 0),
    );
    await page.getByRole("button", { name: "English" }).click();
    const english = page.getByRole("article", { name: "Mist Call" });
    await expect(english).toContainText("Trails at Night (2017)");
    await expect(english).toContainText("By the Lake · p. 48");
    await page.screenshot({
      path: test.info().outputPath("mist.jpg"),
      fullPage: true,
    });
    await english.getByRole("button", { name: "Back to spells" }).click();
    await expect(page).toHaveURL(/#\/spells$/);
    await expect(page.getByRole("button", { name: /Mist Call/ })).toBeFocused();
    await expect(page.getByRole("article")).toHaveCount(0);
    expect(requests).toEqual(["GET"]);
  });
} else
  test("opens and reloads the overview for " + scenario, async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api/"))
        requests.push(request.method() + " " + new URL(request.url()).pathname);
    });
    await page.goto("/");
    await checkOverview(page, scenario);
    if (scenario === "T02") {
      await page.keyboard.press("Tab");
      const english = page.getByRole("button", { name: "English" });
      await expect(english).toBeFocused();
      await expect(english).not.toHaveCSS("outline-style", "none");
      await english.press("Enter");
      await expect(page.getByText("35 ft")).toBeVisible();
      await page.getByRole("button", { name: "Deutsch" }).tap();
      await expect(page.getByText("35 Fuß")).toBeVisible();
      const mode = page.getByRole("switch");
      await mode.press("Space");
      await expect(mode).toBeFocused();
      await expect(mode).not.toHaveCSS("outline-style", "none");
      await expect(mode).toHaveAttribute("aria-checked", "false");
      await mode.tap();
      await checkPresentation(page);
    }
    if (scenario === "T14") await checkImages(page, "app-");
    expect(requests).toEqual(["GET /api/character"]);
    await page.reload();
    await checkOverview(page, scenario);
    if (scenario === "T14") await checkImages(page, "app-reload-");
    expect(requests).toEqual(["GET /api/character", "GET /api/character"]);
  });

if (scenario === "T02") {
  for (const locale of ["en", "en-GB", "de-DE", "fr-FR"]) {
    test.describe(locale, () => {
      test.use({ locale });
      test("uses the primary browser language", async ({ page }) => {
        await page.goto("/");
        const english = locale.startsWith("en");
        await expect(
          page.getByText(english ? "Level 5" : "Stufe 5", { exact: true }),
        ).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute(
          "lang",
          english ? "en" : "de",
        );
        await expect(page).toHaveTitle(
          english ? "Mira · Character Sheet" : "Mira · Charakterbogen",
        );
      });
    });
  }
  test("keeps a long name readable without images", async ({ page }) => {
    const name = "Alva vom Wintersturmlichtungshain an der Silbermondküste";
    await page.route("**/api/character", async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      json.character.name = name;
      await route.fulfill({ response, json });
    });
    await page.route("**/*.png", (route) => route.abort());
    await page.goto("/");
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const heading = page.getByRole("heading", { name });
      const level = page.getByText("Stufe 5", { exact: true });
      const hp = page.getByText("42", { exact: true });
      await expect(heading).toBeVisible();
      await expect(level).toBeVisible();
      await expect(hp).toBeVisible();
      const titleBox = await heading.boundingBox();
      const levelBox = await level.boundingBox();
      const hpBox = await hp.boundingBox();
      if (!titleBox || !levelBox || !hpBox)
        throw new Error("Unvollständige Spielansicht");
      expect(levelBox.y + levelBox.height).toBeLessThanOrEqual(titleBox.y);
      expect(
        titleBox.y + titleBox.height <= hpBox.y ||
          titleBox.x + titleBox.width <= hpBox.x,
      ).toBe(true);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
  });

  for (const input of ["Tastatur", "Touch"]) {
    test(`retries a missing character via ${input}`, async ({ page }) => {
      await page.route(
        "**/api/character",
        (route) =>
          route.fulfill({ status: 404, json: { code: "character_missing" } }),
        { times: 1 },
      );
      await page.goto("/");
      await checkOverview(page, "missing");
      const retry = page.getByRole("button", { name: "Erneut versuchen" });
      if (input === "Tastatur") {
        await page.getByRole("switch").focus();
        await page.keyboard.press("Tab");
        await expect(retry).toBeFocused();
        await expect(retry).not.toHaveCSS("outline-style", "none");
        await page.keyboard.press("Enter");
      } else {
        expect((await retry.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        await retry.tap();
      }
      await expect(
        page.getByText("Mira Thalwind", { exact: true }),
      ).toBeVisible();
      await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
      await expect(retry).toHaveCount(0);
    });
  }
}
