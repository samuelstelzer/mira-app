import {
  expect,
  chromium,
  type Page,
  type BrowserContext,
} from "@playwright/test";
import { test } from "./chromiumProfile";

const endpoint = "/api/session";
const leave = (page: Page) =>
  page.getByRole("button", { name: "Diesen Browser abmelden" });
const locked = (page: Page) =>
  page.getByRole("heading", { name: "Browser gesperrt" });
const entry = (page: Page) => page.getByLabel("E-Mail-Adresse");
async function login(page: Page) {
  await entry(page).fill("Sam.a+Table@example.test");
  await page.locator("input[name=password]").fill("Café at the table ");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(leave(page)).toBeVisible();
}
async function state(context: BrowserContext) {
  const response = await context.request.get(endpoint);
  expect(response.status()).toBe(200);
  return response.json() as Promise<{
    authenticated: boolean;
    signOutId: string;
    remainingMs: number;
  }>;
}
async function seedWork(peer: Page, id: string) {
  await peer.evaluate(async (id) => {
    const prefix = "mira:personal:" + id + ":";
    for (const kind of ["draft", "queue", "note", "navigation", "cache"])
      localStorage.setItem(prefix + kind + ":peer", "protected fixture");
    const cache = await caches.open(prefix + "responses");
    await cache.put("/", new Response("private fixture"));
  }, id);
}
async function cleared(page: Page) {
  await expect(entry(page)).toBeVisible();
  expect(
    await page.evaluate(async () => [
      Object.keys(localStorage).filter((key) => key.startsWith("mira:")),
      (await caches.keys()).filter((key) => key.startsWith("mira:personal:")),
      history.state,
    ]),
  ).toEqual([[], [], null]);
}

test("cancels across tabs, then locks offline and signs out this browser alone", async ({
  page,
  browser,
}, info) => {
  const context = page.context();
  const phone = await browser.newPage({ locale: "de-DE" });
  await phone.goto("/sheet");
  await login(phone);
  await page.goto("/sheet");
  await login(page);
  const old = await browser.newContext({
    storageState: await context.storageState(),
  });
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await expect(leave(peer)).toBeVisible();
  const id = (await state(context)).signOutId;
  const reader = await context.newPage();
  await reader.goto("/#/catalogue");
  await expect(reader.getByRole("link", { name: /Mira/ })).toBeVisible();
  await seedWork(peer, id);
  await peer.evaluate(() =>
    history.replaceState({ draft: "fixture" }, "", "/#draft"),
  );
  await leave(page).press("Enter");
  const cancel = page.getByRole("button", { name: "Abbrechen" });
  await expect(cancel).toBeFocused();
  await page.screenshot({ path: info.outputPath("warning.png") });
  await cancel.press("Enter");
  await expect(leave(page)).toBeFocused();
  await expect(leave(peer)).toBeVisible();
  expect((await state(context)).authenticated).toBe(true);
  await leave(page).click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Trotzdem abmelden" }).click();
  for (const tab of [page, peer, reader]) {
    await expect(locked(tab)).toBeVisible();
    await expect(tab.getByRole("alert")).toContainText("weiterhin gültig");
    await expect(entry(tab)).toHaveCount(0);
  }
  expect(
    await peer.evaluate(
      (id) => localStorage.getItem("mira:personal:" + id + ":draft:peer"),
      id,
    ),
  ).toBe("protected fixture");
  expect((await state(old)).authenticated).toBe(true);
  await page.screenshot({ path: info.outputPath("pending.png") });
  await context.setOffline(false);
  await cleared(page);
  await cleared(peer);
  await cleared(reader);
  expect((await state(old)).authenticated).toBe(false);
  await phone.reload();
  await expect(leave(phone)).toBeVisible();
  await phone.close();
  await old.close();
});

test("keeps the sign-out lock and retries after following the home link offline", async ({
  page,
  context,
}) => {
  await page.goto("/sheet");
  await login(page);
  const original = await state(context);
  await context.setOffline(true);
  await leave(page).click();
  await expect(
    page.getByRole("button", { name: "Abmeldung erneut versuchen" }),
  ).toBeEnabled();
  await page.getByRole("link", { name: /Mira/ }).click();
  await expect(locked(page)).toBeVisible();
  const ended = page.waitForResponse(
    (r) => r.request().method() === "DELETE" && r.status() === 204,
  );
  await context.setOffline(false);
  expect((await ended).request().headers()["x-mira-sign-out"]).toBe(
    original.signOutId,
  );
  await cleared(page);
  expect((await state(context)).authenticated).toBe(false);
});

test("discards a late session read and rechecks on back navigation", async ({
  page,
}) => {
  await page.goto("/sheet");
  await login(page);
  const peer = await page.context().newPage();
  await peer.goto("/sheet");
  await expect(leave(peer)).toBeVisible();
  let release!: () => void;
  let received!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  const captured = new Promise<void>((resolve) => {
    received = resolve;
  });
  await peer.route(
    "**/api/session",
    async (route) => {
      const response = await route.fetch();
      received();
      await hold;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await peer.reload();
  await captured;
  const ended = page.waitForResponse(
    (r) => r.request().method() === "DELETE" && r.status() === 204,
  );
  await leave(page).click();
  await ended;
  release();
  await cleared(peer);
  await cleared(page);
  await login(page);
  await peer.reload();
  await expect(leave(peer)).toBeVisible();
  await peer.evaluate(() =>
    history.replaceState({ draft: "fixture" }, "", "/#draft"),
  );
  await peer.goto("about:blank");
  await leave(page).click();
  await cleared(page);
  await peer.goBack();
  await cleared(peer);
  expect(new URL(peer.url()).hash).toBe("");
});

test("locks every tab even when the remaining local storage is full", async ({
  page,
}) => {
  await page.goto("/sheet");
  await login(page);
  const peer = await page.context().newPage();
  await peer.goto("/sheet");
  await expect(leave(peer)).toBeVisible();
  await peer.evaluate(() => {
    let size = 1024 * 1024;
    while (size > 0) {
      try {
        localStorage.setItem("filler" + localStorage.length, "x".repeat(size));
      } catch {
        size = Math.floor(size / 2);
      }
    }
  });
  await page.context().setOffline(true);
  await leave(page).click();
  await expect(locked(peer)).toBeVisible();
  await expect(locked(page)).toBeVisible();
  await page.context().setOffline(false);
  await cleared(peer);
  await cleared(page);
});

test("blocks registration in an existing tab and on reload until sign-out is confirmed", async ({
  page,
}, info) => {
  await page.goto("/sheet");
  const register = page.getByRole("button", { name: "Registrieren" });
  await register.click();
  await entry(page).fill("Pending@example.test");
  const peer = await page.context().newPage();
  await peer.goto("/sheet");
  await login(peer);
  await peer.route("**/api/session", (route) =>
    route.request().method() === "DELETE" ? route.abort() : route.continue(),
  );
  await leave(peer).click();
  await expect(locked(page)).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
  await expect(entry(page)).toHaveCount(0);
  await expect(register).toHaveCount(0);
  const attempts: string[] = [];
  await page.route("**/api/**", (route) => {
    attempts.push(
      route.request().method() + " " + new URL(route.request().url()).pathname,
    );
    return route.abort();
  });
  await page.reload();
  const retry = page.getByRole("button", {
    name: "Abmeldung erneut versuchen",
  });
  await expect(retry).toBeEnabled();
  await expect(register).toHaveCount(0);
  await expect(entry(page)).toHaveCount(0);
  expect(attempts).toEqual(["DELETE /api/session"]);
  await page.screenshot({ path: info.outputPath("registration-locked.png") });
  await page.unroute("**/api/**");
  await retry.click();
  await cleared(page);
  await cleared(peer);
  await register.click();
  await expect(entry(page)).toHaveValue("");
  await entry(page).fill("Pending@example.test");
  await page.getByRole("button", { name: "Link anfordern" }).click();
  await expect(page.getByRole("status")).toContainText("Spam");
});

test("retries a lost acknowledgement and leaves a new session intact", async ({
  page,
  browser,
  baseURL,
}) => {
  const context = page.context();
  await page.goto("/sheet");
  await login(page);
  const old = await browser.newContext({
    storageState: await context.storageState(),
  });
  const id = (await state(context)).signOutId;
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await expect(leave(peer)).toBeVisible();
  await peer.close();
  await page.reload();
  await expect(leave(page)).toBeVisible();
  let requests = 0;
  await page.route("**/api/session", async (route) => {
    if (route.request().method() !== "DELETE") return route.continue();
    expect(route.request().headers()["x-mira-sign-out"]).toBe(id);
    if (++requests === 1) {
      expect((await route.fetch()).status()).toBe(204);
      return route.abort();
    }
    return route.continue();
  });
  await leave(page).tap();
  const retry = page.getByRole("button", {
    name: "Abmeldung erneut versuchen",
  });
  await expect(retry).toBeEnabled();
  expect((await state(old)).authenticated).toBe(false);
  await retry.press("Enter");
  await cleared(page);
  expect(requests).toBe(2);
  await login(page);
  const current = await state(context);
  expect(current.signOutId).not.toBe(id);
  const delayed = await page.request.delete(endpoint, {
    headers: {
      Origin: String(baseURL),
      "X-Mira-Request": "sign-out",
      "X-Mira-Sign-Out": id,
    },
  });
  expect(delayed.status()).toBe(204);
  const after = await state(context);
  expect(after.remainingMs).toBeGreaterThan(0);
  expect(after.remainingMs).toBeLessThanOrEqual(current.remainingMs);
  expect(after).toEqual({ ...current, remainingMs: after.remainingMs });
  await page.reload();
  await expect(leave(page)).toBeVisible();
  await old.close();
});

test("keeps the lock across persistent restarts until online startup", async ({
  browser,
  baseURL,
  profileDirectory,
}, info) => {
  const open = () =>
    chromium.launchPersistentContext(profileDirectory, {
      baseURL,
      locale: "de-DE",
      hasTouch: true,
      viewport: { width: 320, height: 800 },
      reducedMotion: "reduce",
    });
  let profile = await open();
  try {
    let page = await profile.newPage();
    await page.goto("/sheet");
    await login(page);
    const old = await browser.newContext({
      storageState: await profile.storageState(),
    });
    const id = (await state(profile)).signOutId;
    await seedWork(page, id);
    await page.getByRole("switch").tap();
    await page.getByRole("button", { name: "English" }).tap();
    await page.getByRole("button", { name: "Sign out on this browser" }).tap();
    await page.screenshot({
      path: info.outputPath("mobile.png"),
      fullPage: true,
    });
    await profile.setOffline(true);
    await page.getByRole("button", { name: "Sign out anyway" }).tap();
    await expect(
      page.getByRole("button", { name: "Retry sign-out" }),
    ).toBeEnabled();
    expect((await state(old)).authenticated).toBe(true);
    // Closing a persistent Chromium context can lift offline emulation while
    // the page still listens for reconnection. Keep it offline until it exits.
    await page.close();
    await profile.close();
    expect((await state(old)).authenticated).toBe(true);
    profile = await open();
    page = await profile.newPage();
    const attempts: string[] = [];
    await page.route("**/api/session", (route) => {
      attempts.push(route.request().method());
      return route.abort();
    });
    await page.goto("/");
    await expect(locked(page)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Abmeldung erneut versuchen" }),
    ).toBeEnabled();
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Abmeldung erneut versuchen" }),
    ).toBeEnabled();
    expect(attempts).toEqual(["DELETE", "DELETE"]);
    expect((await state(old)).authenticated).toBe(true);
    await profile.close();
    profile = await open();
    page = await profile.newPage();
    const calls: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith(endpoint)) calls.push(r.method());
    });
    await page.goto("/");
    await cleared(page);
    expect(calls).toEqual(["DELETE", "GET"]);
    expect((await state(old)).authenticated).toBe(false);
    await old.close();
  } finally {
    await profile.close();
  }
});
