import { test, expect, type Page } from "@playwright/test";
import { at, sql, start } from "./sessionFixture";

const button = (page: Page) =>
  page.getByRole("button", { name: "Spielabend starten" });
async function open(page: Page, jo = false) {
  await page.goto("/");
  await page
    .getByLabel("E-Mail-Adresse")
    .fill(jo ? "Jo@example.test" : "Sam.a+Table@example.test");
  await page.locator("input[name=password]").fill("Café at the table ");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: jo ? "Sora" : "Nera" }),
  ).toBeVisible();
  await expect(button(page)).toBeEnabled();
}
async function proposal(page: Page) {
  const session = (await (await page.request.get("/api/session")).json())
    .signOutId;
  const read = await page.request.get("/api/character", {
    headers: { "X-Mira-Session": session },
  });
  return {
    "X-Mira-Session": session,
    "X-Mira-Character": read.headers()["x-mira-character"] ?? "",
    "X-Mira-Start": read.headers()["x-mira-start"] ?? "",
    "X-Mira-Request": "start-play",
    Origin: new URL(page.url()).origin,
  };
}
const count = () => sql("SELECT count(*) FROM app.play_sessions");
test.beforeEach(() => {
  at(0);
  sql(`DROP TRIGGER IF EXISTS play_probe ON app.play_sessions;
    DROP FUNCTION IF EXISTS app.wait_for_both();
    DROP FUNCTION IF EXISTS app.rollback_play();
    DROP SEQUENCE IF EXISTS app.arrivals;
    DELETE FROM app.play_sessions;
    UPDATE app.characters c SET owner_id=s.owner_id,name=s.name,revision=s.revision
      FROM app.play_test_characters s WHERE c.id=s.id;
    UPDATE app.items i SET equipped=s.equipped,revision=s.revision
      FROM app.play_test_items s WHERE i.id=s.id`);
});

test("starts once from concurrent phones and returns with the same starting state", async ({
  page,
  browser,
}, info) => {
  const other = await browser.newPage({ locale: "de-DE" });
  await page.setViewportSize({ width: 320, height: 820 });
  await Promise.all([open(page), open(other)]);
  await expect(page.getByText("Spielabend 1")).toBeVisible();
  await expect(page.getByText("Ohne Spielreihe")).toBeVisible();
  await page.screenshot({ path: info.outputPath("start.png"), fullPage: true });
  // Force both real transactions to reach INSERT before either can finish.
  sql(`CREATE SEQUENCE app.arrivals;
 CREATE FUNCTION app.wait_for_both() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
 BEGIN
 PERFORM nextval('app.arrivals');
 FOR i IN 1..160 LOOP
 IF (SELECT last_value FROM app.arrivals)>=2 THEN RETURN NEW; END IF;
 PERFORM pg_sleep(0.05);
 END LOOP;
 RAISE EXCEPTION 'Missing parallel insert';
 END $$;
 CREATE TRIGGER play_probe BEFORE INSERT ON app.play_sessions FOR EACH ROW EXECUTE FUNCTION app.wait_for_both()`);
  const before = sql(
    "SELECT id,xmin,revision FROM app.characters UNION ALL SELECT id,xmin,revision FROM app.items ORDER BY id",
  );
  const replies = Promise.all(
    [page, other].map((p) =>
      p.waitForResponse((r) => r.url().endsWith("/api/play")),
    ),
  );
  await Promise.all([button(page).tap(), button(other).press("Enter")]);
  expect((await replies).map((r) => r.status())).toEqual([204, 204]);
  expect(sql("SELECT last_value FROM app.arrivals")).toBe("2");
  for (const tab of [page, other]) {
    await expect(tab.getByText("Aktiv · Gespeichert")).toBeVisible();
    await tab.reload();
    await expect(tab.getByText("Spielabend 1")).toBeVisible();
    await expect(tab.locator(".play time")).toHaveCount(2);
    for (const time of await tab.locator(".play time").all())
      await expect(time).toHaveAttribute(
        "datetime",
        new Date(start).toISOString(),
      );
  }
  expect(count()).toBe("1");
  expect(
    sql(
      "SELECT id,xmin,revision FROM app.characters UNION ALL SELECT id,xmin,revision FROM app.items ORDER BY id",
    ),
  ).toBe(before);
  expect(
    sql(
      `SELECT starting_state->'character'->>'name',jsonb_array_length(starting_state->'items'),number,started_at=last_activity_at FROM app.play_sessions`,
    ),
  ).toBe("Nera|2|1|t");
  const saved = sql("SELECT xmin,starting_state FROM app.play_sessions");
  sql(
    "UPDATE app.characters SET name='Nera II',revision=revision+1 WHERE name='Nera'; UPDATE app.items SET revision=revision+1,equipped=false WHERE character_id IN(SELECT character_id FROM app.play_sessions)",
  );
  await page.reload();
  await expect(page.getByRole("heading", { name: "Nera II" })).toBeVisible();
  expect(sql("SELECT xmin,starting_state FROM app.play_sessions")).toBe(saved);
  await other.getByRole("switch").click();
  await other.getByRole("button", { name: "English" }).click();
  await expect(other.getByText("Active · Saved")).toBeVisible();
  await other.screenshot({
    path: info.outputPath("active.png"),
    fullPage: true,
  });
  await other.close();
});

test("reconciles a lost response and rejects altered targets and cross-origin writes", async ({
  page,
  browser,
}, info) => {
  const other = await browser.newPage({ locale: "de-DE" });
  await open(page);
  await open(other, true);
  const own = await proposal(page),
    foreign = await proposal(other);
  for (const [change, status] of [
    [{ "X-Mira-Character": foreign["X-Mira-Character"] }, 404],
    [{ "X-Mira-Start": foreign["X-Mira-Start"] }, 409],
    [{ Origin: "https://other.test" }, 403],
    [{ "X-Mira-Session": foreign["X-Mira-Session"] }, 401],
  ] as const) {
    expect(
      (
        await page.request.post("/api/play", { headers: { ...own, ...change } })
      ).status(),
    ).toBe(status);
  }
  expect(
    (
      await page.request.post("/api/play", {
        headers: own,
        data: { owner: "jo" },
      })
    ).status(),
  ).toBe(400);
  expect(count()).toBe("0");
  await page.route("**/api/play", async (route) => {
    expect((await route.fetch()).status()).toBe(204);
    await route.abort();
  });
  await button(page).click();
  await expect(page.getByText(/Start unbestätigt/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("uncertain.png") });
  await expect(
    page.getByRole("button", { name: "Start prüfen" }),
  ).toBeVisible();
  await expect(page.getByText("Aktiv · Gespeichert")).toBeVisible();
  at(1);
  expect(
    (await page.request.post("/api/play", { headers: own })).status(),
  ).toBe(204);
  await page.reload();
  await expect(page.getByText("Spielabend 1")).toBeVisible();
  expect(count()).toBe("1");
  await other.close();
});

test("keeps the open sheet offline, rejects a stale inventory and rolls back an interrupted insert", async ({
  page,
  context,
}, info) => {
  await open(page);
  await context.setOffline(true);
  await expect(button(page)).toBeDisabled();
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  await context.setOffline(false);
  await expect(button(page)).toBeEnabled();
  sql("UPDATE app.items SET revision=revision+1");
  await button(page).click();
  await expect(page.getByText(/Start abgelehnt/)).toBeVisible();
  await expect(button(page)).toBeEnabled();
  await page.screenshot({ path: info.outputPath("rejected.png") });
  expect(count()).toBe("0");
  sql(`CREATE FUNCTION app.rollback_play() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'rollback'; END $$;
 CREATE TRIGGER play_probe AFTER INSERT ON app.play_sessions FOR EACH ROW EXECUTE FUNCTION app.rollback_play()`);
  await button(page).click();
  await expect(page.getByText(/Start unbestätigt/)).toBeVisible();
  expect(count()).toBe("0");
  sql("DROP TRIGGER play_probe ON app.play_sessions");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Start wiederholen" }),
  ).toBeVisible();
  await expect(page.getByText("Aktiv · Gespeichert")).toBeVisible();
  expect(sql("SELECT number FROM app.play_sessions")).toBe("1");
});

test("stops a pending start when its basis changes and requires fresh confirmation", async ({
  page,
}) => {
  await open(page);
  await page.route("**/api/play", (r) => r.abort(), { times: 1 });
  await button(page).click();
  await expect(page.getByText(/Start unbestätigt/)).toBeVisible();
  sql("UPDATE app.characters SET revision=revision+1 WHERE name='Nera'");
  await page.reload();
  await expect(page.getByText(/Start abgelehnt/)).toBeVisible();
  await expect(button(page)).toBeEnabled();
  expect(count()).toBe("0");
  await button(page).click();
  await expect(page.getByText("Aktiv · Gespeichert")).toBeVisible();
});

test("discards a delayed start after sign-out and keeps the saved evening private", async ({
  page,
  context,
}) => {
  await open(page);
  const peer = await context.newPage();
  await peer.goto("/");
  await expect(button(peer)).toBeEnabled();
  let finish!: () => void;
  const reply = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/play", async (route) => {
    const saved = await route.fetch();
    expect(saved.status()).toBe(204);
    await reply;
    await route.fulfill({ response: saved });
  });
  await button(page).click();
  await expect.poll(count).toBe("1");
  await peer.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await peer.getByRole("button", { name: "Trotzdem abmelden" }).click();
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  finish();
  await open(page, true);
  await expect(page.locator("body")).not.toContainText(
    /Nera|Aktiv · Gespeichert/,
  );
  expect(count()).toBe("1");
  await peer.close();
});

test("clears a revoked target before a pending start can be repeated", async ({
  page,
}) => {
  await open(page);
  sql(
    "UPDATE app.characters SET owner_id=(SELECT id FROM app.accounts WHERE email='Jo@example.test') WHERE name='Nera'",
  );
  await button(page).click();
  await expect(
    page.getByRole("heading", { name: "Figur nicht verfügbar" }),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/Nera|Spielabend/);
  expect(count()).toBe("0");
});
