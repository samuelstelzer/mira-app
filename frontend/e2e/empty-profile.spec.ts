import { test, expect } from "@playwright/test";
test("reads the registered name after a failed first request and returns to the empty account", async ({
  page,
}, info) => {
  await page.goto("/#register=" + "a".repeat(64));
  await page.getByLabel("Anzeigename").fill("  Sam  ");
  await page.getByLabel("Passwort", { exact: true }).fill("Café at the table ");
  await page.getByRole("button", { name: "Konto erstellen" }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "Noch keine Figur" }),
  ).toBeVisible();
  const profile = page.getByRole("button", { name: "Kontoprofil" });
  await page.route("**/api/account-profile", (route) => route.abort(), {
    times: 1,
  });
  await profile.focus();
  await page.screenshot({ path: info.outputPath("empty.png") });
  await profile.press("Enter");
  await expect(page.getByRole("alert")).toContainText("nicht laden");
  await expect(page.locator("dd,input")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("error.png") });
  const read = page.waitForResponse((r) =>
    r.url().endsWith("/api/account-profile"),
  );
  await page.getByRole("button", { name: "Erneut versuchen" }).press("Enter");
  expect(await (await read).json()).toEqual({
    displayName: "Sam",
    player: false,
    dungeonMaster: false,
  });
  await expect(page.locator("dd")).toHaveText([
    "Sam",
    "Keine Rolle ausgewählt",
  ]);
  await page.screenshot({ path: info.outputPath("first.png") });
  await page.route("**/api/session/activity", (route) => route.abort(), {
    times: 1,
  });
  const interrupted = page.waitForEvent("requestfailed", (request) =>
    request.url().endsWith("/api/session/activity"),
  );
  await page
    .getByRole("button", { name: "Zurück", exact: true })
    .press("Enter");
  await interrupted;
  await expect(profile).toBeFocused();
  await expect(
    page.getByRole("heading", { name: "Noch keine Figur" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "English" }).tap();
  await expect(
    page.getByRole("button", { name: "Account profile" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Account profile" }).tap();
  await expect(page.locator("dd")).toHaveText(["Sam", "No role selected"]);
  await page.getByRole("button", { name: "Back", exact: true }).tap();
  await expect(
    page.getByRole("heading", { name: "No characters yet" }),
  ).toBeVisible();
});
