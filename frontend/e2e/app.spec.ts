import { test, expect, type Page } from "@playwright/test";
import { checkPresentation } from "./presentation";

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

test("Q10 · " + scenario + " öffnen und neu laden", async ({ page }) => {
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
    await mode.press("Space");
    await checkPresentation(page);
  }
  if (scenario === "T14") await checkImages(page, "app-");
  expect(requests).toEqual(["GET /api/character"]);
  await page.reload();
  await checkOverview(page, scenario);
  if (scenario === "T14") await checkImages(page, "app-reload-");
  expect(requests).toEqual(["GET /api/character", "GET /api/character"]);
});
