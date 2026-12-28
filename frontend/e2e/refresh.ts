import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { checkConnection } from "./connection";
import { pauseClock } from "./recovery";

function fixture(sql: string) {
  const project = process.env.MIRA_TEST_PROJECT;
  if (!project || !/^mira-app-test-[0-9a-f]{32}$/.test(project))
    throw new Error("Missing isolated refresh project");
  return execFileSync(
    "docker",
    [
      "exec",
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
  await page.goto("/");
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
  const request = page.waitForRequest("**/api/character");
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  try {
    await request;
    await expect(page.getByRole("status")).toHaveText(
      "Spielstand wird aktualisiert …",
    );
    await expect(previous).toBeVisible();
    await expect(current).toHaveCount(0);
    await page.screenshot({
      path: test.info().outputPath(equipment + "-refresh.jpg"),
      fullPage: true,
    });
  } finally {
    release();
  }
  await expect(current).toBeVisible();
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
