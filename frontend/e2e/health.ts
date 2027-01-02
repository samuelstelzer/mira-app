import { test, expect, type Page } from "@playwright/test";
import { withHealthDatabase } from "./healthDatabase";

async function balances(
  page: Page,
  current: string,
  max: string,
  temporary: string,
  bloodied = false,
) {
  const header = page.locator("main header");
  await expect(header.locator("b,strong")).toHaveText([
    current,
    max,
    temporary,
  ]);
  await expect(header.getByText("Bloodied")).toHaveCount(bloodied ? 1 : 0);
  await expect(header.getByText(/^(Gespeichert|Saved)$/)).toBeVisible();
  await expect(
    page.getByRole("definition").filter({ hasText: /^\+4$/ }),
  ).toBeVisible();
}
async function refresh(page: Page, touch: boolean) {
  const open = page.getByRole("button", { name: /^(Connected|Verbunden)$/ });
  const update = page.getByRole("button", {
    name: /^(Jetzt aktualisieren|Refresh now)$/,
  });
  if (touch) await open.tap();
  else await open.press("Enter");
  await expect(update).toBeVisible();
  const response = page.waitForResponse("**/api/character");
  if (touch) await update.tap();
  else await update.press("Enter");
  expect((await response).status()).toBe(200);
  await expect(open).toBeFocused();
}

export async function checkHealth(phone: Page, desktop: Page) {
  await withHealthDatabase((fixture) => checkBalances(phone, desktop, fixture));
}

async function checkBalances(
  phone: Page,
  desktop: Page,
  fixture: (sql: string) => Promise<string>,
) {
  const snapshot = process.env.MIRA_TEST_SNAPSHOT;
  if (!snapshot) throw Error("Missing snapshot");
  await phone.setViewportSize({ width: 320, height: 800 });
  await fixture(
    `UPDATE app.characters SET data=data || '{"health":{"current":35,"temporary":5,"temporaryExpiry":"longRest"},"hitPointBonus":{"once":8,"perLevel":2}}',revision=revision+1`,
  );
  const start = await fixture(snapshot);
  for (const page of [phone, desktop]) {
    const read = page.waitForResponse("**/api/character");
    await page.goto("/sheet");
    const dto = await (await read).json();
    expect(dto.character.health).toEqual({
      current: 35,
      temporary: 5,
      temporaryExpiry: "longRest",
    });
    expect(dto.character).not.toHaveProperty("bloodied");
    await balances(page, "35", "60", "5");
    if (page === phone)
      await page.screenshot({
        path: test.info().outputPath("start.png"),
        fullPage: true,
      });
  }
  expect(await fixture(snapshot)).toBe(start);
  await fixture(
    `UPDATE app.characters SET data=data || '{"health":{"current":32,"temporary":0}}',revision=revision+1`,
  );
  const updated = await fixture(snapshot);
  for (const page of [phone, desktop]) {
    const mobile = page === phone;
    for (const alternate of [false, true]) {
      if (alternate) {
        await page.getByRole("button", { name: /^(English|Deutsch)$/ }).click();
        await page.getByRole("switch").click();
      }
      await refresh(page, mobile);
      await balances(page, "32", "60", "0");
      await page.screenshot({
        path: test
          .info()
          .outputPath(
            (mobile ? "phone" : "desktop") +
              (alternate ? "-light" : "-dark") +
              ".png",
          ),
        fullPage: true,
      });
    }
  }
  expect(await fixture(snapshot)).toBe(updated);
  await phone.getByRole("button", { name: "Deutsch" }).tap();
  await fixture(`INSERT INTO homebrew.entries(id,rule_context_id,type,data)
    SELECT '00000000-0000-4000-8000-000000000121',rule_context_id,'item','{"spells":[],"constitutionBonus":2}' FROM app.characters;
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
    SELECT '00000000-0000-4000-8000-000000000122',id,'00000000-0000-4000-8000-000000000121',1,true,false FROM app.characters`);
  for (const equipped of [true, false]) {
    if (!equipped)
      await fixture(
        "UPDATE app.items SET equipped=false,revision=revision+1 WHERE id='00000000-0000-4000-8000-000000000122'",
      );
    const before = await fixture(snapshot);
    await refresh(phone, true);
    await balances(phone, "32", equipped ? "65" : "60", "0", equipped);
    expect(await fixture(snapshot)).toBe(before);
  }
  for (const [current, maximum, low] of [
    [30, 60, false],
    [29, 60, true],
    [30, 61, true],
    [31, 61, false],
    [61, 61, false],
    [0, 61, true],
    [undefined, 61, false],
  ] as const) {
    const data = JSON.stringify({
      health: { current, temporary: 9 },
      hitPointBonus: { once: maximum - 52, perLevel: 2 },
    });
    await fixture(
      `UPDATE app.characters SET data=data || '${data}',revision=revision+1`,
    );
    const before = await fixture(snapshot);
    await refresh(phone, true);
    await balances(
      phone,
      String(current ?? "Unbekannt"),
      String(maximum),
      "9",
      low,
    );
    expect(await fixture(snapshot)).toBe(before);
    if (current === 29)
      await phone.screenshot({
        path: test.info().outputPath("bloodied.png"),
        fullPage: true,
      });
  }
  await fixture(
    `UPDATE app.characters SET data=jsonb_set(data,'{levels,1,hitPointRoll}','"unknown"') || '{"health":{"current":1}}',revision=revision+1`,
  );
  const incomplete = await fixture(snapshot);
  await phone.reload();
  await balances(phone, "1", "Unbekannt", "Unbekannt");
  expect(await fixture(snapshot)).toBe(incomplete);
  await phone.screenshot({
    path: test.info().outputPath("unknown.png"),
    fullPage: true,
  });
  for (const invalid of [
    `jsonb_set(data,'{levels,1,hitPointRoll}','6') || '{"health":{"current":62}}'`,
    "data #- '{levels,1,hitPointRoll}'",
  ]) {
    await fixture(
      "UPDATE app.characters SET data=" + invalid + ", revision=revision+1",
    );
    const before = await fixture(snapshot);
    const response = phone.waitForResponse("**/api/character");
    await phone.reload();
    const failure = await response;
    expect(failure.status()).toBe(500);
    expect(await failure.json()).toEqual({
      code: "character_invalid",
    });
    await expect(phone.locator("main header")).toHaveCount(0);
    expect(await fixture(snapshot)).toBe(before);
  }
}
