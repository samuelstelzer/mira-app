import { visibility } from "./visibility";
import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { checkConnection } from "./connection";
import { pauseClock } from "./recovery";

export function fixture(sql: string, detached = false) {
  const project = process.env.MIRA_TEST_PROJECT;
  if (!project || !/^mira-app-test-[0-9a-f]{32}$/.test(project))
    throw new Error("Missing isolated refresh project");
  return execFileSync(
    "docker",
    [
      "exec",
      ...(detached ? ["-d"] : []),
      project + "-db-1",
      "sh",
      "/migrator-psql.sh",
      "-qAt",
      "-c",
      "SET ROLE mira_owner",
      "-c",
      sql,
    ],
    { encoding: "utf8" },
  ).trim();
}

export async function checkRefresh(page: Page) {
  const snapshot = process.env.MIRA_TEST_SNAPSHOT;
  if (!snapshot) throw new Error("Missing snapshot query");
  fixture(`INSERT INTO homebrew.entries(id,rule_context_id,type,data)
    VALUES('00000000-0000-4000-8000-000000000121','00000000-0000-4000-8000-000000000100',
    'item','{"spells":[],"armorClass":{"base":18,"modifiers":[]},"armorClassBonus":3}');
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
    SELECT '00000000-0000-4000-8000-000000000122',id,'00000000-0000-4000-8000-000000000121',1,false,false
    FROM app.characters`);
  const before = fixture(snapshot);
  const start = await pauseClock(page);
  await page.setViewportSize({ width: 320, height: 800 });
  let reads = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/character") {
      expect(request.method()).toBe("GET");
      reads++;
    }
  });
  await page.goto("/sheet");
  await expect(page.getByText("17", { exact: true })).toBeVisible();
  await expect(page.locator("mark")).toHaveCount(0);
  expect(fixture(snapshot)).toBe(before);
  await checkConnection(page, start);
  expect(reads).toBe(1);
  const manual = page.waitForResponse("**/api/character");
  await page.getByRole("button", { name: "Jetzt aktualisieren" }).tap();
  expect((await manual).status()).toBe(200);
  await expect(page.getByRole("button", { name: "Verbunden" })).toBeFocused();
  await expect(page.locator("mark")).toHaveCount(0);
  expect(fixture(snapshot)).toBe(before);
  await page.setViewportSize({ width: 320, height: 800 });
  expect(
    fixture(`UPDATE app.items SET equipped=NOT equipped, revision=revision+1
    WHERE (id='00000000-0000-4000-8000-000000000104' AND equipped)
       OR (id='00000000-0000-4000-8000-000000000122' AND NOT equipped)
    RETURNING revision`).split(/\r?\n/),
  ).toEqual(["2", "2"]);
  const armored = fixture(snapshot);
  await checkReturn(page, "17", "21", "armor");
  expect(reads).toBe(4);
  expect(fixture(snapshot)).toBe(armored);
  expect(
    fixture(`UPDATE app.items SET equipped=false, revision=revision+1
    WHERE id='00000000-0000-4000-8000-000000000105' AND equipped
    RETURNING revision`),
  ).toBe("2");
  const changed = fixture(snapshot);
  await checkReturn(page, "35 Fuß", "30 Fuß", "boots");
  await page.clock.fastForward(120_000);
  expect(reads).toBe(6);
  await page.reload();
  await expect(page.getByText("21", { exact: true })).toBeVisible();
  await expect(page.getByText("30 Fuß", { exact: true })).toBeVisible();
  await expect(page.locator("mark")).toHaveCount(0);
  expect(reads).toBe(7);
  expect(fixture(snapshot)).toBe(changed);
  await checkConcurrentRead(page, snapshot);
}

async function checkReturn(
  page: Page,
  from: string,
  to: string,
  equipment: string,
) {
  const previous = page.getByText(from, { exact: true });
  const current = page.getByText(to, { exact: true });
  await page.clock.runFor(500);
  await expect(previous).toBeVisible();

  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/character",
    async (route) => {
      const response = await route.fetch();
      await pending;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  const covered = equipment === "armor";
  if (covered) {
    await page.getByRole("button", { name: "Verbunden" }).tap();
    await expect(page.locator(".masthead time")).toBeVisible();
    await visibility(page, true);
    await expect(page.locator(".masthead aside")).toHaveCount(0);
    await expect(page.getByText("Mira Thalwind")).toHaveCount(0);
  }
  const request = page.waitForRequest("**/api/character");
  await visibility(page, false);
  try {
    await request;
    if (covered) {
      await expect(page.locator(".masthead aside")).toHaveCount(0);
      await expect(previous).toHaveCount(0);
      await expect(current).toHaveCount(0);
    } else {
      await expect(page.getByRole("status")).toHaveText(
        "Spielstand wird aktualisiert …",
      );
      await expect(previous).toBeVisible();
      await expect(current).toHaveCount(0);
    }
    await page.screenshot({
      path: test.info().outputPath(equipment + "-refresh.jpg"),
      fullPage: true,
    });
  } finally {
    release();
  }
  await expect(current).toBeVisible();
  await expect(page.locator(".masthead button[aria-expanded]")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(previous).toHaveCount(0);
  await expect(page.locator("mark")).toHaveText([to]);
  await expect(page.locator("mark")).toHaveCSS(
    "text-decoration-line",
    "underline",
  );
  await page.screenshot({
    path: test.info().outputPath(equipment + "-changed.jpg"),
    fullPage: true,
  });
  const reconnected = page.waitForResponse("**/api/character");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  expect((await reconnected).status()).toBe(200);
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(page.locator("mark")).toHaveCount(0);
  await expect(current).toBeVisible();
}

async function checkConcurrentRead(page: Page, snapshot: string) {
  // Hold the inventory read after character selection. Commit all four changes
  // only once the real application connection is waiting on this lock.
  const table = "relation='app.items'::regclass";
  fixture(
    `BEGIN;
    SET LOCAL statement_timeout = '15s';
    LOCK app.items IN ACCESS EXCLUSIVE MODE;
    INSERT INTO app.rule_contexts(id) VALUES ('00000000-0000-4000-8000-000000000200');
    INSERT INTO app.rule_context_packages VALUES ('00000000-0000-4000-8000-000000000200','core','C');
    INSERT INTO app.rule_context_rule_sets VALUES ('00000000-0000-4000-8000-000000000200','core:rule-set:standard:2024');
    UPDATE app.characters SET name='Mira Westwind', revision=revision+1,
      data=data || '{"health":{"current":32,"temporary":0}}',
      rule_context_id='00000000-0000-4000-8000-000000000200';
    UPDATE homebrew.entries SET rule_context_id='00000000-0000-4000-8000-000000000200', revision=revision+1,
      data=CASE WHEN data ? 'speedBonusFeet' THEN jsonb_set(data,'{speedBonusFeet}','10') ELSE data END;
    UPDATE app.items SET equipped=true,revision=revision+1 WHERE id='00000000-0000-4000-8000-000000000105';
    DO $$
    BEGIN
      WHILE NOT EXISTS (SELECT FROM pg_locks WHERE ${table} AND mode='AccessShareLock' AND NOT granted)
      LOOP PERFORM pg_sleep(0.01); END LOOP;
    END $$;
    COMMIT;`,
    true,
  );
  await expect
    .poll(() =>
      fixture(
        `SELECT EXISTS (SELECT FROM pg_locks WHERE ${table} AND mode='AccessExclusiveLock' AND granted)`,
      ),
    )
    .toBe("t");
  async function reconnect() {
    const response = page.waitForResponse("**/api/character");
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    const result = await response;
    expect(result.status()).toBe(200);
    expect(result.request().headers()["x-mira-character"]).toBe(
      result.headers()["x-mira-character"],
    );
    return result.json();
  }
  const old = await reconnect();
  expect(old.character.health).toBeUndefined();
  expect(old.character.name).toBe("Mira Thalwind");
  expect(old.items).toContainEqual(
    expect.objectContaining({
      id: "00000000-0000-4000-8000-000000000105",
      equipped: false,
    }),
  );
  expect(old.definitions).toContainEqual(
    expect.objectContaining({ data: { spells: [], speedBonusFeet: 5 } }),
  );
  await expect(page.getByText("30 Fuß", { exact: true })).toBeVisible();
  expect(fixture("SELECT name FROM app.characters")).toBe("Mira Westwind");
  const after = fixture(snapshot);
  await reconnect();
  await expect(
    page.getByRole("heading", { name: "Mira Westwind" }),
  ).toBeVisible();
  await expect(page.locator("main header b")).toHaveText(["32", "0"]);
  await expect(page.getByText("40 Fuß", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("40 Fuß", { exact: true })).toBeVisible();
  expect(fixture(snapshot)).toBe(after);
}
