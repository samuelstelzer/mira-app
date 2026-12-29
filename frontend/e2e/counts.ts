import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixture } from "./sheetFixture";
import { refresh } from "./inventory";
import { pauseClock } from "./recovery";

const potion = "00000000-0000-4000-8000-000000000311";
const endpoint = "/api/character/count";
const route = "**" + endpoint;
const ordinary = (page: Page) =>
  page.getByRole("radio", { name: /Heiltrank.*000311/ });
const editor = (page: Page) => page.getByLabel("Neue Gesamtzahl");
const confirm = (page: Page) =>
  page.getByRole("button", { name: "Korrektur bestätigen" });
async function edit(page: Page, total: number) {
  await ordinary(page).check();
  await page.getByRole("button", { name: "Menge berichtigen" }).click();
  await editor(page).fill(String(total));
}
async function saved(page: Page, total: number) {
  await expect(
    page.getByText("Gespeichert · Menge " + total, { exact: false }),
  ).toBeVisible();
  await expect(ordinary(page)).toHaveAccessibleName(
    new RegExp("Menge " + total + "$"),
  );
}
export async function preview(page: Page) {
  await page.getByRole("radio", { name: /Heiltrank.*000311/ }).tap();
  await page.getByRole("button", { name: "Menge berichtigen" }).tap();
  await editor(page).fill("2");
  await editor(page).press("Tab");
  await expect(confirm(page)).toBeFocused();
  await expect(confirm(page)).not.toHaveCSS("outline-style", "none");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const mode of ["dark", "light"]) {
      for (const english of [false, true]) {
        await expect(
          page.getByText(
            english ? "Before 3 → After 2" : "Bisher 3 → Danach 2",
          ),
        ).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page
          .locator("form")
          .filter({ has: page.getByRole("textbox") })
          .screenshot({
            path: test
              .info()
              .outputPath(
                `count-${width}-${mode}-${english ? "en" : "de"}.png`,
              ),
          });
        await page
          .getByRole("button", { name: english ? "Deutsch" : "English" })
          .click();
      }
      await page.getByRole("switch").click();
    }
  }
}
export async function checkCounts(page: Page, other: Page) {
  const snapshot = process.env.MIRA_TEST_SNAPSHOT;
  if (!snapshot) throw Error("Missing snapshot");
  const rest = () =>
    fixture(snapshot)
      .split("\n")
      .filter((x) => !x.includes(potion))
      .sort();
  const state = () =>
    fixture(`SELECT quantity,revision FROM app.items WHERE id='${potion}'`);
  fixture(`INSERT INTO homebrew.entries(id,rule_context_id,type,data)
 SELECT d,rule_context_id,'item',jsonb_build_object('stackable',true,'spells','[]'::jsonb,'translations',jsonb_build_object('de',jsonb_build_object('name',de),'en',jsonb_build_object('name',en))) FROM app.characters CROSS JOIN (VALUES
 ('00000000-0000-4000-8000-000000000301'::uuid,'Heiltrank','Healing potion'),
 ('00000000-0000-4000-8000-000000000302'::uuid,'Starker Heiltrank','Greater healing potion'),
 ('00000000-0000-4000-8000-000000000303'::uuid,'Rationen','Rations')) entries(d,de,en);
 INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
 SELECT ('00000000-0000-4000-8000-00000000031'||n)::uuid,id,('00000000-0000-4000-8000-00000000030'||n)::uuid,q,false,false FROM app.characters CROSS JOIN (VALUES(1,3),(2,1),(3,5)) stacks(n,q)`);
  const before = fixture(snapshot);
  const others = rest();
  await pauseClock(page);
  await page.setViewportSize({ width: 320, height: 800 });
  const read = page.waitForResponse("**/api/character");
  await page.goto("/");
  const response = await read;
  const headers = {
    origin: new URL(page.url()).origin,
    "x-mira-character": response.headers()["x-mira-character"] ?? "",
    "x-mira-session": response.request().headers()["x-mira-session"] ?? "",
    "x-mira-request": "correct-count",
  };
  const dto = await response.json();
  const basis = dto.items.find((i: { id: string }) => i.id === potion).basis;
  const post = (
    total: number,
    item = potion,
    version = basis,
    operation = randomUUID(),
  ) =>
    page.request.post(endpoint, {
      headers,
      data: { operation, item, basis: version, total },
    });
  await expect(
    page.getByRole("radio", { name: /Starker Heiltrank.*Menge 1/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: /Rationen.*Menge 5/ }),
  ).toBeVisible();
  await preview(page);
  await page.getByRole("button", { name: "Abbrechen" }).click();
  expect(fixture(snapshot)).toBe(before);
  for (const total of [-1, 1.2, 2147483648])
    expect((await post(total)).status()).toBe(400);
  expect(
    await (
      await post(2, dto.items.find((i: { basis?: string }) => !i.basis).id)
    ).json(),
  ).toEqual({ outcome: "invalid" });
  expect(await (await post(2, randomUUID())).json()).toEqual({
    outcome: "unavailable",
  });
  expect(fixture(snapshot)).toBe(before);
  // A failure after the item update must also roll back its revision.
  fixture(
    "ALTER TABLE app.count_receipts ADD CONSTRAINT force_failure CHECK (outcome<>'saved')",
  );
  expect((await post(2)).status()).toBe(503);
  fixture("ALTER TABLE app.count_receipts DROP CONSTRAINT force_failure");
  expect(fixture(snapshot)).toBe(before);
  const guest = await page.context().browser()?.newPage();
  if (!guest) throw Error("No independent browser");
  try {
    await guest.request.get("/api/session");
    await guest.request.post("/api/session", {
      headers: { origin: headers.origin, "x-mira-request": "sign-in" },
      data: { email: "Jo@example.test", password: "Café at the table " },
    });
    const session = (await (await guest.request.get("/api/session")).json())
      .signOutId;
    for (const target of [headers["x-mira-character"], "0".repeat(64)]) {
      const denied = await guest.request.post(endpoint, {
        headers: {
          ...headers,
          "x-mira-session": session,
          "x-mira-character": target,
        },
        data: { operation: randomUUID(), item: potion, basis, total: 2 },
      });
      expect(denied.status()).toBe(404);
      expect(await denied.json()).toEqual({ code: "character_missing" });
    }
  } finally {
    await guest.close();
  }
  expect(fixture(snapshot)).toBe(before);
  await pauseClock(other);
  await other.goto("/");
  await other.getByLabel("E-Mail-Adresse").fill("Sam.a+Table@example.test");
  await other.locator("input[name=password]").fill("Café at the table ");
  await other.getByRole("button", { name: "Anmelden", exact: true }).click();
  await edit(other, 5);
  await edit(page, 2);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    route,
    async (r) => {
      const result = await r.fetch();
      await held;
      await r.fulfill({ response: result });
    },
    { times: 1 },
  );
  await confirm(page).press("Enter");
  await expect(page.getByText(/Wird gespeichert/)).toBeVisible();
  await expect(confirm(page)).toHaveCount(0);
  await page.screenshot({
    path: test.info().outputPath("pending.png"),
    fullPage: true,
  });
  release();
  await saved(page, 2);
  expect(state()).toBe("2|2");
  const duplicate = randomUUID();
  const concurrent = await Promise.all([
    post(2, potion, basis, duplicate),
    post(2, potion, basis, duplicate),
  ]);
  for (const result of concurrent)
    expect(await result.json()).toEqual({ outcome: "conflict" });
  expect(await (await post(3, potion, basis, duplicate)).json()).toEqual({
    outcome: "invalid",
  });
  await page.reload();
  await expect(ordinary(page)).toHaveAccessibleName(/Menge 2/);
  await confirm(other).click();
  await expect(other.getByRole("alert")).toContainText("Aktuell 2");
  await expect(editor(other)).toHaveValue("5");
  await other.getByRole("button", { name: "Eingabe erneut prüfen" }).hover();
  await other.screenshot({
    path: test.info().outputPath("conflict.png"),
    fullPage: true,
  });
  await other.getByRole("button", { name: "Eingabe erneut prüfen" }).click();
  await expect(other.getByText("Bisher 2 → Danach 5")).toBeVisible();
  expect(state()).toBe("2|2");
  await other.getByRole("button", { name: "Abbrechen" }).click();
  for (const [total, received] of [
    [4, true],
    [1, false],
  ] as const) {
    await edit(page, total);
    await page.route(
      route,
      async (r) => {
        if (received) expect((await r.fetch()).status()).toBe(200);
        await r.abort();
      },
      { times: 1 },
    );
    const original = page.waitForRequest(route);
    await confirm(page).click();
    await expect(page.getByText(/Antwort fehlt/)).toBeVisible();
    expect(state()).toBe("4|3");
    const record = await page.evaluate(
      () =>
        Object.entries(localStorage).find(([key]) =>
          key.includes(":counts:"),
        )?.[1],
    );
    expect(record?.startsWith("sealed:")).toBe(true);
    expect(record).not.toContain((await original).postDataJSON().operation);
    const replay = page.waitForRequest(route);
    // A restart after a week loses even the 48-hour browser binding.
    if (received)
      await page.context().clearCookies({ name: "__Host-mira-session" });
    else {
      fixture(
        `UPDATE app.sign_in_sessions SET signed_in_at=signed_in_at-interval '7 days',last_active_at=last_active_at-interval '7 days' WHERE encode(sha256(convert_to('sign-out:'||session_digest,'UTF8')),'hex')='${headers["x-mira-session"]}'`,
      );
      await page.context().clearCookies();
    }
    await page.reload();
    await expect(page.getByRole("radio")).toHaveCount(0);
    await page.getByLabel("E-Mail-Adresse").fill("Sam.a+Table@example.test");
    await page.locator("input[name=password]").fill("Café at the table ");
    await page.getByRole("button", { name: "Anmelden", exact: true }).click();
    expect((await replay).postDataJSON()).toEqual(
      (await original).postDataJSON(),
    );
    headers["x-mira-session"] = (
      await (await page.request.get("/api/session")).json()
    ).signOutId;
    await saved(page, total);
    await refresh(other);
    await expect(ordinary(other)).toHaveAccessibleName(
      new RegExp("Menge " + total + "$"),
    );
    expect(state()).toBe(received ? "4|3" : "1|4");
  }
  await edit(page, 0);
  await expect(page.getByText("Der Stapel wird entfernt.")).toBeVisible();
  await confirm(page).click();
  await expect(page.getByText(/Stapel entfernt/)).toBeVisible();
  expect(await (await post(2)).json()).toEqual({ outcome: "unavailable" });
  await page.reload();
  await refresh(other);
  for (const device of [page, other]) {
    await expect(
      device.getByRole("radio", { name: /Rationen.*Menge 5/ }),
    ).toBeVisible();
    await expect(ordinary(device)).toHaveCount(0);
    await expect(device.getByText("42", { exact: true })).toBeVisible();
  }
  expect(state()).toBe("");
  expect(rest()).toEqual(others);
  await other.getByRole("radio", { name: /Rationen/ }).check();
  await other.getByRole("button", { name: "Menge berichtigen" }).click();
  await editor(other).fill("8");
  await other.context().setOffline(true);
  await expect(confirm(other)).toBeDisabled();
  await expect(editor(other)).toHaveValue("8");
  await other.context().setOffline(false);
  await expect(confirm(other)).toBeEnabled();
  await other.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await expect(other.getByRole("alert")).toBeVisible();
  await other.getByRole("button", { name: "Abbrechen" }).click();
  await expect(editor(other)).toHaveValue("8");
  await other.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await other.getByRole("button", { name: "Trotzdem abmelden" }).click();
  await other.getByLabel("E-Mail-Adresse").fill("Jo@example.test");
  await other.locator("input[name=password]").fill("Café at the table ");
  await other.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(
    other.getByRole("heading", { name: "Noch keine Figur" }),
  ).toBeVisible();
  expect(
    await other.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.includes(":counts:")),
    ),
  ).toEqual([]);
  expect(rest()).toEqual(others);
}
