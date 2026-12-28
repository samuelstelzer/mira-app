import { test, expect } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
const path = "/api/registration-links";
test("requests one confidential registration link with keyboard and touch", async ({
  page,
}, info) => {
  const directory = process.env.MIRA_TEST_MAILBOX;
  if (!directory) throw Error("Missing isolated mailbox");
  await page.goto("/#register=synthetic-marker");
  await expect(page).toHaveURL("/");
  const register = page.getByRole("button", { name: "Registrieren" });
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
