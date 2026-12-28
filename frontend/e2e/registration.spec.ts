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
  const message = await received(directory, "Sam@example.test");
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
    await pendingSignOut(page, fragment, info);
    await corrections(phone, info);
    expect(
      (await (await page.request.get("/api/session")).json()).authenticated,
    ).toBe(false);
    await page.reload();
    await expect(page.getByText("Link ungültig")).toBeVisible();
    await login(phone, "Sam@example.test", "  Moon Light  ");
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
  await password.fill("Password1!");
  await password.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Datenleck");
  // Copy a synthetic phrase in the headless browser and exercise native paste.
  const phrase = "  Moon Light  ";
  await name.fill(phrase);
  await name.selectText();
  await name.press("ControlOrMeta+c");
  await name.fill(" Éloïse  Weiß ");
  await password.selectText();
  await password.press("ControlOrMeta+v");
  expect((await password.inputValue()) === phrase).toBe(true);
  const create = page.getByRole("button", { name: "Konto erstellen" });
  await password.press("Tab");
  await expect(create).toBeFocused();
  await page.screenshot({
    path: info.outputPath("complete.png"),
    fullPage: true,
  });
  await create.tap();
  await empty(page);
  await page.screenshot({ path: info.outputPath("empty.png"), fullPage: true });
  expect(
    await page.evaluate(() =>
      JSON.stringify([history.state, localStorage, sessionStorage]).includes(
        "Moon Light",
      ),
    ),
  ).toBe(false);
  await page.reload();
  await empty(page);
  await leave(page);
}
async function pendingSignOut(page: Page, fragment: string, info: TestInfo) {
  const peer = await page.context().newPage();
  await peer.goto("/sheet");
  await peer.getByLabel("E-Mail-Adresse").fill("Jo@example.test");
  await peer.locator("input[name=password]").fill("Café at the table ");
  await peer.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(
    peer.getByText("Noch keine Figur", { exact: true }),
  ).toBeVisible();
  const active = await page.context().newPage();
  await active.goto("/sheet");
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

const completion = "/api/registration/complete";
const empty = async (page: Page) =>
  expect(page.getByRole("heading", { name: "Noch keine Figur" })).toBeVisible();
async function leave(page: Page) {
  await page.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
}
async function login(
  page: Page,
  email: string,
  password: string,
  valid = true,
) {
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  if (valid) await empty(page);
  else await expect(page.getByRole("alert")).toContainText("falsch");
}
async function received(directory: string, email: string) {
  const messages: { to: string; body: string }[] = [];
  await expect
    .poll(async () => {
      for (const file of await readdir(directory)) {
        if (!file.endsWith(".json")) continue;
        const message = JSON.parse(
          await readFile(join(directory, file), "utf8"),
        );
        if (message.to === email) messages.push(message);
      }
      return messages.length;
    })
    .toBe(1);
  const [message] = messages;
  if (!message) throw Error("No mail");
  return message;
}
async function openForm(page: Page, email: string, fragment?: string) {
  if (!fragment) {
    const directory = process.env.MIRA_TEST_MAILBOX;
    if (!directory) throw Error("Missing isolated mailbox");
    await page.goto("/sheet");
    await page.getByRole("button", { name: "Registrieren" }).click();
    await page.getByLabel("E-Mail-Adresse").fill(email);
    await page.getByLabel("E-Mail-Adresse").press("Enter");
    await expect(page.getByRole("status")).toContainText("Spam");
    const message = await received(directory, email);
    fragment = message.body.match(/#register=[a-f0-9]{64}/)?.[0];
  }
  if (!fragment) throw Error("No mail");
  await page.goto("about:blank");
  await page.evaluate(
    (hash) => location.replace("http://127.0.0.1:14173/" + hash),
    fragment,
  );
  await expect(page.getByText(email)).toBeVisible();
  return fragment;
}
async function submit(page: Page, password = "zephyric") {
  await page.getByLabel("Anzeigename").fill("Ana");
  await page.locator("input[name=password]").fill(password);
  await page.locator("input[name=password]").press("Enter");
}
for (const [local, bad, good] of [
  ["Short", "z".repeat(7), "zephyric"],
  ["Long", "🌙".repeat(129), "e\u0301".repeat(128)],
] as const) {
  test(
    "saves the corrected " + local + " boundary on the same form",
    async ({ page }) => {
      const email = local + "@example.test";
      await openForm(page, email);
      await submit(page, bad);
      await expect(page.getByRole("alert")).toContainText("8 bis 128");
      await submit(page, good);
      await empty(page);
      await leave(page);
      await login(page, email, good.normalize("NFC"));
    },
  );
}
test("keeps a peer session until explicit sign-out and resubmission", async ({
  page,
  context,
}) => {
  const email = "Peer@example.test";
  await openForm(page, email);
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await login(peer, "Jo@example.test", "Café at the table ");
  await submit(page);
  await expect(page.getByText(/um mit der Registrierung/)).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
  await page.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.locator("input[name=password]")).toHaveValue("");
  await submit(page);
  await empty(page);
});
test("explains an intervening session after account creation", async ({
  page,
}, info) => {
  const email = "Concurrent@example.test";
  await page.setViewportSize({ width: 320, height: 780 });
  await openForm(page, email);
  await page.route("**" + completion, async (route) => {
    const response = await route.fetch();
    expect((await response.json()).kind).toBe("created");
    // A competing sign-in has won the browser before the confirmation arrives.
    const signedIn = await page.evaluate(
      async () =>
        (
          await fetch("/api/session", {
            method: "POST",
            headers: {
              "X-Mira-Request": "sign-in",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: "Jo@example.test",
              password: "Café at the table ",
            }),
          })
        ).status,
    );
    expect(signedIn).toBe(200);
    await route.fulfill({ response });
  });
  await submit(page);
  await expect(page.getByText("Konto erstellt", { exact: true })).toBeVisible();
  await expect(page.getByText(/Melde dich zuerst ab/)).toBeVisible();
  await expect(page.getByText("Noch keine Figur")).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("concurrent.png"),
    fullPage: true,
  });
  await leave(page);
  await login(page, email, "zephyric");
});
test("rolls back a failed link update and retries the same form", async ({
  page,
}, info) => {
  await openForm(page, "Write@example.test");
  await submit(page);
  await expect(page.getByText("Registrierung unklar")).toBeVisible();
  await page.screenshot({
    path: info.outputPath("uncertain-write.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Link erneut prüfen" }).click();
  await submit(page, "new phrase");
  await empty(page);
});
test("offers password access after a failed session commit", async ({
  page,
  browser,
}, info) => {
  const email = "Session@example.test";
  const fragment = await openForm(page, email);
  await page.getByRole("switch").click();
  await page.getByRole("button", { name: "English" }).click();
  await page.getByLabel("Display name").fill("Ana");
  await page.locator("input[name=password]").fill("zephyric");
  await page.screenshot({
    path: info.outputPath("english.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Account created" }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("created.png"),
    fullPage: true,
  });
  const other = await browser.newPage({ locale: "de-DE" });
  try {
    await other.goto("about:blank");
    await other.evaluate(
      (hash) => location.replace("http://127.0.0.1:14173/" + hash),
      fragment,
    );
    await expect(other.getByText("Link ungültig")).toBeVisible();
    await other.getByRole("button", { name: "Zur Anmeldung" }).click();
    await login(other, email, "zephyric");
  } finally {
    await other.close();
  }
});
test("commits just one competing password and rechecks the lost response", async ({
  page,
  browser,
}, info) => {
  const email = "Race@example.test";
  const fragment = await openForm(page, email);
  const other = await browser.newPage({ locale: "de-DE" });
  try {
    await openForm(other, email, fragment);
    const pages = [page, other] as const;
    const passwords = ["zephyric", "quiet moon"] as const;
    let winner = -1;
    let arrived = 0;
    for (const [index, client] of pages.entries()) {
      await client.route("**" + completion, async (route) => {
        arrived++;
        await expect.poll(() => arrived).toBe(2);
        const response = await route.fetch();
        const kind = (await response.json()).kind;
        if (kind === "invalid") return route.fulfill({ response });
        expect(kind).toBe("signed-in");
        expect(winner).toBe(-1);
        winner = index;
        return route.abort();
      });
    }
    await Promise.all(pages.map((client, i) => submit(client, passwords[i])));
    await expect.poll(() => winner).toBeGreaterThanOrEqual(0);
    const winning = winner === 0 ? 0 : 1;
    const losing = winning === 0 ? 1 : 0;
    const success = pages[winning];
    await empty(success);
    await expect(pages[losing].getByText("Link ungültig")).toBeVisible();
    await leave(success);
    await login(success, email, passwords[losing], false);
    await login(success, email, passwords[winning]);
    await success.screenshot({
      path: info.outputPath("race.png"),
      fullPage: true,
    });
  } finally {
    await other.close();
  }
});
test("rejects tampering and rechecks before offering recovery without a cookie", async ({
  page,
  browser,
}, info) => {
  const email = "Lost@example.test";
  await page.setViewportSize({ width: 320, height: 780 });
  await openForm(page, email);
  const reference: string = await page.evaluate(
    () => history.state.registration,
  );
  const payload = { reference, displayName: "Ana", password: "zephyric" };
  const tampered = await page.evaluate(
    async ({ payload, completion }) => {
      const post = async (body: unknown, header: string) =>
        (
          await fetch(completion, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Mira-Request": header,
            },
            body: JSON.stringify(body),
          })
        ).status;
      return [
        await post(
          { ...payload, email: "Other@example.test" },
          "complete-registration",
        ),
        await post(payload, "registration"),
      ];
    },
    { payload, completion },
  );
  expect(tampered).toEqual([400, 403]);
  // Forward the write with the original cookies but lose both response and Set-Cookie.
  const detached = await browser.newContext({
    storageState: await page.context().storageState(),
  });
  try {
    const sender = await detached.newPage();
    await sender.goto("/sheet");
    await expect(sender.locator("input[name=email]")).toBeVisible();
    let committed = false;
    let checked = false;
    await page.route("**" + completion, async (route) => {
      const kind = await sender.evaluate(
        async ({ body, completion }) =>
          (
            await (
              await fetch(completion, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-Mira-Request": "complete-registration",
                },
                body,
              })
            ).json()
          ).kind,
        { body: route.request().postData(), completion },
      );
      expect(kind).toBe("signed-in");
      committed = true;
      return route.abort();
    });
    await page.route("**/api/session", async (route) => {
      if (committed && route.request().method() === "GET") checked = true;
      return route.continue();
    });
    await submit(page);
    await expect(page.getByText("Registrierung unklar")).toBeVisible();
    expect(checked).toBe(true);
    await expect(
      page.getByRole("button", { name: "Neuen Link anfordern" }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath("lost.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Link erneut prüfen" }).tap();
    await expect(page.getByText("Link ungültig")).toBeVisible();
    await page.getByRole("button", { name: "Zur Anmeldung" }).tap();
    await login(page, email, payload.password);
  } finally {
    await detached.close();
  }
});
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
  await page.goto("/sheet");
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
  await page.goto("/sheet");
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
