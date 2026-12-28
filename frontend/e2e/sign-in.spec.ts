import { test, expect, type Page } from "@playwright/test";

const sam = "Sam.a+Table@EXAMPLE.test";
const password = "Cafe\u0301 at the table ";
const path = "/api/session";
async function enter(page: Page, email = sam, secret = password) {
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill(secret);
}
async function denySheet(page: Page) {
  const result = await page.request.get("/api/character");
  expect(result.status()).toBe(401);
  expect(await result.text()).not.toContain("Thalwind");
}
async function confirmed(page: Page) {
  await expect(
    page.getByRole("heading", { name: "Noch keine Figur" }),
  ).toBeVisible();
  await expect(page.getByText("Mira Thalwind")).toHaveCount(0);
}

test("keyboard and touch sign in with exact credentials across tabs and devices", async ({
  page,
  browser,
}, testInfo) => {
  const phone = await browser.newContext({
    locale: "de-DE",
    hasTouch: true,
    viewport: { width: 360, height: 740 },
  });
  const mobile = await phone.newPage();
  const peer = await page.context().newPage();
  await page.goto("/sheet");
  await denySheet(page);
  await peer.goto("/sheet");
  await mobile.goto("/sheet");
  await expect(peer.getByLabel("E-Mail-Adresse")).toBeVisible();
  const input = page.locator("input[name=password]");
  await expect(input).toHaveAttribute("autocomplete", "current-password");
  await expect(page.getByLabel("E-Mail-Adresse")).toHaveAttribute(
    "autocomplete",
    "username",
  );
  await page.screenshot({ path: testInfo.outputPath("entry.png") });
  await mobile.getByRole("switch").tap();
  await mobile.getByRole("button", { name: "English" }).tap();
  await expect(mobile.getByLabel("Email address")).toBeVisible();
  await mobile.screenshot({ path: testInfo.outputPath("mobile.png") });
  await mobile.getByRole("button", { name: "Deutsch" }).tap();
  await enter(page, sam, password.trimEnd());
  await input.press("Enter");
  await expect(page.getByRole("alert")).toContainText("falsch");
  await expect(input).toHaveValue("");
  await page.screenshot({ path: testInfo.outputPath("invalid.png") });
  await enter(page);
  await input.press("Enter");
  await confirmed(page);
  await page.screenshot({ path: testInfo.outputPath("confirmed.png") });
  await mobile.setViewportSize({ width: 320, height: 780 });
  await denySheet(page);
  await peer.reload();
  await confirmed(peer);
  await enter(mobile);
  await mobile.getByRole("button", { name: "Anmelden" }).tap();
  await confirmed(mobile);
  await mobile.screenshot({ path: testInfo.outputPath("empty.png") });
  const desktopCookie = (await page.context().cookies()).find(
    (c) => c.name === "__Host-mira-session",
  );
  expect(desktopCookie).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "Strict",
  });
  expect(
    (await phone.cookies()).some(
      (c) =>
        c.name === "__Host-mira-session" && c.value !== desktopCookie?.value,
    ),
  ).toBe(true);
  const confirmedSession = await (await page.request.get(path)).json();
  expect(confirmedSession.signOutId).toMatch(/^[a-f0-9]{64}$/);
  expect(
    await page.evaluate(() => [
      document.cookie,
      Object.keys(localStorage).sort(),
      localStorage.getItem("mira:access"),
      /^ready:[a-f0-9-]{36}\.+$/.test(
        localStorage.getItem("mira:sign-out") ?? "",
      ),
      JSON.stringify(sessionStorage),
      location.search,
    ]),
  ).toEqual([
    "",
    ["mira:access", "mira:sign-out"],
    confirmedSession.signOutId,
    true,
    "{}",
    "",
  ]);
  await phone.close();
});

test("rechecks a lost success and retries an unavailable session check", async ({
  page,
}, testInfo) => {
  let sent = 0;
  let unavailable = false;
  await page.route("**/api/session", async (route) => {
    if (route.request().method() === "POST") {
      sent++;
      const committed = await route.fetch();
      expect(committed.status()).toBe(200);
      unavailable = true;
      return route.abort();
    }
    if (unavailable)
      return route.fulfill({ status: 503, json: { code: "unavailable" } });
    return route.continue();
  });
  await page.goto("/sheet");
  await enter(page, sam);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(
    page.getByRole("button", { name: "Erneut versuchen" }),
  ).toBeVisible();
  await expect(page.getByText(/falsch|Thalwind/)).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("unavailable.png") });
  unavailable = false;
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await confirmed(page);
  expect(sent).toBe(1);
});

test("matches public failures and blocks a sixth attempt on another device", async ({
  page,
  browser,
}, testInfo) => {
  await page.goto("/sheet");
  const addresses = [
    "Suspended@example.test",
    "nobody@example.test",
    "sam.a+Table@example.test",
    ...Array<string>(5).fill("Jo@example.test"),
  ];
  for (const [index, email] of addresses.entries()) {
    await enter(
      page,
      email,
      email === "Jo@example.test" ? "wrong password" : password,
    );
    const response = page.waitForResponse(
      (r) => r.url().endsWith(path) && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Anmelden" }).click();
    const result = await response;
    if (index === addresses.length - 1) {
      expect(result.status()).toBe(429);
      expect((await result.json()).retryAfterSeconds).toBe(900);
      break;
    }
    expect(result.status()).toBe(401);
    expect(await result.json()).toEqual({ code: "invalid_credentials" });
    await expect(page.getByRole("alert")).toContainText("falsch");
  }
  await expect(page.getByText(/Anmeldung pausiert/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("paused.png") });
  const phone = await browser.newPage({ locale: "de-DE" });
  await phone.goto("/sheet");
  await enter(phone, "Jo@example.test");
  await phone.getByRole("button", { name: "Anmelden" }).click();
  await expect(phone.getByText(/Anmeldung pausiert/)).toBeVisible();
  await phone.close();
});
