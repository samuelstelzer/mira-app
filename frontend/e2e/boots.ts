import { expect, test, type Page, type Response } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixture } from "./sheetFixture";
import { pauseClock } from "./recovery";
import { refresh } from "./inventory";

const first = "00000000-0000-4000-8000-000000000105";
const second = "00000000-0000-4000-8000-000000000106";
const definition = "00000000-0000-4000-8000-000000000103";
const endpoint = "/api/character/equipment";
const route = "**" + endpoint;
export const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const confirm = (page: Page) => button(page, "Änderung bestätigen");
const saved = (page: Page) => page.getByText(/Ausrüstung gespeichert/);
export const row = (page: Page, id: string) =>
  page.locator('input[value="' + id + '"]');
const inventory = (page: Page) => page.locator("section.inventory");
const rows = () =>
  fixture(
    "SELECT right(id::text,3),quantity,equipped,attuned,revision FROM app.items ORDER BY id",
  );
const original = "105|1|f|f|1\n106|1|f|f|1";
const changed = "105|1|f|f|1\n106|1|t|f|2";
function gate() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { release, wait };
}
export async function signIn(page: Page, email = "Sam.a+Table@example.test") {
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill("Café at the table ");
  await button(page, "Anmelden").click();
}
async function start(page: Page) {
  fixture(`DELETE FROM app.items;
    UPDATE homebrew.entries SET data='{"spells":[],"speedBonusFeet":5,"translations":{"de":{"name":"Mondstiefel"},"en":{"name":"Moon boots"}}}',revision=revision+1 WHERE id='${definition}';
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
    SELECT pair,id,'${definition}',1,false,false FROM app.characters CROSS JOIN (VALUES ('${first}'::uuid),('${second}'::uuid)) pairs(pair)`);
  await pauseClock(page);
  await page.setViewportSize({ width: 320, height: 820 });
  const read = page.waitForResponse("**/api/character");
  await page.goto("/sheet");
  await expect(page.getByText("30 Fuß", { exact: true })).toBeVisible();
  expect(rows()).toBe(original);
  return read;
}
async function prepare(page: Page, id = second, active = false) {
  await row(page, id).tap();
  await button(page, active ? "Ablegen" : "Anlegen").tap();
  await expect(confirm(page)).toBeEnabled();
}
export async function submit(page: Page) {
  const read = page.waitForResponse("**/api/character");
  await confirm(page).press("Enter");
  await read;
  await expect(saved(page)).toBeVisible();
}
async function source(page: Page, id?: string) {
  await expect(
    page.getByText(id ? "35 Fuß" : "30 Fuß", { exact: true }),
  ).toBeVisible();
  for (const copy of [first, second])
    await expect(row(page, copy)).toHaveAccessibleName(
      new RegExp(
        "Mondstiefel.*" +
          copy.slice(-6) +
          (copy === id ? ".*Angelegt.*\\+5 Fuß" : ".*Abgelegt.*inaktiv") +
          ".*Nicht eingestimmt",
      ),
    );
}
export async function checkBoots(page: Page, other: Page) {
  await start(page);
  await pauseClock(other);
  await other.goto("/sheet");
  await signIn(other);
  await source(other);
  await prepare(page);
  await expect(inventory(page).locator("form")).toContainText(
    "30 Fuß → 35 Fuß",
  );
  await inventory(page).screenshot({
    path: test.info().outputPath("preview.png"),
  });
  await button(page, "Abbrechen").tap();
  expect(rows()).toBe(original);
  await prepare(page);
  await page.context().setOffline(true);
  await expect(confirm(page)).toBeDisabled();
  await source(page);
  await page.context().setOffline(false);
  await expect(confirm(page)).toBeEnabled();
  fixture(
    "UPDATE homebrew.entries SET revision=revision+1 WHERE id='" +
      definition +
      "'",
  );
  const sent = gate(),
    held = gate();
  await page.route(
    route,
    async (r) => {
      const response = await r.fetch();
      expect(await response.json()).toEqual({ outcome: "conflict" });
      sent.release();
      await held.wait;
      await r.fulfill({ response });
    },
    { times: 1 },
  );
  await confirm(page).tap();
  await sent.wait;
  await expect(
    page.locator("dl").filter({ hasText: "Vorläufig" }),
  ).toContainText("35 Fuß");
  await row(page, first).tap();
  await expect(button(page, "Anlegen")).toHaveCount(0);
  await inventory(page).screenshot({
    path: test.info().outputPath("pending.png"),
  });
  held.release();
  await expect(inventory(page).getByRole("alert")).toContainText("geändert");
  await source(page);
  expect(rows()).toBe(original);
  await button(page, "Eingabe erneut prüfen").tap();
  await expect(inventory(page).locator("form")).toContainText("000106");
  await submit(page);
  expect(rows()).toBe(changed);
  await source(page, second);
  await page.reload();
  await source(page, second);
  await refresh(other);
  await source(other, second);
  await prepare(page, second, true);
  await submit(page);
  await source(page);
  await prepare(page, first);
  await submit(page);
  await source(page, first);
  await refresh(other);
  await source(other, first);
  expect(rows()).toBe("105|1|t|f|2\n106|1|f|f|3");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    for (const mode of ["dark", "light"]) {
      for (const english of [false, true]) {
        await button(page, english ? "Unequip" : "Ablegen").press("Enter");
        const action = button(
          page,
          english ? "Confirm change" : "Änderung bestätigen",
        );
        await expect(action).toBeFocused();
        await expect(action).not.toHaveCSS("outline-style", "none");
        await expect(inventory(page).locator("form")).toContainText(
          english ? "35 ft → 30 ft" : "35 Fuß → 30 Fuß",
        );
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await inventory(page).screenshot({
          path: test
            .info()
            .outputPath(
              [width, mode, english ? "en" : "de"].join("-") + ".png",
            ),
        });
        await button(page, english ? "Cancel" : "Abbrechen").tap();
        await button(page, english ? "Deutsch" : "English").tap();
      }
      await page.getByRole("switch").tap();
    }
  }
}
export async function checkInterruption(page: Page, received: boolean) {
  await start(page);
  await prepare(page);
  await page.route(
    route,
    async (r) => {
      if (received) expect((await r.fetch()).status()).toBe(200);
      await r.abort();
    },
    { times: 1 },
  );
  const originalRequest = page.waitForRequest(route);
  await confirm(page).tap();
  await expect(page.getByText(/Antwort fehlt/)).toBeVisible();
  const command = (await originalRequest).postDataJSON();
  expect(rows()).toBe(received ? changed : original);
  await page.context().clearCookies({ name: "__Host-mira-session" });
  const held = gate(),
    retried = gate();
  await page.route(
    route,
    async (request) => {
      const response = await request.fetch();
      retried.release();
      await held.wait;
      await request.fulfill({ response });
    },
    { times: 1 },
  );
  const replay = page.waitForResponse(route);
  await page.reload();
  await expect(page.getByRole("radio")).toHaveCount(0);
  await signIn(page);
  await retried.wait;
  try {
    await expect(page.locator("dl.stats")).toContainText("35 Fuß");
    await expect(page.locator("dl.stats")).toContainText("Vorläufig");
  } finally {
    held.release();
  }
  expect((await replay).request().postDataJSON()).toEqual(command);
  await expect(saved(page)).toBeVisible();
  await source(page, second);
  await expect(page.locator("dl.stats")).not.toContainText("Vorläufig");
  expect(rows()).toBe(changed);
  expect(
    fixture(
      "SELECT count(*) FROM app.count_receipts WHERE operation='" +
        command.operation +
        "'",
    ),
  ).toBe("1");
}
export function post(page: Page, read: Response, data: object, count = false) {
  return page.request.post(count ? "/api/character/count" : endpoint, {
    headers: {
      origin: new URL(page.url()).origin,
      "x-mira-character": read.headers()["x-mira-character"] ?? "",
      "x-mira-session": read.request().headers()["x-mira-session"] ?? "",
      "x-mira-request": count ? "correct-count" : "set-equipment",
    },
    data,
  });
}
export async function checkEquipmentReceipt(page: Page) {
  const read = await start(page);
  const dto = await read.json();
  const basis = dto.items.find(
    (i: { id: string }) => i.id === second,
  ).equipmentBasis;
  const request = {
    operation: randomUUID(),
    item: second,
    basis,
    equipped: true,
  };
  const save = () => post(page, read, request);
  fixture(
    "ALTER TABLE app.count_receipts ADD CONSTRAINT force_failure CHECK (outcome<>'saved') NOT VALID",
  );
  try {
    expect((await save()).status()).toBe(503);
  } finally {
    fixture("ALTER TABLE app.count_receipts DROP CONSTRAINT force_failure");
  }
  expect(rows()).toBe(original);
  const [a, b] = await Promise.all([save(), save()]);
  for (const reply of [a, b])
    expect(await reply.json()).toEqual({ outcome: "saved" });
  expect(rows()).toBe(changed);
  expect(
    await (await post(page, read, { ...request, equipped: false })).json(),
  ).toEqual({ outcome: "invalid" });
  const count = {
    operation: request.operation,
    item: "new",
    amount: 1,
    definitionId: dto.stackOptions[0].id,
    basis: dto.stackOptions[0].basis,
  };
  expect(await (await post(page, read, count, true)).json()).toEqual({
    outcome: "invalid",
  });
  const other = randomUUID();
  expect(
    await (await post(page, read, { ...count, operation: other }, true)).json(),
  ).toMatchObject({ outcome: "saved", item: expect.any(String) });
  expect(
    await (await post(page, read, { ...request, operation: other })).json(),
  ).toEqual({ outcome: "invalid" });
  fixture(`DELETE FROM app.items WHERE id='${second}'`);
  expect(await (await save()).json()).toEqual({ outcome: "saved" });
  expect(
    await (
      await post(page, read, { ...request, operation: randomUUID() })
    ).json(),
  ).toEqual({ outcome: "unavailable" });
  expect(
    fixture("SELECT equipped,revision FROM app.items WHERE id='" + first + "'"),
  ).toBe("f|1");
}
export async function checkEquipmentAccess(page: Page) {
  await start(page);
  await prepare(page);
  const held = gate(),
    sent = gate(),
    released = gate();
  let requests = 0;
  await page.route(route, async (r) => {
    requests++;
    const response = await r.fetch();
    expect(response.status()).toBe(200);
    sent.release();
    await held.wait;
    await r.fulfill({ response });
    released.release();
  });
  await confirm(page).click();
  await sent.wait;
  await button(page, "Diesen Browser abmelden").click();
  await button(page, "Trotzdem abmelden").click();
  await signIn(page, "Jo@example.test");
  const empty = page.getByRole("heading", { name: "Noch keine Figur" });
  await expect(empty).toBeVisible();
  held.release();
  await released.wait;
  await page.reload();
  await expect(empty).toBeVisible();
  await expect(
    page.getByText(/Mondstiefel|Ausrüstung gespeichert/),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.endsWith(":equipment")),
    ),
  ).toEqual([]);
  expect(requests).toBe(1);
  expect(rows()).toBe(changed);
}
export async function checkEquipmentRevocation(page: Page) {
  const read = await start(page);
  await prepare(page);
  const held = gate(),
    sent = gate(),
    released = gate();
  let requests = 0;
  await page.route(route, async (r) => {
    requests++;
    const response = await r.fetch();
    expect(response.status()).toBe(200);
    sent.release();
    await held.wait;
    await r.fulfill({ response });
    released.release();
  });
  const original = page.waitForRequest(route);
  await confirm(page).click();
  await sent.wait;
  const owner = fixture("SELECT owner_id FROM app.characters");
  try {
    fixture(
      "UPDATE app.characters SET owner_id=(SELECT id FROM app.accounts WHERE lower(email)='jo@example.test')",
    );
    expect(
      (await post(page, read, (await original).postDataJSON())).status(),
    ).toBe(404);
    await page.getByRole("button", { name: /^Verbunden/ }).click();
    await button(page, "Jetzt aktualisieren").click();
    await expect(
      page.getByRole("heading", { name: "Figur nicht verfügbar" }),
    ).toBeVisible();
    held.release();
    await released.wait;
    await page.clock.fastForward(5000);
    await expect(
      page.getByText(/Mondstiefel|Ausrüstung gespeichert/),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() =>
        Object.keys(localStorage).some((k) => k.endsWith(":equipment")),
      ),
    ).toBe(false);
    expect(requests).toBe(1);
  } finally {
    fixture("UPDATE app.characters SET owner_id='" + owner + "'");
  }
}
export async function checkEquipmentConflict(page: Page) {
  const read = await start(page);
  const dto = await read.json();
  function command(id: string) {
    return {
      item: id,
      operation: randomUUID(),
      equipped: true,
      basis: dto.items.find((i: { id: string }) => i.id === id).equipmentBasis,
    };
  }
  const foreign = randomUUID(),
    context = randomUUID(),
    foreignDefinition = randomUUID(),
    character = randomUUID();
  fixture(`INSERT INTO app.rule_contexts(id) VALUES ('${context}');
    INSERT INTO homebrew.entries(id,rule_context_id,type,data)
    SELECT '${foreignDefinition}','${context}',type,data FROM homebrew.entries WHERE id='${definition}';
    INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version)
    SELECT '${character}',(SELECT id FROM app.accounts WHERE lower(email)='jo@example.test'),'${context}','Foreign',data,schema_version FROM app.characters;
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
    VALUES ('${foreign}','${character}','${foreignDefinition}',1,false,false)`);
  try {
    for (const item of [foreign, randomUUID()]) {
      expect(
        await (await post(page, read, { ...command(second), item })).json(),
      ).toEqual({ outcome: "unavailable" });
    }
    expect(
      fixture(
        "SELECT equipped,revision FROM app.items WHERE id='" + foreign + "'",
      ),
    ).toBe("f|1");
  } finally {
    fixture(`DELETE FROM app.items WHERE id='${foreign}';
      DELETE FROM app.characters WHERE id='${character}';
      DELETE FROM homebrew.entries WHERE id='${foreignDefinition}';
      DELETE FROM app.rule_contexts WHERE id='${context}'`);
  }
  const replies = await Promise.all(
    [first, second].map(
      async (id) =>
        (await (await post(page, read, command(id))).json()).outcome,
    ),
  );
  expect(replies.sort()).toEqual(["conflict", "saved"]);
  expect(
    fixture(
      "SELECT count(*) FILTER(WHERE equipped),sum(revision) FROM app.items",
    ),
  ).toBe("1|3");
  fixture(
    "UPDATE app.items SET equipped=false,revision=revision+1; UPDATE homebrew.entries SET data=jsonb_set(data,'{speedBonusFeet}','9007199254740991'),revision=revision+1 WHERE id='" +
      definition +
      "'",
  );
  const next = page.waitForResponse("**/api/character");
  await page.reload();
  const fresh = await next;
  const basis = (await fresh.json()).items.find(
    (i: { id: string }) => i.id === second,
  ).equipmentBasis;
  const before = rows();
  expect(
    await (await post(page, fresh, { ...command(second), basis })).json(),
  ).toEqual({ outcome: "invalid" });
  expect(rows()).toBe(before);
}
