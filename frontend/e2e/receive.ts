import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixture } from "./sheetFixture";
import { refresh } from "./inventory";
import { pauseClock } from "./recovery";

const endpoint = "/api/character/count";
const route = "**" + endpoint;
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const input = (page: Page) => page.getByLabel("Zugang", { exact: true });
const confirm = (page: Page) => button(page, "Zugang bestätigen");
const row = (page: Page, name: RegExp) => page.getByRole("radio", { name });
const id = (n: number) => "00000000-0000-4000-8000-000000000" + n;
const amount = async (page: Page, n: number) => input(page).fill(String(n));
async function start(page: Page, name: RegExp) {
  await row(page, name).check();
  await button(page, "Stapel auffüllen").click();
}
async function create(page: Page, name: RegExp) {
  await page.getByText("Neuen Stapel erfassen", { exact: true }).tap();
  await page.getByRole("button", { name }).tap();
}
async function saved(page: Page, n: number) {
  await expect(
    page.getByText("Gespeichert · Menge " + n, { exact: false }),
  ).toBeVisible();
}
async function interrupt(page: Page, received: boolean) {
  await page.route(
    route,
    async (r) => {
      if (received) expect((await r.fetch()).status()).toBe(200);
      await r.abort();
    },
    { times: 1 },
  );
  const first = page.waitForRequest(route);
  await confirm(page).click();
  await expect(page.getByText(/Antwort fehlt/)).toBeVisible();
  const replay = page.waitForRequest(route);
  await page.reload();
  expect((await replay).postDataJSON()).toEqual((await first).postDataJSON());
}
export async function previewAddition(page: Page) {
  await amount(page, 0);
  await expect(confirm(page)).toBeDisabled();
  await amount(page, 2);
  await input(page).press("Tab");
  await expect(confirm(page)).toBeFocused();
  await expect(confirm(page)).not.toHaveCSS("outline-style", "none");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    for (const mode of ["dark", "light"]) {
      for (const english of [false, true]) {
        await expect(
          page.getByText(
            english
              ? /Before 3\s*\+ 2\s*→ After 5/
              : /Bisher 3\s*\+ 2\s*→ Danach 5/,
          ),
        ).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.locator("section.inventory").screenshot({
          path: test
            .info()
            .outputPath(
              `receive-${width}-${mode}-${english ? "en" : "de"}.png`,
            ),
        });
        await button(page, english ? "Deutsch" : "English").click();
      }
      await page.getByRole("switch").click();
    }
  }
}

export async function checkReceipt(page: Page, other: Page) {
  const snapshot = process.env.MIRA_TEST_SNAPSHOT;
  if (!snapshot) throw Error("Missing snapshot");
  const stock = () =>
    fixture(
      "SELECT homebrew_entry_id,local_name,quantity,revision,equipped,attuned FROM app.items ORDER BY homebrew_entry_id,local_name NULLS LAST",
    );
  fixture("DELETE FROM app.items");
  const empty = fixture(snapshot);
  await pauseClock(page);
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/sheet");
  await expect(page.getByText("Das Inventar ist leer.")).toBeVisible();
  await create(page, /Rationen/);
  await amount(page, 5);
  await page
    .locator("section.inventory")
    .screenshot({ path: test.info().outputPath("empty.png") });
  await button(page, "Abbrechen").click();
  expect(fixture(snapshot)).toBe(empty);
  await create(page, /Rationen/);
  await amount(page, 5);
  await interrupt(page, true);
  await saved(page, 5);
  await expect(row(page, /Rationen.*Menge 5/)).toHaveCount(1);
  expect(stock()).toBe(id(303) + "||5|1|f|f");
  expect(
    fixture(
      "SELECT count(*) FROM app.count_receipts r JOIN app.items i ON i.id=r.created_item",
    ),
  ).toBe("1");
  fixture(`INSERT INTO homebrew.entries(id,rule_context_id,type,data)
    SELECT d,rule_context_id,'item',jsonb_build_object('stackable',true,'spells','[]'::jsonb,'translations',jsonb_build_object('de',jsonb_build_object('name',de),'en',jsonb_build_object('name',en))) FROM app.characters CROSS JOIN (VALUES
    ('${id(301)}'::uuid,'Heiltrank','Healing potion'),('${id(302)}','Starker Heiltrank','Greater healing potion'),
    ('${id(304)}','Pfeile','Arrows'),('${id(305)}','Pfeile','Arrows')) entries(d,de,en);
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,local_name,equipped,attuned)
    SELECT copy,c.id,d,q,label,false,false FROM app.characters c CROSS JOIN (VALUES
      ('${id(311)}'::uuid,'${id(301)}'::uuid,3,NULL),('${id(312)}','${id(302)}',1,NULL),
      ('${id(314)}','${id(304)}',20,'Übungspfeile'),('${id(315)}','${id(304)}',5,'Jagdpfeile')) items(copy,d,q,label)`);
  await page.reload();
  await expect(row(page, /Jagdpfeile.*Menge 5/)).toBeVisible();
  const read = page.waitForResponse("**/api/character");
  await refresh(page);
  const response = await read;
  const dto = await response.json();
  const headers = {
    origin: new URL(page.url()).origin,
    "x-mira-character": response.headers()["x-mira-character"] ?? "",
    "x-mira-session": response.request().headers()["x-mira-session"] ?? "",
    "x-mira-request": "correct-count",
  };
  const basis = dto.items.find((i: { id: string }) => i.id === id(315)).basis;
  const post = (overrides: Record<string, unknown>) =>
    page.request.post(endpoint, {
      headers,
      data: {
        operation: randomUUID(),
        amount: 3,
        item: id(315),
        definitionId: id(304),
        basis,
        ...overrides,
      },
    });
  const before = fixture(snapshot);
  const unrelated = (rows: string) =>
    rows
      .split("\n")
      .filter(
        (line) => !line.startsWith("app.items|") && !line.includes(id(304)),
      )
      .sort();
  for (const data of [
    { amount: 0 },
    { amount: -2 },
    { amount: 1.5 },
    { amount: 2147483648 },
    { total: 5 },
  ]) {
    expect((await post(data)).status()).toBe(400);
  }
  expect(await (await post({ definitionId: id(305) })).json()).toEqual({
    outcome: "invalid",
  });
  expect(await (await post({ item: randomUUID() })).json()).toEqual({
    outcome: "unavailable",
  });
  const createArrows = {
    item: "new",
    basis: dto.stackOptions.find((o: { id: string }) => o.id === id(304)).basis,
  };
  fixture(
    "ALTER TABLE app.count_receipts ADD CONSTRAINT force_failure CHECK (outcome<>'saved') NOT VALID",
  );
  expect((await post(createArrows)).status()).toBe(503);
  fixture("ALTER TABLE app.count_receipts DROP CONSTRAINT force_failure");
  expect(fixture(snapshot)).toBe(before);
  await pauseClock(other);
  await other.goto("/sheet");
  await other.getByLabel("E-Mail-Adresse").fill("Sam.a+Table@example.test");
  await other.locator("input[name=password]").fill("Café at the table ");
  await button(other, "Anmelden").click();
  await expect(row(other, /Heiltrank.*000311.*Menge 3/)).toBeVisible();
  await start(page, /Heiltrank.*000311/);
  await previewAddition(page);
  await interrupt(page, false);
  await saved(page, 5);
  await expect(row(page, /Heiltrank.*000311.*Menge 5/)).toBeVisible();
  await start(page, /Jagdpfeile/);
  await amount(page, 3);
  fixture(
    `UPDATE homebrew.entries SET revision=revision+1 WHERE id='${id(304)}'`,
  );
  expect(await (await post(createArrows)).json()).toEqual({
    outcome: "conflict",
  });
  const changed = fixture(snapshot);
  await confirm(page).click();
  await expect(page.getByRole("alert")).toContainText("Aktuell 5");
  await expect(input(page)).toHaveValue("3");
  await page
    .locator("section.inventory")
    .screenshot({ path: test.info().outputPath("conflict.png") });
  await button(page, "Eingabe erneut prüfen").click();
  await expect(page.getByText(/Bisher 5\s*\+ 3\s*→ Danach 8/)).toBeVisible();
  expect(fixture(snapshot)).toBe(changed);
  await interrupt(page, true);
  await saved(page, 8);
  await create(page, /Pfeile.*000304/);
  await amount(page, 4);
  await interrupt(page, false);
  await saved(page, 4);
  expect(stock()).toBe(
    [
      id(301) + "||5|2|f|f",
      id(302) + "||1|1|f|f",
      id(303) + "||5|1|f|f",
      id(304) + "|Jagdpfeile|8|2|f|f",
      id(304) + "|Übungspfeile|20|1|f|f",
      id(304) + "||4|1|f|f",
    ].join("\n"),
  );
  const final = fixture(snapshot);
  expect(unrelated(final)).toEqual(unrelated(before));
  for (const device of [page, other]) {
    if (device === page) await page.reload();
    else await refresh(device);
    await expect(device.getByRole("radio")).toHaveCount(6);
    for (const name of [
      /Rationen.*Menge 5/,
      /Heiltrank.*000311.*Menge 5/,
      /Starker Heiltrank.*Menge 1/,
      /Übungspfeile.*000314.*Menge 20/,
      /Jagdpfeile.*000315.*Menge 8/,
      /^Pfeile.*Menge 4/,
    ])
      await expect(row(device, name)).toBeVisible();
    expect(fixture(snapshot)).toBe(final);
  }
  const duplicate = {
    ...createArrows,
    definitionId: id(305),
    basis: dto.stackOptions.find((o: { id: string }) => o.id === id(305)).basis,
    operation: randomUUID(),
  };
  const [first, second] = await Promise.all([post(duplicate), post(duplicate)]);
  const receipt = await first.json();
  expect(receipt).toEqual({ outcome: "saved", item: expect.any(String) });
  expect(await second.json()).toEqual(receipt);
  expect(
    fixture(`SELECT id FROM app.items WHERE homebrew_entry_id='${id(305)}'`),
  ).toBe(receipt.item);
  expect(await (await post({ ...duplicate, amount: 7 })).json()).toEqual({
    outcome: "invalid",
  });
  await page.reload();
  await expect(row(page, /Jagdpfeile.*000304.*000315.*Menge 8/)).toBeVisible();
  await expect(row(page, /Pfeile.*000305.*Menge 3/)).toBeVisible();
  await button(page, "English").click();
  await expect(
    row(page, /Jagdpfeile.*Arrows.*000304.*000315.*Quantity 8/),
  ).toBeVisible();
  await row(page, /Arrows.*000305.*Quantity 3/).check();
  await button(page, "Add to stack").click();
  await expect(page.locator("form strong")).toContainText(
    "Arrows · Homebrew · 000305",
  );
  await page
    .locator("section.inventory")
    .screenshot({ path: test.info().outputPath("variants.png") });
  await button(page, "Cancel").click();
  fixture(`DELETE FROM app.items WHERE homebrew_entry_id='${id(305)}'`);
  expect(await (await post(duplicate)).json()).toEqual(receipt);
  expect(fixture(snapshot)).toBe(final);
}
