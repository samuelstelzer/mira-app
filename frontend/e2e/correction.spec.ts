import { test, expect, type Page } from "@playwright/test";
import { at, hour, sql } from "./session-fixture";
import { checkCorrection } from "./check-correction";
const account = "Sam.a+Table@example.test";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const dex = (page: Page) =>
  page.getByRole("textbox", { name: "Geschicklichkeit" });
const correct = (page: Page) => button(page, "Korrektur speichern");
const owner = "(SELECT id FROM app.original_sheet)";
const sheet = () =>
  sql(
    "SELECT name,revision,data->'baseAbilities'->>'dexterity' FROM app.characters WHERE id=" +
      owner,
  );
const unrelated = () =>
  sql(
    "SELECT id,owner_id,rule_context_id,data-'baseAbilities' FROM app.characters WHERE id=" +
      owner +
      "; SELECT to_jsonb(i),xmin FROM app.items i ORDER BY id",
  );
async function login(
  page: Page,
  email = account,
  password = "Café at the table ",
) {
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill(password);
  await button(page, "Anmelden").click();
}
async function open(page: Page) {
  await page.goto("/sheet");
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Mira Thalwind" }),
  ).toBeVisible();
}
async function change(page: Page, value = "11") {
  await button(page, "Grundwerte korrigieren").click();
  await dex(page).fill(value);
  await expect(correct(page)).toBeEnabled();
}
test.beforeEach(() => {
  at(0);
  sql(
    "UPDATE app.characters c SET data=o.data,name=o.name,owner_id=o.owner_id FROM app.original_sheet o WHERE o.id=c.id",
  );
});
test("corrects one base on the same sheet and preserves independent contributions", async ({
  page,
  browser,
}, info) => {
  await open(page);
  const before = sheet(),
    rest = unrelated();
  await change(page);
  const preview = page.locator(".effect");
  await expect(preview).toContainText("Initiative +2");
  await expect(preview).toContainText("Rüstungsklasse 15");
  await expect(
    preview.locator(".line").filter({ hasText: "Geschicklichkeit" }),
  ).toContainText(/11.*\+2 Hintergrund.*\+1 Stufe 4.*14/);
  await expect(
    preview.locator(".line").filter({ hasText: "Weisheit" }),
  ).toContainText(/15$/);
  expect(sheet()).toBe(before);
  await checkCorrection(page, info, "scores");
  await page.route("**/api/character", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    const headers = route.request().headers();
    for (const reference of [
      String(process.env.MIRA_TEST_TARGET),
      "e".repeat(64),
    ]) {
      const missing = await route.fetch({
        headers: { ...headers, "x-mira-character": reference },
      });
      expect(missing.status()).toBe(404);
      expect(await missing.json()).toEqual({ code: "character_missing" });
    }
    const first = await route.fetch();
    expect(first.status()).toBe(204);
    expect((await route.fetch()).status()).toBe(204);
    await route.fulfill({ response: first });
  });
  await correct(page).tap();
  await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
  expect(sheet()).toBe(
    "Mira Thalwind|" + (Number(before.split("|")[1]) + 1) + "|11",
  );
  expect(unrelated()).toBe(rest);
  const peer = await browser.newPage({ locale: "de-DE" });
  try {
    await open(peer);
    await button(peer, "Grundwerte korrigieren").click();
    await expect(dex(peer)).toHaveValue("11");
  } finally {
    await peer.close();
  }
});
test("blocks a stale correction and follows a rename only on its original target", async ({
  page,
}) => {
  await open(page);
  await change(page);
  sql(
    "UPDATE app.characters SET name='Aster',revision=revision+1 WHERE id=" +
      owner,
  );
  const before = sheet();
  await correct(page).click();
  await expect(
    page.getByText(/gespeicherte Bogen hat sich geändert/),
  ).toBeVisible();
  await expect(dex(page)).toHaveValue("11");
  await expect(correct(page)).toBeDisabled();
  await expect(page.getByRole("heading", { name: "Aster" })).toBeVisible();
  await button(page, "Entwurf verwerfen").click();
  expect(sheet()).toBe(before);
});
test("withdraws a rejected preview, keeps the draft offline and waits for a new read", async ({
  page,
  context,
}) => {
  await open(page);
  await change(page);
  const before = sheet();
  await page.route(
    "**/api/character",
    async (route) => {
      const input = route.request().postDataJSON();
      const response = await route.fetch({
        postData: {
          ...input,
          change: { kind: "scores", baseAbilities: { dexterity: 11 } },
        },
      });
      expect(response.status()).toBe(422);
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await correct(page).click();
  await expect(page.getByText(/Korrektur abgelehnt/)).toBeVisible();
  await expect(page.locator(".effect")).toHaveCount(0);
  await expect(dex(page)).toHaveValue("11");
  await context.setOffline(true);
  await dex(page).fill("12");
  await expect(correct(page)).toBeDisabled();
  await expect(
    page.getByRole("heading", { name: "Mira Thalwind" }),
  ).toBeVisible();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/character",
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  const read = page.waitForRequest("**/api/character");
  await context.setOffline(false);
  await read;
  await expect(correct(page)).toBeDisabled();
  release();
  await expect(correct(page)).toBeEnabled();
  expect(sheet()).toBe(before);
});
test("restores only after authenticated return and successful refresh", async ({
  page,
}) => {
  await page.clock.install();
  await open(page);
  await change(page);
  await page.reload();
  await expect(dex(page)).toHaveValue("11");
  at(4);
  await page.clock.fastForward(4 * hour);
  await expect(dex(page)).toHaveCount(0);
  await button(page, "Zur Anmeldung").click();
  await login(page, account, "wrong");
  await expect(page.getByRole("alert")).toContainText("falsch");
  await expect(dex(page)).toHaveCount(0);
  await page.route("**/api/character", (route) => route.abort(), { times: 1 });
  await login(page);
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(dex(page)).toHaveCount(0);
  await button(page, "Erneut versuchen").click();
  await expect(dex(page)).toHaveValue("11");
});
test("drops the protected input when ownership is revoked", async ({
  page,
}) => {
  await open(page);
  await change(page);
  const stored = () =>
    page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.includes(":correction:")),
    );
  await expect.poll(stored).toBe(true);
  sql(
    "UPDATE app.characters SET owner_id=(SELECT id FROM app.accounts WHERE email='Many@example.test') WHERE id=" +
      owner,
  );
  await correct(page).click();
  await expect(
    page.getByRole("heading", { name: "Figur nicht verfügbar" }),
  ).toBeVisible();
  await expect(dex(page)).toHaveCount(0);
  await expect.poll(stored).toBe(false);
});

test("ignores a delayed confirmation after switching accounts", async ({
  page,
}) => {
  await page.clock.install();
  await open(page);
  await change(page);
  let release!: () => void, ready!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const received = new Promise<void>((r) => (ready = r));
  await page.route(
    "**/api/character",
    async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(204);
      ready();
      await gate;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await correct(page).click();
  await received;
  at(4);
  await page.clock.fastForward(4 * hour);
  await button(page, "Zur Anmeldung").click();
  await login(page, "Jo@example.test");
  await expect(page.getByText("Sora", { exact: true })).toBeVisible();
  release();
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).some((k) => k.includes(":correction:")),
      ),
    )
    .toBe(false);
  await expect(dex(page)).toHaveCount(0);
  await expect(page.getByText("Änderung gespeichert.")).toHaveCount(0);
  await expect(page.getByText("Sora", { exact: true })).toBeVisible();
});

test("reconciles one concurrent operation after losing the response", async ({
  page,
}) => {
  await open(page);
  await change(page);
  const before = Number(sheet().split("|")[1]);
  const attempts: string[] = [];
  await page.route("**/api/character", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    attempts.push(route.request().postDataJSON().operation);
    if (attempts.length === 1) {
      const results = await Promise.all([route.fetch(), route.fetch()]);
      expect(results.map((r) => r.status())).toContain(204);
      return route.abort();
    }
    await route.continue();
  });
  await correct(page).click();
  await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
  await button(page, "Stand prüfen").click();
  await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
  expect(attempts).toEqual([attempts[0], attempts[0]]);
  expect(sheet()).toBe("Mira Thalwind|" + (before + 1) + "|11");
});
