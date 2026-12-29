import { test, expect, type Page } from "@playwright/test";
import { checkPresentation } from "./presentation";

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
        "Spielstand konnte nicht geladen werden.",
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
