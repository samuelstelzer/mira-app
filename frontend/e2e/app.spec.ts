import { test, expect, type Page } from "@playwright/test";
import { checkPresentation } from "./presentation";
import { movement } from "./movement";
import { visibility } from "./visibility";
import { checkRefresh } from "./refresh";
import { checkWarning, pauseClock } from "./recovery";

const scenario = process.env.MIRA_TEST_CASE;
if (!scenario) throw new Error("Run mise run test:e2e with an isolated seed");

test.beforeEach(async ({ page, baseURL }) => {
  const binding = await page.request.get("/api/session");
  expect(binding.status()).toBe(200);
  const login = await page.request.post("/api/session", {
    headers: { origin: String(baseURL), "X-Mira-Request": "sign-in" },
    data: { email: "Sam.a+Table@example.test", password: "Café at the table " },
  });
  expect(login.status()).toBe(200);
});
if (scenario === "T02" || scenario === "E1") {
  const item = "00000000-0000-4000-8000-000000000105";
  test("movement and source reuse one protected snapshot", async ({ page }) => {
    await movement(page, "/", scenario === "T02", item);
  });
  test("opens either movement link directly and rejects an unknown item", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    const speed = page.getByRole("link", { name: /Bewegung/ });
    const link = await speed.getAttribute("href");
    expect(link).toMatch(/^\/#character=[a-f0-9]{64}&detail=walking$/);
    await speed.click();
    const source = await page.locator("main aside a").getAttribute("href");
    expect(source).toBe(link + "&item=" + item);
    if (!link || !source) throw Error("Missing movement link");
    for (const url of [
      link,
      source,
      source.replace(item, "00000000-0000-4000-8000-000000000198"),
    ]) {
      const tab = await context.newPage();
      const requests: string[] = [];
      const activities: string[] = [];
      tab.on("request", (r) => {
        if (r.url().endsWith("/api/character")) requests.push(r.method());
        if (r.url().endsWith("/api/session/activity"))
          activities.push(r.method());
      });
      await tab.setViewportSize({ width: 320, height: 380 });
      await tab.goto(url);
      if (url === link || url === source) {
        const detail = tab.locator("main aside");
        await expect(
          detail.getByRole("heading", {
            name: url === link ? "Gehen" : "Stiefel",
          }),
        ).toBeVisible();
        if (url === source) await expect(detail).toContainText(item);
        expect(activities).toEqual([]);
        if (url === link) await tab.goBack();
        else await detail.getByRole("button", { name: "Zurück" }).tap();
        await expect(tab.getByRole("link", { name: /Bewegung/ })).toBeFocused();
        await expect(
          tab.getByRole("link", { name: /Bewegung/ }),
        ).toBeInViewport();
        await expect(detail).toHaveCount(0);
        await expect.poll(() => activities).toEqual(["POST"]);
        await tab.goForward();
        await expect(detail).toBeVisible();
        await expect.poll(() => activities).toEqual(["POST", "POST"]);
      } else {
        await expect(
          tab.getByRole("heading", { name: "Figur nicht verfügbar" }),
        ).toBeVisible();
        await expect(tab.getByText("Mira Thalwind")).toHaveCount(0);
      }
      expect(tab.url()).not.toContain("#character=");
      expect(requests).toEqual(["GET"]);
      await tab.close();
    }
  });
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

if (scenario === "refresh") {
  test("reads changed equipment on immediate return", async ({ page }) => {
    await checkRefresh(page);
  });
} else if (scenario === "invalidSpell") {
  test("rejects missing 2014 rather than substituting the installed 2024 spell", async ({
    page,
  }) => {
    const response = page.waitForResponse("**/api/character");
    await page.goto("/");
    const invalid = await response;
    expect(invalid.status()).toBe(500);
    expect(await invalid.json()).toEqual({ code: "character_invalid" });
    await expect(page.getByRole("alert")).toHaveText(
      "Der Charakterbogen enthält ungültige Daten.",
    );
    await expect(page.getByText("Sternenpfad")).toHaveCount(0);
  });
} else if (scenario === "Nera") {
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
    await page.goto("/");
    const { definitions, character } = await (await response).json();
    expect(
      definitions.filter((d: { type: string }) => d.type === "spell"),
    ).toHaveLength(2);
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
    await expect(page.getByRole("listitem")).toHaveCount(2);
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
    await expect(page.getByRole("listitem")).toHaveCount(2);
    await page.getByRole("button", { name: /Sternenpfad/ }).tap();
    await expect(spell).toHaveAttribute("aria-pressed", "false");
    await back.tap();
    await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
    expect(requests).toEqual(["GET /api/character", "GET /api/character"]);
  });
} else
  test("opens and reloads the overview for " + scenario, async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/character")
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
    await page.goto("/");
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
    await page.goto("/");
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
    await page.goto("/");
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
    test(`retries a failed first read via ${input}`, async ({ page }) => {
      await page.route(
        "**/api/character",
        (route) =>
          route.fulfill({ status: 503, json: { code: "source_unavailable" } }),
        { times: 1 },
      );
      await page.goto("/");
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
