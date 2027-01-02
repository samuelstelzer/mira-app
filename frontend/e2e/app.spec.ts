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
import { searchTests } from "./nameSearch";
import { test, expect, type Page } from "@playwright/test";
import { checkPresentation } from "./presentation";
import { visibility } from "./visibility";
import { checkHealth } from "./health";
import {
  checkCopiesReceived,
  checkSwitch,
  checkAtomicCopy,
  checkRenamedCopy,
} from "./copies";
import { checkReceipt } from "./receive";
import { checkCounts } from "./counts";
import { checkInventory } from "./inventory";
import {
  checkArmor,
  checkConcurrentArmor,
  checkIndependentEquipment,
  checkReturnArmor,
} from "./armor";
import { checkRefresh } from "./refresh";
import {
  checkBoots,
  checkInterruption,
  checkEquipmentAccess,
  checkEquipmentReceipt,
  checkEquipmentRevocation,
  checkEquipmentConflict,
} from "./boots";
import { checkWarning, pauseClock } from "./recovery";

const scenario = process.env.MIRA_TEST_CASE;
if (!scenario) throw new Error("Run mise run test:e2e with an isolated seed");

test.beforeEach(async ({ page, baseURL }) => {
  if (scenario !== "Catalogue" && scenario !== "Spells")
    await signIn(page, baseURL);
});
async function signIn(page: Page, baseURL?: string) {
  const binding = await page.request.get("/api/session");
  expect(binding.status()).toBe(200);
  const login = await page.request.post("/api/session", {
    headers: { origin: String(baseURL), "X-Mira-Request": "sign-in" },
    data: { email: "Sam.a+Table@example.test", password: "Café at the table " },
  });
  expect(login.status()).toBe(200);
}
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
    await expect(
      page.getByRole("heading", { name: "Noch keine Figur" }),
    ).toBeVisible();
    await expect(page.getByText("Mira Thalwind")).toHaveCount(0);
    await expect(page.getByText("Das Inventar ist leer.")).toHaveCount(0);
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

if (scenario === "armor") {
  for (const [name, check] of [
    [
      "rejects competing formulas and previews additive shield bonuses",
      checkArmor,
    ],
    [
      "allows only one simultaneous armor choice across devices",
      checkConcurrentArmor,
    ],
    [
      "refreshes the saved switch from 17 to 21 on another device",
      checkReturnArmor,
    ],
    [
      "restores independent boots and shield requests after lost replies",
      checkIndependentEquipment,
    ],
  ] as const) {
    test(name, async ({ page, browser }) => {
      test.setTimeout(150000);
      const other = await browser.newPage({
        locale: "de-DE",
        reducedMotion: "reduce",
        hasTouch: true,
      });
      try {
        await check(page, other);
      } finally {
        await other.close();
      }
    });
  }
} else if (scenario === "boots") {
  test.setTimeout(125000);
  test("equips exactly one selected pair and corrects it across devices", async ({
    page,
    browser,
  }) => {
    const other = await browser.newPage({
      locale: "de-DE",
      reducedMotion: "reduce",
    });
    try {
      await checkBoots(page, other);
    } finally {
      await other.close();
    }
  });
  for (const received of [true, false])
    test(
      "reconciles an interrupted equipment change, received=" + received,
      async ({ page }) => checkInterruption(page, received),
    );
  test("isolates equipment receipts and rolls back a failed write", async ({
    page,
  }) => checkEquipmentReceipt(page));
  test("protects the previous account after a late success", async ({ page }) =>
    checkEquipmentAccess(page));
  test("stops a late receipt after character access is revoked", async ({
    page,
  }) => checkEquipmentRevocation(page));
  test("rejects foreign copies, unsafe changes and competing commands", async ({
    page,
  }) => checkEquipmentConflict(page));
} else if (scenario === "copies") {
  for (const received of [true, false]) {
    test(
      received
        ? "reconciles the saved second sword"
        : "retries the interrupted second sword",
      async ({ page, browser }) => {
        const other = await browser.newPage({
          locale: "de-DE",
          reducedMotion: "reduce",
        });
        try {
          await checkCopiesReceived(page, other, received);
        } finally {
          await other.close();
        }
      },
    );
  }
  test("rolls back a failed receipt and creates one local copy under concurrent retry", async ({
    page,
  }) => checkAtomicCopy(page));
  test("hides drafts and ignores a late copy receipt after switching accounts", async ({
    page,
  }) => checkSwitch(page));
  test("keeps the original selection until the changed option is reviewed", async ({
    page,
  }) => checkRenamedCopy(page));
} else if (scenario === "receive" || scenario === "counts") {
  test(
    scenario === "receive"
      ? "creates and replenishes distinct stacks"
      : "corrects a prepared stack across devices and reconciles interruptions",
    async ({ page, browser }) => {
      test.setTimeout(150000);
      const other = await browser.newPage({
        locale: "de-DE",
        reducedMotion: "reduce",
      });
      try {
        if (scenario === "receive") await checkReceipt(page, other);
        else await checkCounts(page, other);
      } finally {
        await other.close();
      }
    },
  );
} else if (scenario === "inventory") {
  test("selects the exact owned copy across refreshes", async ({
    page,
    browser,
  }) => {
    const other = await browser.newPage({
      locale: "de-DE",
      reducedMotion: "reduce",
    });
    try {
      await checkInventory(page, other);
    } finally {
      await other.close();
    }
  });
} else if (scenario === "Spells") {
  test("keeps the original catalogue detail when a required switch citation is missing", async ({
    page,
  }) => {
    await page.goto("/#/catalogue/spell");
    const broken = page.waitForResponse("**/api/rules/*2024?from=catalogue");
    await checkBrokenSwitch(page);
    expect((await broken).status()).toBe(500);
  });
  test("reports the missing catalogue citation and returns without substitution", async ({
    page,
  }) => {
    await page.goto("/#/catalogue/spell");
    const response = page.waitForResponse("**/api/rules/*?from=catalogue");
    await page.getByRole("button", { name: /Mondschutz.*2014/ }).tap();
    expect((await response).status()).toBe(500);
    await expect(page.getByRole("alert")).toContainText(
      "Regelverweis ist ungültig",
    );
    await expect(page.getByRole("article")).toHaveCount(0);
    await page.getByRole("button", { name: "Zurück zur Kategorie" }).tap();
    await expect(
      page.getByRole("button", { name: /Mondschutz.*2014/ }),
    ).toBeFocused();
  });
  test("reports a missing citation edge without falling back to 2024", async ({
    page,
  }) => {
    const response = page.waitForResponse("**/api/rules/*");
    await page.goto("/#/rule/lantern:spell:moon-ward:2014");
    expect((await response).status()).toBe(500);
    await expect(page.getByRole("alert")).toContainText(
      "Regelverweis ist ungültig",
    );
    await expect(page.getByRole("article")).toHaveCount(0);
    await page.getByRole("button", { name: "Zur Namenssuche" }).tap();
    await page.getByRole("searchbox").fill("Moon Ward");
    await page.getByRole("button", { name: /Mondschutz.*2024/ }).tap();
    await expect(page.getByRole("article")).toContainText("2024");
    const current = page.url();
    await page
      .getByRole("navigation")
      .getByRole("button", { name: /2014/ })
      .tap();
    await expect(page.getByRole("alert")).toContainText(
      "Regelverweis ist ungültig",
    );
    await expect(page.getByRole("article")).toContainText(
      "Ein silberner Kreis",
    );
    expect(page.url()).toBe(current);
  });
}
if (scenario === "Catalogue" || scenario === "Spells") {
  test("browses only released entries without character reads", async ({
    page,
  }) => {
    const reads: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/")) reads.push(path);
    });
    await page.setViewportSize({ width: 320, height: 260 });
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /Nachschlagewerk/ }),
    ).toBeVisible();
    await page.screenshot({
      path: test.info().outputPath("home.jpg"),
      fullPage: true,
    });
    await page.getByRole("link", { name: /Nachschlagewerk/ }).press("Enter");
    const spells = page.getByRole("button", { name: "Zauber 21" });
    await expect(spells).toBeVisible();
    await expect(page.getByRole("listitem")).toHaveCount(
      scenario === "Catalogue" ? 2 : 1,
    );
    await page.screenshot({
      path: test.info().outputPath("categories.jpg"),
      fullPage: true,
    });
    await spells.focus();
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    const top = await page.evaluate(() => scrollY);
    expect(top).toBeGreaterThan(0);
    const response = page.waitForResponse("**/api/catalogue/spell");
    await page.keyboard.press("Enter");
    const payload = await (await response).json();
    expect(payload).toHaveLength(21);
    expect(JSON.stringify(payload)).not.toMatch(
      /Verhüllter Mond|Lunar Guard|Silver Shelter|recordedNames|moon-ward:2024|coastal-echo|sealed|Alte Fassung|Pfadfinderin|Old text|Gesperrt/,
    );
    const items = page.getByRole("listitem");
    await expect(items).toHaveCount(19);
    await expect(items.nth(1)).toHaveText(/Beacon\s*EN/);
    await expect(items.last()).toHaveText(/Zephyr.*2024/);
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    for (let i = 0; i < 21; i++) await page.keyboard.press("Tab");
    const last = page.getByRole("button", { name: "Zephyr" });
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport();
    await expect(last).not.toHaveCSS("outline-style", "none");
    await page.keyboard.press("Space");
    await expect(page.getByRole("article")).toContainText("Zephyr");
    await page.goBack();
    await expect(last).toBeFocused();
    await expect(last).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: /Segnen.*2014/ }).tap();
    await expect(page.getByRole("article")).toContainText("Muschelschale");
    await page.getByRole("button", { name: "Zurück zur Kategorie" }).tap();
    await expect(last).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "English" }).tap();
    await expect(
      page.getByRole("button", { name: /Bless.*2014/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(items.nth(2)).toHaveText(/Bless/);
    await page.getByRole("button", { name: "Deutsch" }).tap();
    await page.getByRole("button", { name: "Alle Kategorien" }).tap();
    await expect(spells).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(top);
    if (scenario === "Catalogue") {
      await page.getByRole("button", { name: "Klassen 1" }).tap();
      await expect(items).toHaveText([/Klasse.*Pfadfinderin.*2024/]);
      await expect(page.getByRole("button", { pressed: true })).toHaveCount(0);
      const pathfinder = page.getByRole("button", { name: /Pfadfinderin/ });
      await pathfinder.press("Enter");
      await expect(page.getByRole("article")).toContainText("Trefferwürfel");
      await page.getByRole("button", { name: "Zurück zur Kategorie" }).tap();
      await expect(pathfinder).toBeFocused();
      await page.goBack();
      await expect(
        page.getByRole("button", { name: "Klassen 1" }),
      ).toBeFocused();
    }
    expect(
      reads.every(
        (path) =>
          path.startsWith("/api/catalogue") || path.startsWith("/api/rules/"),
      ),
    ).toBe(true);
  });

  if (scenario === "Catalogue") {
    for (const width of [320, 1280]) {
      for (const theme of ["dark", "light"] as const) {
        test(
          "reads catalogue gaps " + width + " " + theme,
          async ({ page }) => {
            const requests: string[] = [];
            page.on("request", (request) => {
              const url = new URL(request.url());
              if (url.pathname.startsWith("/api/"))
                requests.push(
                  request.method() + " " + url.pathname + url.search,
                );
            });
            await page.goto("/#/catalogue/spell");
            await checkCatalogueReading(page, width, theme);
            expect(
              requests.filter((path) => path !== "GET /api/catalogue/spell"),
            ).toEqual(
              [
                "hill-bless:2024",
                "hill-bless:2024",
                "moon-ward:2014",
                "dawn:2024",
                "bless:2024",
              ].map(
                (id) =>
                  "GET /api/rules/" +
                  encodeURIComponent("lantern:spell:" + id) +
                  "?from=catalogue",
              ),
            );
          },
        );
      }
    }
    test("retries an interrupted catalogue switch before adding a history entry", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 540 });
      await page.goto("/#/catalogue/spell");
      await expect(page.getByRole("listitem")).toHaveCount(19);
      await checkInterruptedSwitch(page, true);
    });
    test("switches between differently named catalogue relatives and excludes a search-only target", async ({
      page,
    }) => {
      await page.goto("/#/catalogue/spell");
      await checkRelatedNames(page);
      const denied = page.waitForResponse("**/api/rules/*2024?from=catalogue");
      await page.goto("/#/catalogue/rule/lantern:spell:moon-ward:2024");
      expect((await denied).status()).toBe(404);
      await expect(page.getByRole("alert")).toHaveText(
        "Diese Regel ist nicht verfügbar.",
      );
      await expect(page.getByRole("article")).toHaveCount(0);
    });
    searchTests();
    catalogueReturnTests("app");
    test("catalogue return after losing the original choice", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 600 });
      await page.goto("/#/catalogue");
      const spells = page.getByRole("button", { name: "Zauber 21" });
      await spells.tap();
      await page.getByRole("button", { name: /Segnen.*2014/ }).tap();
      await page.getByRole("navigation").getByRole("button").tap();
      await expect(page.getByRole("article")).toContainText("Meersalz");
      await page.route("**/api/catalogue/spell", async (route) => {
        const response = await route.fetch();
        const json = (await response.json()).filter(
          (row: { id: string }) => row.id !== "lantern:spell:bless:2014",
        );
        await route.fulfill({ response, json });
      });
      await checkLostChoice(page, true);
      await page.getByRole("button", { name: "Alle Kategorien" }).tap();
      await expect(spells).toBeFocused();
    });
    test("opens a catalogue link without list history or search grants", async ({
      page,
    }) => {
      const reads: string[] = [];
      page.on("request", (r) => {
        if (r.url().includes("/api/")) reads.push(new URL(r.url()).pathname);
      });
      await page.goto("/#/catalogue/rule/lantern:spell:bless:2014");
      await expect(page.getByRole("article")).toContainText("Muschelschale");
      expect(reads).toEqual(["/api/rules/lantern%3Aspell%3Abless%3A2014"]);
      await page.getByRole("button", { name: "Zum Nachschlagewerk" }).tap();
      await expect(
        page.getByRole("button", { name: "Zauber 21" }),
      ).toBeVisible();
    });
    test("rejects a sealed direct link and a search-only choice injected into the list", async ({
      page,
    }) => {
      const denied = page.waitForResponse("**/api/rules/*?from=catalogue");
      await page.goto("/#/catalogue/rule/lantern:spell:sealed:2024");
      expect((await denied).status()).toBe(404);
      await expect(page.getByRole("alert")).toHaveText(
        "Diese Regel ist nicht verfügbar.",
      );
      await page.getByRole("button", { name: "Zum Nachschlagewerk" }).tap();
      await page.route(
        "**/api/catalogue/spell",
        async (route) => {
          const response = await route.fetch();
          const json = await response.json();
          const target = json.find(
            (row: { id: string }) => row.id === "lantern:spell:moon-ward:2014",
          );
          target.id = "lantern:spell:moon-ward:2024";
          await route.fulfill({ response, json });
        },
        { times: 1 },
      );
      await page.getByRole("button", { name: "Zauber 21" }).tap();
      const blocked = page.waitForResponse("**/api/rules/*2024?from=catalogue");
      await page.getByRole("button", { name: /Mondschutz/ }).tap();
      const refused = await blocked;
      expect(refused.status()).toBe(404);
      const response = await page.request.get(refused.url());
      expect(await response.json()).toEqual({
        code: "rule_unavailable",
      });
      await expect(page.getByRole("alert")).toHaveText(
        "Diese Regel ist nicht verfügbar.",
      );
      await expect(page.getByRole("article")).toHaveCount(0);
    });
    test("retries the same choice and revalidates it on return and forward", async ({
      page,
    }) => {
      await page.goto("/#/catalogue/spell");
      await page.route(
        "**/api/rules/*?from=catalogue",
        (route) => route.abort(),
        { times: 1 },
      );
      const choice = page.getByRole("button", { name: /Segnen.*2014/ });
      await choice.press("Enter");
      await expect(page.getByRole("alert")).toContainText("nicht geladen");
      await expect(page).toHaveURL(
        /catalogue\/rule\/lantern:spell:bless:2014$/,
      );
      await page.getByRole("button", { name: "Erneut versuchen" }).tap();
      await expect(page.getByRole("article")).toContainText("Muschelschale");
      await page.route("**/api/catalogue/spell", async (route) => {
        const response = await route.fetch();
        const json = (await response.json()).filter(
          (row: { id: string }) => row.id !== "lantern:spell:bless:2014",
        );
        await route.fulfill({ response, json });
      });
      await checkLostChoice(page);
      await page.route("**/api/rules/*?from=catalogue", (route) =>
        route.fulfill({ status: 404, json: { code: "rule_unavailable" } }),
      );
      await page.goForward();
      await expect(page.getByRole("alert")).toHaveText(
        "Diese Regel ist nicht verfügbar.",
      );
      await expect(page.getByRole("article")).toHaveCount(0);
      await expect(page.getByText(/Muschelschale/)).toHaveCount(0);
    });
    test("selects only the released variant after reordering", async ({
      page,
    }) => {
      await page.goto("/#/catalogue");
      await page.getByRole("button", { name: "Zauber 21" }).tap();
      const ward = page.getByRole("listitem").filter({ hasText: "Mondschutz" });
      await expect(ward.getByRole("button")).toHaveCount(1);
      await expect(ward).toHaveText(/Mondschutz.*2014.*Salt Atlas/);
      await checkCatalogueChoices(page);
    });
    test("retries the same category after a failed request", async ({
      page,
    }) => {
      await page.route("**/api/catalogue/spell", (route) => route.abort(), {
        times: 1,
      });
      await page.goto("/#/catalogue");
      await page.getByRole("button", { name: "Zauber 21" }).tap();
      await expect(page.getByRole("alert")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Alle Kategorien" }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Erneut versuchen" })
        .press("Enter");
      await expect(
        page.getByRole("button", { name: /Segnen.*2014/ }),
      ).toBeVisible();
    });
    test("keeps the selection visible in both themes and languages", async ({
      page,
    }) => {
      await page.goto("/#/catalogue");
      for (const width of [320, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        for (const theme of ["dark", "light"]) {
          for (const language of ["de", "en"]) {
            const en = language === "en";
            const category = page.getByRole("button", {
              name: en ? "Spells 21" : "Zauber 21",
            });
            await category.press("Enter");
            const chosen = page.getByRole("button", {
              name: en ? /Bless.*2014/ : /Segnen.*2014/,
            });
            await expect(chosen).toHaveAttribute("aria-pressed", "false");
            await chosen.press("Space");
            await checkEvidence(page, width, theme, language);
            await expect(chosen).toBeFocused();
            await expect(chosen).not.toHaveCSS("outline-style", "none");
            await expect(chosen).toHaveAttribute("aria-pressed", "true");
            await expect(page.getByRole("switch")).toHaveAttribute(
              "aria-checked",
              String(theme === "dark"),
            );
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBe(width);
            await page.mouse.move(0, 0);
            const selectedBackground = await chosen.evaluate(
              (button) => getComputedStyle(button).backgroundColor,
            );
            await chosen.hover();
            await expect(chosen).toHaveCSS(
              "background-color",
              selectedBackground,
            );
            await chosen.focus();
            await page.screenshot({
              path: test
                .info()
                .outputPath([width, theme, language].join("-") + ".png"),
              fullPage: true,
            });
            await page
              .getByRole("button", {
                name: en ? "All categories" : "Alle Kategorien",
              })
              .tap();
            await expect(category).toBeFocused();
            await page
              .getByRole("button", { name: en ? "Deutsch" : "English" })
              .tap();
          }
          await page.getByRole("switch").tap();
        }
      }
    });
  }
} else if (scenario === "health") {
  test("reads one saved health snapshot on two independent devices", async ({
    page,
    browser,
    baseURL,
  }) => {
    const other = await browser.newPage({
      baseURL,
      locale: "en-US",
      reducedMotion: "reduce",
    });
    try {
      await signIn(other, baseURL);
      await checkHealth(page, other);
    } finally {
      await other.close();
    }
  });
} else if (scenario === "refresh") {
  test("reads changed equipment on immediate return", async ({ page }) => {
    await checkRefresh(page);
  });
} else if (scenario === "invalidSpell" || scenario === "invalidRoll") {
  const invalidSpell = scenario === "invalidSpell";
  const title = invalidSpell
    ? "rejects missing 2014 rather than substituting the installed 2024 spell"
    : "rejects a stored roll of 11 on a d10 level";
  test(title, async ({ page }) => {
    const response = page.waitForResponse("**/api/character");
    await page.goto("/sheet");
    const invalid = await response;
    expect(invalid.status()).toBe(500);
    expect(await invalid.json()).toEqual({ code: "character_invalid" });
    await expect(page.getByRole("alert")).toHaveText(
      "Der Charakterbogen enthält ungültige Daten.",
    );
    await expect(
      page.getByText(invalidSpell ? "Sternenpfad" : "Mira Thalwind"),
    ).toHaveCount(0);
  });
} else if (scenario === "Nera") {
  test("reads the published requirement after selecting the same variant on Nera's sheet", async ({
    page,
  }) => {
    await page.goto("/");
    const sheet = page.waitForResponse("**/api/character");
    await page.getByRole("link", { name: /Charakterbogen/ }).tap();
    await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
    const { character } = await (await sheet).json();
    const grant = character.levels[1].selections.spells.find(
      (entry: { grantKey: string }) => entry.grantKey === "waivedMaterial",
    );
    expect(grant).toEqual({
      grantKey: "waivedMaterial",
      spellId: "lantern:spell:bless:2014",
      prepared: false,
    });
    await page.getByRole("button", { name: /Zauber/ }).tap();
    const selected = page.getByRole("button", {
      name: /Rang 1 Segnen Pfadfinderin · 2014 Nicht vorbereitet/,
    });
    await selected.tap();
    await expect(selected).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: /Mira/ }).tap();
    await page.getByRole("link", { name: /Nachschlagewerk/ }).tap();
    const response = page.waitForResponse("**/api/catalogue/spell");
    await page.getByRole("button", { name: "Zauber 21" }).tap();
    const body = await (await response).text();
    expect(body).not.toMatch(
      /Nera|trail|Sternenlicht|Sternenpfad|prepared|grantKey|Sealed/,
    );
    await expect(page.getByRole("listitem")).toHaveCount(19);
    const responseDetail = page.waitForResponse(
      "**/api/rules/*?from=catalogue",
    );
    await page.getByRole("button", { name: /Segnen.*2014/ }).tap();
    const detail = await (await responseDetail).json();
    expect(detail.id).toBe(grant.spellId);
    expect(detail.components.material).toMatchObject({
      status: "required",
      name: { de: "Muschelschale" },
    });
    expect(JSON.stringify(detail)).not.toMatch(
      /Nera|trail|grantKey|prepared|character|campaign|homebrew/,
    );
    await expect(page.getByRole("article")).toContainText("Muschelschale");
    await expect(page.getByRole("article").getByRole("button")).toHaveCount(0);
    await page
      .getByRole("navigation")
      .getByRole("button", { name: /Segnen.*2024.*Salt Atlas/ })
      .tap();
    await expect(page.getByRole("article")).toContainText("Meersalz");
    await expect(page.getByRole("article")).not.toContainText(
      /Muschelschale|Nera/,
    );
  });
  test("keeps sheet-only spells out of name search", async ({ page }) => {
    await page.goto("/#/sheet");
    await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
    await page.getByRole("link", { name: /Mira/ }).tap();
    await page.getByRole("link", { name: /Namenssuche/ }).tap();
    const field = page.getByRole("searchbox");
    await field.fill("Bless");
    const response = page.waitForResponse("**/api/rules/*");
    await page.getByRole("button", { name: /Segnen.*Bless/ }).tap();
    await expect(page.getByRole("article")).toContainText("Meersalz");
    expect(await (await response).text()).not.toMatch(
      /Nera|trail|grantKey|prepared|character|campaign/,
    );
    await expect(page.getByRole("article").getByRole("button")).toHaveCount(0);
    await page.goBack();
    await page.getByRole("searchbox").fill("Sternenpfad");
    await expect(page.getByRole("status")).toContainText("Keine Treffer");
  });
  test("keeps Nera's prepared variant through a protected tab return", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const requests: string[] = [];
    page.on("request", (r) => {
      if (new URL(r.url()).pathname === "/api/character")
        requests.push(r.method() + " " + new URL(r.url()).pathname);
    });
    const response = page.waitForResponse("**/api/character");
    await page.goto("/sheet");
    const { definitions, character } = await (await response).json();
    expect(
      definitions.filter((d: { type: string }) => d.type === "spell"),
    ).toHaveLength(3);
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
    const navigation = page.waitForResponse("**/api/session/activity", {
      timeout: 3000,
    });
    await entry.tap();
    expect((await navigation).status()).toBe(204);
    const back = page.getByRole("button", { name: "Übersicht" });
    await expect(back).toBeFocused();
    await page.clock.install();
    const tab = page.waitForResponse("**/api/session/activity");
    await page.keyboard.press("Tab");
    expect((await tab).status()).toBe(204);
    await page.clock.fastForward(1000);
    const search = page.getByRole("searchbox");
    await expect(search).toBeFocused();
    await expect(page.getByRole("listitem")).toHaveCount(3);
    await expect(page.getByRole("listitem").last()).toContainText(
      "Nicht vorbereitet",
    );
    const input = page.waitForResponse("**/api/session/activity", {
      timeout: 3000,
    });
    await search.press("p");
    expect((await input).status()).toBe(204);
    expect((await input).request().postData()).toBeNull();
    const completion = page.waitForResponse("**/api/session/activity");
    await search.fill("pfad");
    expect((await completion).status()).toBe(204);
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await page.clock.fastForward(1000);
    const filtering = page.waitForResponse("**/api/session/activity", {
      timeout: 3000,
    });
    await page.getByRole("checkbox").click();
    expect((await filtering).status()).toBe(204);
    await expect(page.getByRole("status")).toHaveText(
      "Keine passenden Zauber.",
    );
    for (const checked of [false, true]) {
      const toggle = page.waitForResponse("**/api/session/activity", {
        timeout: 3000,
      });
      await page.getByRole("checkbox").press("Space");
      expect((await toggle).status()).toBe(204);
      await expect(page.getByRole("checkbox")).toBeChecked({ checked });
    }
    await search.fill(" STERN ");
    const spell = page.getByRole("button", {
      name: /Rang 1 Sternenlicht Pfadfinderin · 2014 Vorbereitet/,
    });
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await spell.press("Enter");
    await expect(spell).toBeFocused();
    await expect(spell).not.toHaveCSS("outline-style", "none");
    await expect(spell).toHaveAttribute("aria-pressed", "true");
    await back.press("Enter");
    await expect(entry).toBeFocused();
    await entry.press("Enter");
    await expect(spell).toHaveAttribute("aria-pressed", "true");
    await expect(search).toHaveValue(" STERN ");
    expect(requests).toEqual(["GET /api/character"]);
    await visibility(page, true);
    await expect(search).toHaveCount(0);
    await visibility(page, false);
    await expect(search).toHaveValue(" STERN ");
    await expect(page.getByRole("checkbox")).toBeChecked();
    await expect(spell).toHaveAttribute("aria-pressed", "true");
    await page.screenshot({
      path: test.info().outputPath("selection.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Zurücksetzen" }).tap();
    await expect(search).toHaveValue("");
    await expect(page.getByRole("checkbox")).not.toBeChecked();
    await expect(page.getByRole("listitem")).toHaveCount(3);
    await page.getByRole("button", { name: /Sternenpfad/ }).tap();
    await expect(spell).toHaveAttribute("aria-pressed", "false");
    await back.tap();
    await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
    expect(requests).toEqual(["GET /api/character", "GET /api/character"]);
  });
} else if (
  !["inventory", "counts", "copies", "receive", "boots", "armor"].includes(
    scenario,
  )
)
  test("opens and reloads the overview for " + scenario, async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/character")
        requests.push(request.method() + " " + new URL(request.url()).pathname);
    });
    await page.goto("/sheet");
    await checkOverview(page, scenario);
    if (scenario === "T02") {
      await page.getByRole("link", { name: /Mira/ }).focus();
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

if (scenario === "missing") {
  test("distinguishes an empty catalogue from an empty list", async ({
    page,
  }) => {
    await page.goto("/#/catalogue/spell");
    await expect(page.getByRole("status")).toHaveText(
      "In dieser Kategorie sind keine Einträge verfügbar.",
    );
    await page.getByRole("button", { name: "Alle Kategorien" }).tap();
    await expect(page.getByRole("status")).toHaveText(
      "Noch keine Kategorien verfügbar.",
    );
  });
}
if (scenario === "T02") {
  test("recovers from two initial outages before the next retry", async ({
    page,
  }) => {
    await pauseClock(page);
    const reads: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/character")
        reads.push(request.method());
    });
    await page.route(
      "**/api/character",
      (route) =>
        route.fulfill({ status: 503, json: { code: "source_unavailable" } }),
      { times: 1 },
    );
    await page.route("**/api/character", (route) => route.abort(), {
      times: 1,
    });
    await page.goto("/sheet");
    const alert = page.getByRole("alert");
    await expect(alert).toHaveText("Keine Verbindung zum Netzwerk.");
    await page.clock.runFor(2000);
    await expect(alert).toHaveText(
      "Der Server ist vorübergehend nicht verfügbar.",
    );
    await page.clock.runFor(3500);
    await expect(page.locator("h1")).toHaveCount(0);
    expect(reads).toEqual(["GET", "GET"]);
    await page.getByRole("button", { name: "Erneut versuchen" }).tap();
    await checkOverview(page, "T02");
    await page.clock.fastForward(60_000);
    expect(reads).toEqual(["GET", "GET", "GET"]);
    await page.reload();
    await checkOverview(page, "T02");
  });

  test("keeps the timestamped sheet until the real refresh succeeds", async ({
    page,
  }) => {
    const now = await pauseClock(page);
    await page.goto("/sheet");
    await checkOverview(page, "T02");
    await page.clock.fastForward(60_000);
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await checkWarning(page, now);
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(
      "**/api/character",
      async (route) => {
        const response = await route.fetch();
        await pending;
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    try {
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await expect(page.getByRole("status")).toHaveText(
        "Spielstand wird aktualisiert …",
      );
      await expect(page.getByRole("alert")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Erneut versuchen" }),
      ).toBeDisabled();
      await expect(page.getByText("35 Fuß")).toBeVisible();
    } finally {
      release();
    }
    await expect(page.getByRole("alert")).toHaveCount(0);
    await checkOverview(page, "T02");
  });

  test("clears the sheet only on confirmed absence", async ({ page }) => {
    const now = await pauseClock(page);
    await page.goto("/sheet");
    await checkOverview(page, "T02");
    for (const code of ["other", "character_missing"]) {
      await page.route(
        "**/api/character",
        (route) => route.fulfill({ status: 404, json: { code } }),
        { times: 1 },
      );
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      if (code === "other") {
        await expect(page.getByRole("alert")).toContainText(
          "unvollständige Daten",
        );
        await expect(page.getByText("35 Fuß")).toBeVisible();
        await page.evaluate(() => window.dispatchEvent(new Event("offline")));
        await expect(page.getByRole("alert")).toContainText("Netzwerk");
        await page.clock.fastForward(60_000);
        await expect(page.locator("time")).toHaveAttribute(
          "datetime",
          new Date(now).toISOString(),
        );
      } else
        await expect(
          page.getByRole("heading", { name: "Figur nicht verfügbar" }),
        ).toBeVisible();
    }
    const reads: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/character")) reads.push(r.method());
    });
    const checked = page.waitForResponse("**/api/session");
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await checked;
    await page.clock.fastForward(60000);
    expect(reads).toEqual([]);
    await expect(page.getByText("Mira Thalwind")).toHaveCount(0);
    await expect(page.locator("time")).toHaveCount(0);
  });

  for (const locale of ["en", "en-GB", "de-DE", "fr-FR"]) {
    test.describe(locale, () => {
      test.use({ locale });
      test("uses the primary browser language", async ({ page }) => {
        await page.goto("/sheet");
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
    await page.goto("/sheet");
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
    test(`retries a failed first read via ${input}`, async ({ page }) => {
      await page.route(
        "**/api/character",
        (route) =>
          route.fulfill({ status: 503, json: { code: "source_unavailable" } }),
        { times: 1 },
      );
      await page.goto("/sheet");
      await expect(page.getByRole("alert")).toHaveText(
        "Der Server ist vorübergehend nicht verfügbar.",
      );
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
