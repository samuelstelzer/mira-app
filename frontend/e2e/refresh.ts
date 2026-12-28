import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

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
  const before = fixture(snapshot);
  const start = Date.UTC(2026, 11, 28);
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 60_000);
  await page.setViewportSize({ width: 320, height: 800 });
  let reads = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/character") reads++;
  });
  await page.goto("/");
  const previous = page.getByText("35 Fuß", { exact: true });
  const current = page.getByText("30 Fuß", { exact: true });
  await expect(previous).toBeVisible();
  expect(fixture(snapshot)).toBe(before);
  expect(
    fixture(`UPDATE app.items SET equipped=false, revision=revision+1
    WHERE id='00000000-0000-4000-8000-000000000105' AND equipped
    RETURNING revision`),
  ).toBe("2");
  const changed = fixture(snapshot);
  await page.clock.runFor(500);
  await expect(previous).toBeVisible();
  expect(reads).toBe(1);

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
      path: test.info().outputPath("refresh.jpg"),
      fullPage: true,
    });
  } finally {
    release();
  }
  await expect(current).toBeVisible();
  await expect(previous).toHaveCount(0);
  expect(reads).toBe(2);
  const reconnected = page.waitForResponse("**/api/character");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  expect((await reconnected).status()).toBe(200);
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.clock.fastForward(120_000);
  await expect(current).toBeVisible();
  expect(reads).toBe(3);
  expect(fixture(snapshot)).toBe(changed);
}
