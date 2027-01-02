import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { begin, drafts, field, panel } from "./damage";
import { fixture } from "./sheetFixture";

function health(current: number) {
  fixture(
    `UPDATE app.characters SET data=data || '{"health":{"current":${current},"temporary":0},"hitPointBonus":{"once":8,"perLevel":2}}',revision=revision+1 WHERE name='Nera'`,
  );
}

test.beforeEach(async ({ page }) => {
  const clock = process.env.MIRA_TEST_CLOCK;
  if (!clock) throw Error("Missing test clock");
  writeFileSync(clock, String(Date.UTC(2026, 11, 30, 17)));
  health(35);
  await page.goto("/sheet");
  await page.getByLabel("E-Mail-Adresse").fill("Sam.a+Table@example.test");
  await page.locator("input[name=password]").fill("Café at the table ");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  await begin(page);
  await expect
    .poll(async () => (await drafts(page))[0]?.trim().length)
    .toBeGreaterThan(60);
});

test("reopening the same target waits for the latest edit in this document", async ({
  page,
}) => {
  const target = process.env.MIRA_TEST_NERA;
  if (!target) throw Error("Missing test target");
  const original = await drafts(page);
  await page.evaluate(() => {
    const encrypt = crypto.subtle.encrypt.bind(crypto.subtle);
    const gate = new Promise<void>((resolve) =>
      window.addEventListener("release-edit", () => resolve(), { once: true }),
    );
    crypto.subtle.encrypt = async (...args) => {
      crypto.subtle.encrypt = encrypt;
      await gate;
      return encrypt(...args);
    };
  });
  await field(page).fill("4");
  const read = page.waitForResponse("**/api/character");
  await page.evaluate((ref) => {
    location.hash = "character=" + ref;
  }, target);
  expect((await read).request().headers()["x-mira-character"]).toBe(target);
  await expect(panel(page)).toBeVisible();
  try {
    await expect(panel(page).getByRole("button")).toBeDisabled({
      timeout: 1500,
    });
    await expect(field(page)).toHaveCount(0);
    expect(await drafts(page)).toEqual(original);
  } finally {
    await page.evaluate(() => window.dispatchEvent(new Event("release-edit")));
  }
  await expect(field(page)).toHaveValue("4");
  const updated = await drafts(page);
  await field(page).fill("6");
  await expect.poll(() => drafts(page)).not.toEqual(updated);
  await page.reload();
  await expect(field(page)).toHaveValue("6");
});

test("keeps edits on the original basis when a newer refresh overtakes the first", async ({
  page,
}) => {
  let ready!: () => void, release!: () => void, finished!: () => void;
  const waiting = new Promise<void>((resolve) => {
    ready = resolve;
  });
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const done = new Promise<void>((resolve) => {
    finished = resolve;
  });
  await page.route(
    "**/api/character",
    async (route) => {
      const snapshot = await route.fetch();
      ready();
      await gate;
      await route.fulfill({ response: snapshot });
      finished();
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Verbunden" }).click();
  await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
  await waiting;
  const original = await drafts(page);
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") writes.push(request.url());
  });
  try {
    await expect(field(page)).toBeEditable({ timeout: 1500 });
    await field(page).fill("4");
    await expect(panel(page)).toContainText("31 / 60");
    await page.screenshot({
      path: test.info().outputPath("editing-during-refresh.png"),
      fullPage: true,
    });
    health(40);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(panel(page).locator("dd")).toHaveText([
      "35 / 60",
      "0",
      "40 / 60",
      "0",
    ]);
  } finally {
    release();
    await done;
  }
  await expect(field(page)).toHaveValue("4");
  await expect.poll(() => drafts(page)).not.toEqual(original);
  const beforeReview = await drafts(page);
  await panel(page)
    .getByRole("button", { name: "Behalten und prüfen" })
    .click();
  await expect(panel(page)).toContainText("36 / 60");
  await expect.poll(() => drafts(page)).not.toEqual(beforeReview);
  await page.reload();
  await expect(field(page)).toHaveValue("4");
  await expect(panel(page)).toContainText("36 / 60");
  expect(writes).toEqual([]);
});
