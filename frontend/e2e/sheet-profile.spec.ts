import { test, expect, type Page } from "@playwright/test";

const path = "/api/account-profile";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const sam = ["Sam", "Keine Rolle ausgewählt"];
async function login(page: Page, account = "Sam") {
  await page.goto("/");
  await page.getByLabel("E-Mail-Adresse").fill(account + "@example.test");
  await page.locator("input[name=password]").fill("Café at the table ");
  await button(page, "Anmelden").click();
  await expect(button(page, "Kontoprofil")).toBeVisible();
}
async function view(page: Page) {
  await button(page, "Kontoprofil").click();
  await expect(page.getByRole("definition")).toHaveText(sam);
}
async function visibility(page: Page, hidden: boolean) {
  await page.evaluate((value) => {
    Object.defineProperty(document, "hidden", { value, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}
async function session(page: Page): Promise<string> {
  return (await (await page.request.get("/api/session")).json()).signOutId;
}

test("returns to the same point on Nera's sheet by touch and keyboard", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 610 });
  await login(page);
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  await page.getByRole("switch").tap();
  await button(page, "English").tap();
  const entry = button(page, "Account profile");
  await entry.scrollIntoViewIfNeeded();
  const position = await page.evaluate(() => scrollY);
  expect(position).toBeGreaterThan(0);
  await page.screenshot({ path: info.outputPath("entry.png") });
  const response = page.waitForResponse((r) => r.url().endsWith(path));
  await entry.tap();
  expect(await (await response).json()).toEqual({
    displayName: "Sam",
    player: false,
    dungeonMaster: false,
  });
  await expect(page.getByRole("definition")).toHaveText([
    "Sam",
    "No role selected",
  ]);
  await expect(page.getByRole("heading", { name: "Nera" })).toBeHidden();
  await page.screenshot({ path: info.outputPath("phone.png") });
  await button(page, "Back").tap();
  await expect(entry).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(position);
  await entry.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Account profile" }),
  ).toBeFocused();
  await button(page, "Deutsch").tap();
  await expect(page.getByRole("definition")).toHaveText(sam);
  await button(page, "Zurück").press("Enter");
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
});

test("rejects foreign, missing and stale targets without returning account data", async ({
  page,
}) => {
  expect((await page.request.get(path)).status()).toBe(401);
  await login(page, "Jo");
  const headers = { "X-Mira-Session": await session(page) };
  for (const id of ["Sam", "unknown"]) {
    for (const result of [
      await page.request.get(path + "/" + id, { headers }),
      await page.request.get(path + "?account=" + id, { headers }),
      await page.request.get(path, {
        headers: { ...headers, "X-Mira-Account": id },
      }),
    ]) {
      expect(result.status()).toBe(404);
      expect(await result.json()).toEqual({ code: "not_found" });
      expect(result.headers()["x-mira-remaining-ms"]).toBeUndefined();
    }
  }
  const wrong = await page.request.get(path, {
    headers: { "X-Mira-Session": "f".repeat(64) },
  });
  expect(wrong.status()).toBe(401);
  expect(await wrong.json()).toEqual({ code: "session_changed" });
  await button(page, "Kontoprofil").click();
  await expect(page.getByRole("definition")).toHaveText([
    "Jo",
    "Spieler und Spielleitung",
  ]);
});

test("covers both tabs at the known offline deadline", async ({
  page,
  context,
}) => {
  await page.clock.install();
  await login(page);
  const peer = await context.newPage();
  await peer.goto("/");
  await view(page);
  await view(peer);
  await context.setOffline(true);
  await page.clock.fastForward(14400001);
  for (const tab of [page, peer]) {
    await expect(
      tab.getByRole("heading", { name: "Sitzung beendet" }),
    ).toBeVisible();
    await expect(tab.locator("body")).not.toContainText(/Sam|Nera/);
  }
});

test("refreshes a sleeping profile only after session verification", async ({
  page,
}) => {
  await login(page);
  await view(page);
  await visibility(page, true);
  await expect(page.getByRole("definition")).toHaveCount(0);
  await page.route("**/api/account-profile", (route) => route.abort(), {
    times: 1,
  });
  const checked = page.waitForResponse((r) => r.url().endsWith("/api/session"));
  await visibility(page, false);
  expect((await checked).status()).toBe(200);
  await expect(page.getByRole("alert")).toContainText("nicht laden");
  await expect(page.getByRole("definition")).toHaveCount(0);
  await button(page, "Erneut versuchen").click();
  await expect(page.getByRole("definition")).toHaveText(sam);
});

test("locks on a rejected retry and clears the peer profile", async ({
  page,
  context,
  baseURL,
}) => {
  await login(page);
  const peer = await context.newPage();
  await peer.goto("/");
  await view(peer);
  await page.route("**/api/account-profile", (route) => route.abort(), {
    times: 1,
  });
  await button(page, "Kontoprofil").click();
  await expect(page.getByRole("alert")).toContainText("nicht laden");
  const revoked = await page.request.delete("/api/session", {
    headers: {
      origin: String(baseURL),
      "X-Mira-Request": "sign-out",
      "X-Mira-Sign-Out": await session(page),
    },
  });
  expect(revoked.status()).toBe(204);
  await button(page, "Erneut versuchen").click();
  for (const tab of [page, peer]) {
    await expect(
      tab.getByRole("heading", { name: "Sitzung beendet" }),
    ).toBeVisible();
    await expect(tab.locator("body")).not.toContainText(/Sam|Nera/);
  }
});

function barrier() {
  let resolve!: () => void;
  const promise = new Promise<void>((release) => {
    resolve = release;
  });
  return { promise, resolve };
}
test("discards a superseded response without revoking the active session", async ({
  page,
}) => {
  await login(page);
  await page.route(
    "**/api/account-profile",
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), "x-mira-remaining-ms": "1" },
      });
    },
    { times: 1 },
  );
  await button(page, "Kontoprofil").click();
  await expect(page.getByRole("alert")).toContainText("nicht laden");
  await expect(page.getByRole("definition")).toHaveCount(0);
  await button(page, "Erneut versuchen").click();
  await expect(page.getByRole("definition")).toHaveText(sam);
});
test("discards a delayed profile across sign-out, account change and back navigation", async ({
  page,
  context,
}) => {
  await login(page);
  await view(page);
  const peer = await context.newPage();
  await peer.goto("/");
  const gate = barrier();
  const ready = barrier();
  const done = barrier();
  await peer.route(
    "**/api/account-profile",
    async (route) => {
      const response = await route.fetch();
      ready.resolve();
      await gate.promise;
      await route.fulfill({ response });
      done.resolve();
    },
    { times: 1 },
  );
  await button(peer, "Kontoprofil").click();
  await ready.promise;
  await button(page, "Diesen Browser abmelden").click();
  await expect(peer.getByLabel("E-Mail-Adresse")).toBeVisible();
  await expect(page.getByRole("definition")).toHaveCount(0);
  await peer.getByLabel("E-Mail-Adresse").fill("Jo@example.test");
  await peer.locator("input[name=password]").fill("Café at the table ");
  await button(peer, "Anmelden").click();
  await button(peer, "Kontoprofil").click();
  const jo = ["Jo", "Spieler und Spielleitung"];
  await expect(peer.getByRole("definition")).toHaveText(jo);
  gate.resolve();
  await done.promise;
  await expect(peer.getByRole("definition")).toHaveText(jo);
  await page.goto("about:blank");
  await page.goBack();
  await expect(button(page, "Kontoprofil")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/Sam|Nera/);
});
