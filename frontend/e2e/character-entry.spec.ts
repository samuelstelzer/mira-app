import { test, expect, type Page } from "@playwright/test";
import { at, hour, sql } from "./session-fixture";
import { checkCharacterEntry } from "./character-entry";
import { visibility } from "./visibility";

const owner = "Empty@example.test";
const other = "Second@example.test";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const start = (page: Page) => button(page, "Figur erfassen");
const name = (page: Page) => page.getByLabel("Name der Figur");
async function login(page: Page, account = owner) {
  await page.getByLabel("E-Mail-Adresse").fill(account);
  await page.locator("input[name=password]").fill("Café at the table ");
  await button(page, "Anmelden").click();
}
async function draft(page: Page, value: string) {
  await start(page).click();
  await name(page).fill(value);
  await page.getByLabel("Stärke").fill("13");
}
test.beforeEach(async ({ page }) => {
  at(0);
  await page.clock.install();
  await page.goto("/sheet");
});
test("leaves all character and rule context rows unchanged after discard and sign-in", async ({
  page,
}, info) => {
  const snapshot = process.env.MIRA_TEST_SNAPSHOT;
  if (!snapshot) throw Error("Missing isolated snapshot");
  const before = sql(snapshot);
  const unexpected: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (
      r.method() !== "GET" &&
      !["/api/session", "/api/session/activity"].includes(path)
    )
      unexpected.push(path);
  });
  await login(page);
  await checkCharacterEntry(page, info);
  await button(page, "Diesen Browser abmelden").click();
  await login(page);
  await expect(start(page)).toBeVisible();
  await page.reload();
  await expect(start(page)).toBeVisible();
  expect(unexpected).toEqual([]);
  expect(sql(snapshot)).toBe(before);
});
for (const failure of ["network", "invalid"]) {
  test("requires a fresh empty response after " + failure, async ({ page }) => {
    await page.route(
      "**/api/character",
      (route) =>
        failure === "network"
          ? route.abort()
          : route.fulfill({ status: 200, json: {} }),
      { times: 1 },
    );
    await login(page);
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(start(page)).toHaveCount(0);
    await button(page, "Erneut versuchen").click();
    await expect(start(page)).toBeVisible();
  });
}
test("warns before signing out from another tab and preserves input on cancel", async ({
  page,
  context,
}) => {
  await login(page);
  await draft(page, "Aster");
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await expect(start(peer)).toBeVisible();
  expect(await peer.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "Aster",
  );
  await button(peer, "Diesen Browser abmelden").click();
  await button(peer, "Abbrechen").click();
  await expect(name(page)).toHaveValue("Aster");
  await button(page, "Diesen Browser abmelden").click();
  await button(page, "Abbrechen").click();
  await expect(name(page)).toHaveValue("Aster");
  await button(peer, "Diesen Browser abmelden").click();
  await button(peer, "Trotzdem abmelden").click();
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  await login(page);
  await expect(start(page)).toBeVisible();
  await start(page).click();
  await expect(name(page)).toHaveValue("");
});
test("keeps the draft editable after cancelling sign-out while offline", async ({
  page,
  context,
}) => {
  await login(page);
  await draft(page, "Aster");
  await context.setOffline(true);
  await button(page, "Diesen Browser abmelden").click();
  await button(page, "Abbrechen").click();
  await expect(name(page)).toHaveValue("Aster");
  await name(page).fill("Aster II");
  await expect(name(page)).toHaveValue("Aster II");
  await expect(page.getByLabel("Stärke")).toHaveValue("13");
});
test("protects both drafts offline and restores each only after the same account and a fresh empty response", async ({
  page,
  context,
}) => {
  await login(page);
  await draft(page, "Aster");
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await draft(peer, "Birke");
  await context.setOffline(true);
  await name(page).fill("Aster II");
  at(4);
  await page.clock.fastForward(4 * hour);
  for (const tab of [page, peer]) {
    await expect(button(tab, "Zur Anmeldung")).toBeVisible();
    await expect(name(tab)).toHaveCount(0);
  }
  await context.setOffline(false);
  await page.route(
    "**/api/character",
    (route) => route.fulfill({ status: 200, json: {} }),
    { times: 1 },
  );
  await login(page);
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(name(page)).toHaveCount(0);
  await button(page, "Erneut versuchen").click();
  await expect(name(page)).toHaveValue("Aster II");
  await expect(page.getByLabel("Stärke")).toHaveValue("13");
  await button(page, "Entwurf verwerfen").click();
  await button(page, "Diesen Browser abmelden").click();
  await button(page, "Abbrechen").click();
  await visibility(peer, true);
  await visibility(peer, false);
  await expect(name(peer)).toHaveValue("Birke");
});
for (const warnFirst of [true, false]) {
  test(
    "rechecks a stale sign-out after a peer resumes an expired draft, prior warning " +
      warnFirst,
    async ({ page, context }) => {
      await login(page);
      await draft(page, "Aster");
      const peer = await context.newPage();
      await peer.goto("/sheet");
      await expect(start(peer)).toBeVisible();
      if (warnFirst) {
        await button(peer, "Diesen Browser abmelden").click();
        await expect(button(peer, "Trotzdem abmelden")).toBeVisible();
      }
      at(4);
      await page.clock.fastForward(4 * hour);
      await button(page, "Zur Anmeldung").click();
      await login(page);
      await expect(name(page)).toHaveValue("Aster");
      await button(
        peer,
        warnFirst ? "Trotzdem abmelden" : "Diesen Browser abmelden",
      ).click();
      await expect(start(peer)).toBeVisible();
      await expect(name(page)).toHaveValue("Aster");
      await button(peer, "Diesen Browser abmelden").click();
      await expect(button(peer, "Trotzdem abmelden")).toBeVisible();
    },
  );
}
test("never exposes an expired draft to a different empty account or a late read", async ({
  page,
  context,
}) => {
  await login(page);
  await draft(page, "Aster");
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await expect(start(peer)).toBeVisible();
  let received!: () => void, release!: () => void, settled!: () => void;
  const ready = new Promise<void>((resolve) => {
    received = resolve;
  });
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const done = new Promise<void>((resolve) => {
    settled = resolve;
  });
  await page.route(
    "**/api/character",
    async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(204);
      received();
      await gate;
      await route.fulfill({ response });
      settled();
    },
    { times: 1 },
  );
  await visibility(page, true);
  await visibility(page, false);
  await ready;
  at(4);
  await page.clock.fastForward(4 * hour);
  await button(peer, "Zur Anmeldung").click();
  await login(peer, other);
  await expect(start(peer)).toBeVisible();
  release();
  await done;
  await expect(name(page)).toHaveCount(0);
  await visibility(page, true);
  await visibility(page, false);
  await start(page).click();
  await expect(name(page)).toHaveValue("");
  await page.goto("about:blank");
  await page.goBack();
  await start(page).click();
  await expect(name(page)).toHaveValue("");
});
