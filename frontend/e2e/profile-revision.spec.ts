import { expect, test, type Page } from "@playwright/test";
import { sql } from "./isolatedSql";

async function signIn(page: Page) {
  await page.goto("/");
  await page.getByLabel("E-Mail-Adresse").fill("Sam@example.test");
  await page.locator("input[name=password]").fill("Café at the table ");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
}

test("saves the profile across a character revision without touching Nera", async ({
  page,
  browser,
}) => {
  const phone = await browser.newPage({
    locale: "de-DE",
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });
  await signIn(page);
  await signIn(phone);
  await page.getByRole("button", { name: "Kontoprofil" }).click();
  await page.getByRole("button", { name: "Profil bearbeiten" }).click();
  await page.getByRole("textbox").fill("Sam Kim");
  await page.getByRole("checkbox", { name: "Spieler" }).check();

  const revision = sql("SELECT revision FROM app.characters WHERE name='Nera'");
  const next = sql(
    "UPDATE app.characters SET revision=revision+1 WHERE name='Nera' RETURNING revision",
  );
  expect(Number(next)).toBe(Number(revision) + 1);
  const snapshot = () =>
    sql("SELECT xmin, to_jsonb(c) FROM app.characters c WHERE name='Nera'");
  const before = snapshot();
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/account-profile") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Speichern" }).click();
  expect((await saved).status()).toBe(200);
  await expect(page.getByRole("status")).toHaveText("Profil gespeichert.");
  await phone.getByRole("button", { name: "Kontoprofil" }).tap();
  await expect(phone.getByRole("definition")).toHaveText([
    "Sam Kim",
    "Spieler",
  ]);
  expect(
    sql(
      "SELECT p.display_name,p.player,p.dungeon_master FROM app.account_profiles p JOIN app.accounts a ON a.id=p.account_id WHERE a.email='Sam@example.test'",
    ),
  ).toBe("Sam Kim|t|f");
  expect(snapshot()).toBe(before);
  await phone.close();
});
