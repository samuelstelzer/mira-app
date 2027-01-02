import { expect, test, type Page, type Response } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixture } from "./sheetFixture";
import { pauseClock } from "./recovery";
import { refresh } from "./inventory";

const sword = "core:item:longsword:2024";
const home = "00000000-0000-4000-8000-000000000401";
const endpoint = "/api/character/count";
const route = "**" + endpoint;
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const confirm = (page: Page) => button(page, "Zugang bestätigen");
const chooser = (page: Page) =>
  page.getByText("Einzelstück erfassen", { exact: true });
const inventory = (page: Page) => page.locator("section.inventory");
const capture = (page: Page, name: string) =>
  inventory(page).screenshot({ path: test.info().outputPath(name + ".png") });
const saved = (page: Page) => page.getByText(/Gespeichert · Menge 1/);
const copies = () =>
  fixture(
    "SELECT id,compendium_entry_id,homebrew_entry_id,quantity,revision,equipped,attuned FROM app.items ORDER BY id",
  );
function setup() {
  const data =
    '{"spells":[],"translations":{"de":{"name":"Langschwert"},"en":{"name":"Longsword"}}}';
  fixture(`DELETE FROM app.items;
 INSERT INTO homebrew.entries(id,rule_context_id,type,data)
 SELECT '${home}',rule_context_id,'item','${data}' FROM app.characters ON CONFLICT DO NOTHING;
 INSERT INTO compendium.entry_identities(id,type,edition) VALUES ('${sword}','item','2024'),('core:item:longsword:2014','item','2014') ON CONFLICT DO NOTHING;
 INSERT INTO compendium.package_entries(namespace,version,entry_id,content_hash,data)
 SELECT 'core','C',id,repeat('a',64),'${data}' FROM compendium.entry_identities WHERE id LIKE 'core:item:longsword:%' ON CONFLICT DO NOTHING`);
}
async function signIn(page: Page, email = "Sam.a+Table@example.test") {
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill("Café at the table ");
  await button(page, "Anmelden").click();
}
async function choose(page: Page) {
  await chooser(page).tap();
  await page
    .getByRole("button", { name: /Langschwert.*Kompendium · 2024/ })
    .tap();
}
export async function previewCopy(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    for (const mode of ["dark", "light"]) {
      for (const english of [false, true]) {
        const summary = page.locator("summary").filter({
          hasText: english ? "Record individual item" : "Einzelstück erfassen",
        });
        await summary.focus();
        await summary.press("Enter");
        const option = page.getByRole("button", {
          name: english
            ? /Longsword.*Compendium · 2024/
            : /Langschwert.*Kompendium · 2024/,
        });
        await expect(page.getByRole("button", { name: /2014/ })).toBeVisible();
        await expect(
          page.getByRole("button", {
            name: english ? /Homebrew/ : /Eigene Regel/,
          }),
        ).toBeVisible();
        const prefix = width + "-" + mode + "-" + (english ? "en" : "de");
        await capture(page, "choices-" + prefix);
        await option.press("Enter");
        const action = button(
          page,
          english ? "Confirm addition" : "Zugang bestätigen",
        );
        await expect(action).toBeFocused();
        await expect(action).not.toHaveCSS("outline-style", "none");
        await expect(inventory(page).locator("form input")).toHaveCount(0);
        await expect(inventory(page).locator("form")).toContainText(
          english
            ? "One new copy · Quantity 1"
            : "Ein neues Exemplar · Menge 1",
        );
        await capture(page, "review-" + prefix);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await button(page, english ? "Cancel" : "Abbrechen").click();
        await button(page, english ? "Deutsch" : "English").click();
      }
      await page.getByRole("switch").click();
    }
  }
}
function postCopy(
  page: Page,
  response: Response,
  definitionId: string,
  basis: string,
  amount: number,
  operation: string = randomUUID(),
) {
  return page.request.post(endpoint, {
    headers: {
      origin: new URL(page.url()).origin,
      "x-mira-character": response.headers()["x-mira-character"] ?? "",
      "x-mira-session": response.request().headers()["x-mira-session"] ?? "",
      "x-mira-request": "correct-count",
    },
    data: { operation, amount, basis, item: "new", definitionId },
  });
}
export async function checkAtomicCopy(page: Page) {
  setup();
  const read = page.waitForResponse("**/api/character");
  await page.goto("/sheet");
  const response = await read;
  const option = (await response.json()).copyOptions.find(
    (o: { id: string }) => o.id === home,
  );
  const operation = randomUUID();
  const submit = () =>
    postCopy(page, response, home, option.basis, 1, operation);
  fixture(
    "ALTER TABLE app.count_receipts ADD CONSTRAINT force_failure CHECK (outcome<>'saved') NOT VALID",
  );
  try {
    expect((await submit()).status()).toBe(503);
  } finally {
    fixture("ALTER TABLE app.count_receipts DROP CONSTRAINT force_failure");
  }
  expect(copies()).toBe("");
  expect(
    fixture(
      `SELECT count(*) FROM app.count_receipts WHERE operation='${operation}'`,
    ),
  ).toBe("0");
  const [first, replay] = await Promise.all([submit(), submit()]);
  const receipt = await first.json();
  expect(receipt).toEqual({ outcome: "saved", item: expect.any(String) });
  expect(await replay.json()).toEqual(receipt);
  expect(copies()).toBe(receipt.item + "||" + home + "|1|1|f|f");
}
export async function checkCopiesReceived(
  page: Page,
  other: Page,
  received: boolean,
) {
  test.setTimeout(110000);
  setup();
  const snapshot = process.env.MIRA_TEST_SNAPSHOT;
  if (!snapshot) throw Error("Missing snapshot");
  const sources = () =>
    fixture(
      snapshot +
        " UNION ALL SELECT 'published',t.xmin,to_jsonb(t) FROM compendium.package_entries t WHERE entry_id LIKE 'core:item:longsword:%'",
    )
      .split("\n")
      .filter((l) => !l.startsWith("app.items|"))
      .sort();
  const before = sources();
  await pauseClock(page);
  await pauseClock(other);
  const read = page.waitForResponse("**/api/character");
  await page.goto("/sheet");
  await expect(page.getByText("Das Inventar ist leer.")).toBeVisible();
  const response = await read;
  const dto = await response.json();
  const option = dto.copyOptions.find((o: { id: string }) => o.id === sword);
  expect(option).toMatchObject({ origin: "compendium", edition: "2024" });
  const post = (amount: number, basis = option.basis) =>
    postCopy(page, response, sword, basis, amount);
  expect(await (await post(2)).json()).toEqual({ outcome: "invalid" });
  expect(
    await (
      await post(
        1,
        dto.copyOptions.find((o: { id: string }) => o.id === home).basis,
      )
    ).json(),
  ).toEqual({ outcome: "conflict" });
  if (received) await previewCopy(page);
  expect(copies()).toBe("");
  await choose(page);
  const first = page.waitForResponse(route);
  await confirm(page).tap();
  const firstId = (await (await first).json()).item;
  await expect(saved(page)).toBeVisible();
  const row = (id: string) => id + "|" + sword + "||1|1|f|f";
  expect(copies()).toBe(row(firstId));
  await other.goto("/sheet");
  await signIn(other);
  await expect(other.getByRole("radio")).toHaveCount(1);
  await choose(page);
  await page.route(
    route,
    async (r) => {
      if (received) expect((await r.fetch()).status()).toBe(200);
      await r.abort();
    },
    { times: 1 },
  );
  const original = page.waitForRequest(route);
  await confirm(page).press("Enter");
  await expect(page.getByText(/Antwort fehlt/)).toBeVisible();
  await capture(page, "unknown");
  const command = (await original).postDataJSON();
  expect(copies().split("\n")).toHaveLength(received ? 2 : 1);
  expect(
    fixture(
      `SELECT count(*) FROM app.count_receipts WHERE operation='${command.operation}'`,
    ),
  ).toBe(received ? "1" : "0");
  await page.context().clearCookies({ name: "__Host-mira-session" });
  const replay = page.waitForResponse(route);
  await page.reload();
  await expect(page.getByRole("radio")).toHaveCount(0);
  await signIn(page);
  const retried = await replay;
  expect(retried.request().postDataJSON()).toEqual(command);
  const secondId = (await retried.json()).item;
  expect(secondId).not.toBe(firstId);
  await expect(saved(page)).toContainText(secondId.slice(-6));
  expect(
    fixture(
      `SELECT created_item FROM app.count_receipts WHERE operation='${command.operation}'`,
    ),
  ).toBe(secondId);
  const expected = [row(firstId), row(secondId)].sort().join("\n");
  expect(copies()).toBe(expected);
  await capture(page, "confirmed");
  const final = fixture(snapshot);
  for (const device of [page, other]) {
    const request = device.waitForResponse("**/api/character");
    if (device === page) await device.reload();
    else await refresh(device);
    const body = await (await request).json();
    expect(
      body.definitions.filter((d: { id: string }) => d.id === sword),
    ).toHaveLength(1);
    await expect(device.getByRole("radio")).toHaveCount(2);
    for (const id of [firstId, secondId]) {
      const radio = device.locator('input[type=radio][value="' + id + '"]');
      await expect(radio).toHaveAccessibleName(
        new RegExp("Langschwert.*2024.*" + id.slice(-6) + ".*Menge 1"),
      );
      await radio.check();
      await expect(radio).toBeChecked();
    }
    expect(fixture(snapshot)).toBe(final);
  }
  expect(sources()).toEqual(before);
}

export async function checkRenamedCopy(page: Page) {
  setup();
  await pauseClock(page);
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/sheet");
  await chooser(page).click();
  await button(page, "Langschwert · Eigene Regel").click();
  await expect(confirm(page)).toBeEnabled();
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.entries(localStorage).some(
          ([k, v]) =>
            k.includes(":counts:") &&
            v.startsWith("sealed:") &&
            !v.includes("Langschwert"),
        ),
      ),
    )
    .toBe(true);
  fixture(
    `UPDATE homebrew.entries SET revision=revision+1, data=jsonb_set(data,'{translations,de,name}',to_jsonb('Klinge'::text)) WHERE id='${home}'`,
  );
  try {
    await page.reload();
    const title = inventory(page).locator("form strong");
    await expect(title).toContainText("Langschwert · Eigene Regel");
    await expect(inventory(page).getByRole("alert")).toContainText(
      "Klinge · Eigene Regel",
    );
    await capture(page, "conflict");
    await button(page, "Eingabe erneut prüfen").click();
    await expect(title).toContainText("Klinge · Eigene Regel");
    await expect(confirm(page)).toBeEnabled();
    await button(page, "Abbrechen").click();
    expect(copies()).toBe("");
  } finally {
    fixture(
      `UPDATE homebrew.entries SET revision=revision+1, data=jsonb_set(data,'{translations,de,name}',to_jsonb('Langschwert'::text)) WHERE id='${home}'`,
    );
  }
}

export async function checkSwitch(page: Page) {
  setup();
  await pauseClock(page);
  await page.goto("/sheet");
  await choose(page);
  await page.context().setOffline(true);
  await expect(confirm(page)).toBeDisabled();
  await expect(page.getByText("Das Inventar ist leer.")).toBeVisible();
  await expect(page.getByRole("alert").locator("time")).toBeVisible();
  expect(copies()).toBe("");
  await page.context().setOffline(false);
  await expect(confirm(page)).toBeEnabled();
  function gate() {
    let resolve!: () => void;
    const promise = new Promise<void>((r) => {
      resolve = r;
    });
    return { resolve, promise };
  }
  const held = gate();
  const sent = gate();
  const released = gate();
  let requests = 0;
  await page.route(route, async (r) => {
    requests++;
    const response = await r.fetch();
    expect(response.status()).toBe(200);
    sent.resolve();
    await held.promise;
    await r.fulfill({ response });
    released.resolve();
  });
  await confirm(page).click();
  await sent.promise;
  await expect(page.getByText(/Wird gespeichert/)).toBeVisible();
  await chooser(page).click();
  await button(page, "Langschwert · Eigene Regel").click();
  await expect(inventory(page).locator("form")).toHaveCount(2);
  await button(page, "Diesen Browser abmelden").click();
  await button(page, "Trotzdem abmelden").click();
  await signIn(page, "Jo@example.test");
  const empty = page.getByRole("heading", { name: "Noch keine Figur" });
  await expect(empty).toBeVisible();
  held.resolve();
  await released.promise;
  await expect(
    page.getByText(/Langschwert|Gespeichert · Menge|Exemplar/),
  ).toHaveCount(0);
  await page.reload();
  await expect(empty).toBeVisible();
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.includes(":counts:")),
    ),
  ).toEqual([]);
  expect(requests).toBe(1);
  expect(
    fixture(
      "SELECT count(*) FROM app.items i JOIN app.characters c ON c.id=i.character_id JOIN app.accounts a ON a.id=c.owner_id WHERE lower(a.email)='sam.a+table@example.test'",
    ),
  ).toBe("1");
}
