import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
const path = "/api/registration-links";
test("requests one confidential registration link with keyboard and touch", async ({
  page,
  browser,
}, info) => {
  const directory = process.env.MIRA_TEST_MAILBOX;
  if (!directory) throw Error("Missing isolated mailbox");
  await page.goto("/#register=synthetic-marker");
  await expect(page).toHaveURL("/");
  const register = page.getByRole("button", { name: "Neuen Link anfordern" });
  await register.press("Enter");
  const email = page.getByLabel("E-Mail-Adresse");
  await expect(email).toBeFocused();
  await expect(page.locator("input[type=password]")).toHaveCount(0);
  await email.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Gib deine");
  await email.fill("Sam@example.test,Jo@example.test");
  await email.press("Enter");
  await expect(page.getByRole("alert")).toContainText("genau eine");
  await expect(email).toBeFocused();
  await page.screenshot({
    path: info.outputPath("invalid.png"),
    fullPage: true,
  });
  for (const address of [
    "sam@example.test",
    "Jo@example.test",
    "Suspended@example.test",
    " Sam@EXAMPLE.test ",
    "Sam@example.test",
  ]) {
    await email.fill(address);
    const response = page.waitForResponse((r) => r.url().endsWith(path));
    await email.press("Enter");
    const result = await response;
    expect(result.status()).toBe(202);
    expect(await result.json()).toEqual({ accepted: true });
    await expect(page.getByRole("status")).toContainText("Spam");
  }
  await expect
    .poll(
      async () =>
        (await readdir(directory)).filter((f) => f.endsWith(".json")).length,
    )
    .toBe(1);
  const [file] = await readdir(directory);
  if (!file) throw Error("No mail");
  const message = JSON.parse(await readFile(join(directory, file), "utf8"));
  expect(message.to).toBe("Sam@example.test");
  expect(
    /^Öffne.*\nhttps:\/\/127\.0\.0\.1:14173\/#register=[a-f0-9]{64}\n/.test(
      message.body,
    ),
  ).toBe(true);
  expect(message.body.includes("Ignoriere")).toBe(true);
  await page.screenshot({
    path: info.outputPath("accepted.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.getByRole("switch").tap();
  await page.getByRole("button", { name: "English" }).tap();
  await expect(page.getByRole("status")).toContainText("eligible");
  await page.screenshot({
    path: info.outputPath("mobile.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Back to sign in" }).tap();
  await expect(page.getByLabel("Email address")).toBeFocused();
  expect(
    await page.evaluate(() => [
      location.hash,
      document.cookie,
      JSON.stringify(localStorage),
      JSON.stringify(sessionStorage),
    ]),
  ).toEqual(["", "", "{}", "{}"]);
  const fragment = message.body.match(/#register=[a-f0-9]{64}/)?.[0];
  if (!fragment) throw Error("Missing synthetic fragment");
  await openMail(page, fragment);
  await page.reload();
  await expect(page.getByText("Sam@example.test")).toBeVisible();
  const phone = await browser.newPage({
    locale: "de-DE",
    viewport: { width: 320, height: 780 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  try {
    await openMail(phone, fragment);
    await corrections(phone, info);
    await pendingSignOut(page, fragment, info);
  } finally {
    await phone.close();
  }
});
async function openMail(page: Page, fragment: string) {
  // Exercise loopback without printing the mail secret in a navigation step.
  await page.goto("about:blank");
  await page.evaluate(
    (hash) => location.replace("http://127.0.0.1:14173/" + hash),
    fragment,
  );
  await expect(page.getByText("Sam@example.test")).toBeVisible();
  expect(
    await page.evaluate(
      (hash) =>
        !JSON.stringify([
          history.state,
          location.href,
          document.cookie,
          localStorage,
          sessionStorage,
        ]).includes(hash.slice(10)),
      fragment,
    ),
  ).toBe(true);
  await expect(page.locator("input[type=email]")).toHaveCount(0);
}
async function corrections(page: Page, info: TestInfo) {
  const name = page.getByLabel("Anzeigename");
  const password = page.getByLabel("Passwort", { exact: true });
  await expect(name).toBeFocused();
  await expect(password).toHaveAttribute("autocomplete", "new-password");
  await expect(page.getByText(/8 bis 128/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("form.png"), fullPage: true });
  await name.fill("  ");
  await password.fill("Password1!");
  await password.press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(2);
  await expect(name).toBeFocused();
  await page.screenshot({
    path: info.outputPath("errors.png"),
    fullPage: true,
  });
  await name.fill("x".repeat(9000));
  await password.press("Enter");
  await expect(page.getByRole("alert")).toContainText("1 bis 64");
  await name.fill(" ".repeat(9000) + "Éloïse  Weiß ");
  for (const length of [7, 129, 9000]) {
    await password.fill("🌙".repeat(length));
    await password.press("Enter");
    await expect(page.getByRole("alert")).toContainText("8 bis 128");
    await expect(password).toBeFocused();
  }
  for (const value of ["zephyric", "e\u0301".repeat(128)]) {
    await password.fill(value);
    await page.getByRole("button", { name: "Eingaben prüfen" }).tap();
    await expect(page.getByRole("status")).toContainText("Kein Konto");
  }
  // Copy a synthetic phrase in the headless browser and exercise native paste.
  const phrase = "  Moon Light  ";
  await name.fill(phrase);
  await name.selectText();
  await name.press("ControlOrMeta+c");
  await name.fill(" Éloïse  Weiß ");
  await password.selectText();
  await password.press("ControlOrMeta+v");
  expect((await password.inputValue()) === phrase).toBe(true);
  await password.press("Enter");
  await expect(page.getByRole("status")).toContainText("Kein Konto");
  expect(
    await page.evaluate(() =>
      JSON.stringify([history.state, localStorage, sessionStorage]).includes(
        "Moon Light",
      ),
    ),
  ).toBe(false);
  await page.getByRole("switch").tap();
  await page.getByRole("button", { name: "English" }).tap();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByRole("status")).toContainText("No account created");
  await page.screenshot({
    path: info.outputPath("checked.png"),
    fullPage: true,
  });
  await page.reload();
  await expect(password).toHaveValue("");
}
async function pendingSignOut(page: Page, fragment: string, info: TestInfo) {
  const peer = await page.context().newPage();
  await peer.goto("/");
  await peer.getByLabel("E-Mail-Adresse").fill("Jo@example.test");
  await peer.locator("input[name=password]").fill("Café at the table ");
  await peer.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(
    peer.getByText("Noch keine Figur", { exact: true }),
  ).toBeVisible();
  const active = await page.context().newPage();
  await active.goto("/");
  await active.evaluate((hash) => {
    location.hash = hash;
  }, fragment);
  await expect(active.getByText(/um mit der Registrierung/)).toBeVisible();
  await expect(active.getByText("Sam@example.test")).toHaveCount(0);
  await active.screenshot({
    path: info.outputPath("active.png"),
    fullPage: true,
  });
  await active.route("**/api/session", (route) =>
    route.request().method() === "DELETE" ? route.abort() : route.continue(),
  );
  await active.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await expect(page.getByText("Browser gesperrt")).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
  const attempts: string[] = [];
  await page.route("**/api/**", (route) => {
    attempts.push(route.request().method());
    return route.abort();
  });
  await page.evaluate((hash) => {
    location.hash = hash;
  }, fragment);
  await expect(
    page.getByRole("button", { name: "Abmeldung erneut versuchen" }),
  ).toBeEnabled();
  await expect.poll(() => attempts.length).toBeGreaterThan(0);
  expect(attempts).toEqual(["DELETE"]);
  await page.unroute("**/api/**");
  await active.unroute("**/api/session");
  await active
    .getByRole("button", { name: "Abmeldung erneut versuchen" })
    .click();
  await expect(active.getByText("Sam@example.test")).toBeVisible();
  await expect(page.getByText("Sam@example.test")).toBeVisible();
}

test("offers the same help for revoked, consumed, expired, foreign, registered and unknown links", async ({
  page,
}, info) => {
  let help: string | undefined;
  for (const marker of "abcdef") {
    await page.goto("/#register=" + marker.repeat(64));
    await expect(
      page.getByRole("heading", { name: "Link ungültig" }),
    ).toBeVisible();
    const content = await page.locator("main").innerText();
    expect(content).not.toContain("@");
    help ??= content;
    expect(content).toBe(help);
    await expect(
      page.getByRole("button", { name: "Neuen Link anfordern" }),
    ).toBeEnabled();
    await page.screenshot({
      path: info.outputPath("invalid-link.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Zur Anmeldung" }).click();
    await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  }
});
test("distinguishes outage from a lost response and permits a retry", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Registrieren" }).click();
  const email = page.getByLabel("E-Mail-Adresse");
  await email.fill("Other@example.test");
  await page.route(
    "**" + path,
    (r) => r.fulfill({ status: 503, json: { code: "unavailable" } }),
    { times: 1 },
  );
  await email.press("Enter");
  await expect(page.getByRole("alert")).toContainText("nicht verfügbar");
  await page.route(
    "**" + path,
    async (r) => {
      await r.fetch();
      await r.abort();
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Erneut anfordern" }).tap();
  await expect(page.getByRole("alert")).toContainText("unklar");
  await page.screenshot({
    path: info.outputPath("uncertain.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Erneut anfordern" }).tap();
  await expect(page.getByRole("status")).toContainText("Spam");
});

test("returns to a clean sign-in form after a rejected attempt", async ({
  page,
}, info) => {
  await page.goto("/");
  const email = page.getByLabel("E-Mail-Adresse");
  await email.fill("Jo@example.test");
  await page.getByLabel("Passwort").fill("invalid sample");
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByRole("alert")).toContainText("falsch");
  await page.getByRole("button", { name: "Registrieren" }).click();
  await page.getByRole("button", { name: "Zur Anmeldung" }).click();
  await expect(email).toBeFocused();
  await expect(email).toHaveValue("");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("return.png"),
    fullPage: true,
  });
});
