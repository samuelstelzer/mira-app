import { randomUUID } from "node:crypto";
import { expect, test, type Page, type Response } from "@playwright/test";
import { button, post, row, signIn, submit } from "./boots";
import { pauseClock } from "./recovery";
import { refresh } from "./inventory";
import { fixture } from "./sheetFixture";

const leather = "00000000-0000-4000-8000-000000000104";
const plate = "00000000-0000-4000-8000-000000000122";
const shield = "00000000-0000-4000-8000-000000000124";
const rows = () =>
  fixture(
    "SELECT right(id::text,3),equipped,attuned,revision FROM app.items ORDER BY id",
  );
const ac = (page: Page) => page.locator("dl.stats dd").first();
const inventory = (page: Page) => page.locator("section.inventory");
const form = (page: Page) => inventory(page).locator("form");
async function open(
  page: Page,
  other: Page,
  mode: "ready" | "race" | "return",
) {
  const returning = mode === "return";
  fixture(`DELETE FROM app.items WHERE id IN ('${plate}','${shield}');
    DELETE FROM homebrew.entries WHERE id IN ('00000000-0000-4000-8000-000000000121','00000000-0000-4000-8000-000000000123');
    UPDATE app.items SET equipped=true,revision=1 WHERE id='00000000-0000-4000-8000-000000000105';
    UPDATE app.characters SET data=jsonb_set(data,'{baseAbilities,dexterity}','${returning ? 15 : 13}');
    UPDATE app.items SET equipped=${mode !== "race"}, revision=1,local_name='Leder +1' WHERE id='${leather}';
    INSERT INTO homebrew.entries(id,rule_context_id,type,data) VALUES
      ('00000000-0000-4000-8000-000000000121','00000000-0000-4000-8000-000000000100','item',
      '{"spells":[],"armorClass":{"base":18,"modifiers":[]}${returning ? ', "armorClassBonus":3' : ""},"translations":{"de":{"name":"Platte"},"en":{"name":"Plate"}}}'),
      ('00000000-0000-4000-8000-000000000123','00000000-0000-4000-8000-000000000100','item',
      '{"spells":[],"armorClassBonus":2,"translations":{"de":{"name":"Schild der Wintersturmlichtungswächterin"},"en":{"name":"Shield of the Winterstorm Glade Warden"}}}');
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
    SELECT '${plate}',id,'00000000-0000-4000-8000-000000000121',1,false,false FROM app.characters;
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
    SELECT '${shield}',id,'00000000-0000-4000-8000-000000000123',1,false,false FROM app.characters`);
  await pauseClock(page);
  await pauseClock(other);
  await page.setViewportSize({ width: 320, height: 820 });
  const read = page.waitForResponse("**/api/character");
  await page.goto("/sheet");
  await other.goto("/sheet");
  await signIn(other);
  for (const device of [page, other])
    await expect(ac(device)).toHaveText(
      returning ? "17" : mode === "ready" ? "16" : "13",
    );
  return read;
}
async function prepare(page: Page, id: string, active = false) {
  await row(page, id).tap();
  await button(page, active ? "Ablegen" : "Anlegen").tap();
}
async function change(
  page: Page,
  id: string,
  active: boolean,
  before: number,
  after: number,
) {
  await prepare(page, id, active);
  await expect(form(page)).toContainText(
    "Rüstungsklasse · " + before + " → " + after,
  );
  await expect(ac(page)).toHaveText(String(before));
  await submit(page);
  await expect(ac(page)).toHaveText(String(after));
}
async function conflict(
  page: Page,
  id: string,
  active: string,
  read: Response,
) {
  const before = rows();
  await prepare(page, id);
  await expect(form(page).getByRole("alert")).toContainText("Lege zuerst");
  await expect(form(page).getByRole("alert")).toContainText(active.slice(-6));
  await expect(button(page, "Änderung bestätigen")).toHaveCount(0);
  await button(page, "Eingabe verwerfen").tap();
  const basis = (await read.json()).items.find(
    (i: { id: string }) => i.id === id,
  ).equipmentBasis;
  const command = { item: id, basis, operation: randomUUID(), equipped: true };
  expect(await (await post(page, read, command)).json()).toEqual({
    outcome: "invalid",
  });
  expect(
    (
      await post(page, read, {
        ...command,
        operation: randomUUID(),
        exception: true,
      })
    ).status(),
  ).toBe(400);
  expect(rows()).toBe(before);
}
export async function checkArmor(page: Page, other: Page) {
  const read = await open(page, other, "ready");
  await expect(row(page, leather)).toHaveAccessibleName(
    /Angelegt.*Basis 12.*Geschicklichkeit \+3.*Bonus \+1/,
  );
  await conflict(page, plate, leather, read);
  const oldBasis = (await read.json()).items.find(
    (item: { id: string }) => item.id === leather,
  ).equipmentBasis;
  fixture(
    "UPDATE app.characters SET data=jsonb_set(data,'{baseAbilities,dexterity}','15'),revision=revision+1",
  );
  const stale = await post(page, read, {
    item: leather,
    equipped: false,
    basis: oldBasis,
    operation: randomUUID(),
  });
  expect(await stale.json()).toEqual({ outcome: "conflict" });
  fixture(
    "UPDATE app.characters SET data=jsonb_set(data,'{baseAbilities,dexterity}','13'),revision=revision+1",
  );
  await page.reload();
  await expect(ac(page)).toHaveText("16");
  await change(page, leather, true, 16, 13);
  await change(page, plate, false, 13, 18);
  const updated = page.waitForResponse("**/api/character");
  await page.reload();
  await expect(ac(page)).toHaveText("18");
  await conflict(page, leather, plate, await updated);
  await change(page, shield, false, 18, 20);
  const saved = "104|f|f|2\n105|t|f|1\n122|t|f|2\n124|t|f|2";
  expect(rows()).toBe(saved);
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    for (const mode of ["dark", "light"]) {
      for (const english of [false, true]) {
        await button(page, english ? "Unequip" : "Ablegen").press("Enter");
        const confirm = button(
          page,
          english ? "Confirm change" : "Änderung bestätigen",
        );
        await expect(confirm).toBeFocused();
        await expect(confirm).not.toHaveCSS("outline-style", "none");
        await expect(form(page)).toContainText("20 → 18");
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
        await expect(ac(page)).toHaveText("20");
        await button(page, english ? "Deutsch" : "English").tap();
      }
      await page.getByRole("switch").tap();
    }
  }
  await page.reload();
  await refresh(other);
  for (const device of [page, other]) {
    await expect(ac(device)).toHaveText("20");
    await expect(row(device, plate)).toHaveAccessibleName(/Angelegt.*Basis 18/);
    await expect(row(device, shield)).toHaveAccessibleName(
      /Angelegt.*Bonus \+2/,
    );
    await expect(row(device, leather)).toHaveAccessibleName(/Abgelegt/);
  }
  expect(rows()).toBe(saved);
}
export async function checkConcurrentArmor(page: Page, other: Page) {
  await open(page, other, "race");
  await prepare(page, leather);
  await prepare(other, plate);
  const endpoint = "**/api/character/equipment";
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  let waiting = 0;
  for (const device of [page, other])
    await device.route(
      endpoint,
      async (route) => {
        if (++waiting === 2) release();
        await ready;
        await route.continue();
      },
      { times: 1 },
    );
  const replies = await Promise.all(
    [page, other].map(async (device) => {
      const response = device.waitForResponse(endpoint);
      await button(device, "Änderung bestätigen").tap();
      return (await (await response).json()).outcome;
    }),
  );
  expect([...replies].sort()).toEqual(["conflict", "saved"]);
  const first = replies[0] === "saved";
  await expect(
    inventory(first ? other : page).getByRole("alert"),
  ).toContainText("Lege zuerst");
  await expect(inventory(first ? page : other)).toContainText(
    "Ausrüstung gespeichert",
  );
  expect(rows()).toBe(
    first
      ? "104|t|f|2\n105|t|f|1\n122|f|f|1\n124|f|f|1"
      : "104|f|f|1\n105|t|f|1\n122|t|f|2\n124|f|f|1",
  );
  for (const device of [page, other]) {
    await device.reload();
    await expect(ac(device)).toHaveText(first ? "16" : "18");
  }
  fixture(
    `UPDATE app.items SET equipped=true WHERE id IN ('${leather}','${plate}')`,
  );
  const denied = page.waitForResponse("**/api/character");
  await page.reload();
  expect((await denied).status()).toBe(500);
  await expect(row(page, leather)).toHaveCount(0);
}
export async function checkIndependentEquipment(page: Page, other: Page) {
  await open(page, other, "ready");
  const boots = "00000000-0000-4000-8000-000000000105";
  const endpoint = "**/api/character/equipment";
  const requests: object[] = [];
  await page.route(
    endpoint,
    async (route) => {
      const command = route.request().postDataJSON();
      requests.push(command);
      if (command.item === boots)
        expect(await (await route.fetch()).json()).toEqual({
          outcome: "saved",
        });
      await route.abort();
    },
    { times: 2 },
  );
  await prepare(page, boots, true);
  await button(page, "Änderung bestätigen").tap();
  await expect(page.getByText(/Antwort fehlt/)).toHaveCount(1);
  await prepare(page, shield);
  await button(page, "Änderung bestätigen").tap();
  await expect(page.getByText(/Antwort fehlt/)).toHaveCount(2);
  await expect(ac(page)).toContainText("18");
  await expect(
    page.locator("dl.stats small").filter({ hasText: "Vorläufig" }),
  ).toHaveCount(2);
  await expect(page.locator("dl.stats")).toContainText("30 Fuß");
  expect(rows()).toBe("104|t|f|1\n105|f|f|2\n122|f|f|1\n124|f|f|1");
  await page.context().clearCookies({ name: "__Host-mira-session" });
  const replay: object[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/character/equipment"))
      replay.push(r.postDataJSON());
  });
  await page.reload();
  await signIn(page);
  await expect(page.getByText(/Ausrüstung gespeichert/)).toHaveCount(2);
  expect(replay).toEqual(expect.arrayContaining(requests));
  await refresh(other);
  for (const device of [page, other]) {
    await expect(ac(device)).toHaveText("18");
    await expect(device.locator("dl.stats")).toContainText("30 Fuß");
    await expect(device.locator("dl.stats")).not.toContainText("Vorläufig");
  }
  expect(rows()).toBe("104|t|f|1\n105|f|f|2\n122|f|f|1\n124|t|f|2");
}
export async function checkReturnArmor(page: Page, other: Page) {
  await open(page, other, "return");
  await change(other, leather, true, 17, 14);
  await change(other, plate, false, 14, 21);
  await expect(ac(page)).toHaveText("17");
  await refresh(page);
  await other.reload();
  for (const device of [page, other]) {
    await expect(ac(device)).toHaveText("21");
    await expect(row(device, plate)).toHaveAccessibleName(
      /Angelegt.*Basis 18.*Bonus \+3/,
    );
  }
  expect(rows()).toBe("104|f|f|2\n105|t|f|1\n122|t|f|2\n124|f|f|1");
}
