import { test, expect, type Page } from "@playwright/test";
import { visibility } from "./visibility";
import { at, sql, start, hour } from "./sessionFixture";

test.use({ timezoneId: "UTC" });

const button = (page: Page) =>
  page.getByRole("button", { name: "Spielabend starten" });
async function open(page: Page, jo = false, expected = "Spielabend starten") {
  await page.goto("/");
  await page
    .getByLabel("E-Mail-Adresse")
    .fill(jo ? "Jo@example.test" : "Sam.a+Table@example.test");
  await page.locator("input[name=password]").fill("Café at the table ");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: jo ? "Sora" : "Nera" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: expected })).toBeEnabled();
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
function waitForBoth(table: "play_sessions" | "play_transitions") {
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
 CREATE TRIGGER play_probe BEFORE INSERT ON app.${table} FOR EACH ROW EXECUTE FUNCTION app.wait_for_both()`);
}
const count = () => sql("SELECT count(*) FROM app.play_sessions");
test.beforeEach(() => {
  at(0);
  sql(`DROP TRIGGER IF EXISTS play_probe ON app.play_sessions;
    DROP TRIGGER IF EXISTS play_probe ON app.play_transitions;
    DELETE FROM app.play_transitions;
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
  waitForBoth("play_sessions");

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

const pause = (p: Page) => p.getByRole("button", { name: "Pausieren" });
const resume = (p: Page) => p.getByRole("button", { name: "Fortsetzen" });
const changes = () => sql("SELECT count(*) FROM app.play_transitions");
const untouched = () =>
  sql(
    "SELECT id,xmin,revision FROM app.characters UNION ALL SELECT id,xmin,revision FROM app.items ORDER BY id",
  );

test("pauses only on request and resumes the same hour on a second device", async ({
  page,
  browser,
  context,
}, info) => {
  at(2);
  await page.setViewportSize({ width: 320, height: 820 });
  await open(page);
  const own = await proposal(page);
  const before = untouched();
  await button(page).tap();
  await expect(pause(page)).toBeEnabled();
  const saved = sql("SELECT xmin,starting_state FROM app.play_sessions");
  await visibility(page, true);
  at(3);
  await visibility(page, false);
  await expect(page.getByText("1 Std. 00 Min.")).toBeVisible();
  await context.setOffline(true);
  await expect(pause(page)).toBeDisabled();
  await context.setOffline(false);
  await expect(pause(page)).toBeEnabled();
  expect(changes()).toBe("0");
  await page.screenshot({
    path: info.outputPath("active-hour.png"),
    fullPage: true,
  });
  await pause(page).tap();
  await expect(resume(page)).toBeEnabled();
  await expect(page.getByText("Pausiert · Gespeichert")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Spielabend 1" }),
  ).toBeFocused();
  await page.screenshot({
    path: info.outputPath("paused.png"),
    fullPage: true,
  });
  expect(
    (await page.request.post("/api/play", { headers: own })).status(),
  ).toBe(204);
  await page.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  await page.close();
  at(3.25);
  const other = await browser.newPage({
    locale: "de-DE",
    reducedMotion: "reduce",
    timezoneId: "UTC",
  });
  await open(other, false, "Fortsetzen");
  await expect(other.getByText("Spielabend 1")).toBeVisible();
  await expect(other.getByText("1 Std. 00 Min.")).toBeVisible();
  await expect(button(other)).toHaveCount(0);
  await other.context().setOffline(true);
  await expect(resume(other)).toBeDisabled();
  await other.context().setOffline(false);
  await expect(resume(other)).toBeEnabled();
  expect(changes()).toBe("1");
  await resume(other).press("Enter");
  await expect(pause(other)).toBeEnabled();
  await other.reload();
  await expect(pause(other)).toBeEnabled();
  await expect(other.getByText("1 Std. 00 Min.")).toBeVisible();
  await expect(other.getByText("Spielabend 1")).toBeVisible();
  for (const [index, offset] of [2, 3.25].entries())
    await expect(other.locator(".play time").nth(index)).toHaveAttribute(
      "datetime",
      new Date(start + offset * hour).toISOString(),
    );
  await other.screenshot({
    path: info.outputPath("resumed.png"),
    fullPage: true,
  });
  await other.getByRole("switch").click();
  await other.getByRole("button", { name: "English" }).click();
  await expect(other.getByText("1 h 00 min")).toBeVisible();
  await other.screenshot({
    path: info.outputPath("resumed-en.png"),
    fullPage: true,
  });
  expect(
    sql(
      "SELECT string_agg(position||'@'||to_char(occurred_at AT TIME ZONE 'UTC','HH24:MI'),',' ORDER BY position) FROM app.play_transitions",
    ),
  ).toBe("1@20:00,2@20:15");
  expect(sql("SELECT xmin,starting_state FROM app.play_sessions")).toBe(saved);
  expect(untouched()).toBe(before);
  await other.close();
});

test("reconciles simultaneous pauses and a lost resume without accepting an old pause again", async ({
  page,
  browser,
}, info) => {
  await open(page);
  await button(page).click();
  await expect(pause(page)).toBeEnabled();
  const other = await browser.newPage({ locale: "de-DE" });
  await open(other, false, "Pausieren");
  waitForBoth("play_transitions");
  at(1);
  const replies = Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/play")),
    other.waitForResponse((r) => r.url().endsWith("/api/play")),
  ]);
  await Promise.all([pause(page).tap(), pause(other).press("Enter")]);
  const [first, second] = await replies;
  expect([first.status(), second.status()]).toEqual([204, 204]);
  expect(sql("SELECT last_value FROM app.arrivals")).toBe("2");
  const old = await first.request().headerValue("x-mira-transition");
  await expect(resume(page)).toBeEnabled();
  await expect(resume(other)).toBeEnabled();
  expect(changes()).toBe("1");
  at(1.25);
  await page.route(
    "**/api/play",
    async (route) => {
      expect((await route.fetch()).status()).toBe(204);
      await route.abort();
    },
    { times: 1 },
  );
  await resume(page).tap();
  await expect(page.getByText(/Änderung unbestätigt/)).toBeVisible();
  await page.screenshot({
    path: info.outputPath("uncertain-resume.png"),
    fullPage: true,
  });
  await expect(pause(page)).toBeEnabled();
  await resume(other).click();
  await expect(pause(other)).toBeEnabled();
  const headers = {
    ...(await proposal(page)),
    "X-Mira-Request": "pause-play",
    "X-Mira-Transition": old ?? "",
  };
  expect((await page.request.post("/api/play", { headers })).status()).toBe(
    409,
  );
  expect(changes()).toBe("2");
  await other.close();
});

test("rolls back a pause, rejects a stale retry and preserves a correction across resume", async ({
  page,
}) => {
  await open(page);
  await button(page).click();
  await expect(pause(page)).toBeEnabled();
  sql(`CREATE FUNCTION app.rollback_play() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'rollback'; END $$;
  CREATE TRIGGER play_probe AFTER INSERT ON app.play_transitions FOR EACH ROW EXECUTE FUNCTION app.rollback_play()`);
  await pause(page).click();
  await expect(page.getByText(/Änderung unbestätigt/)).toBeVisible();
  expect(changes()).toBe("0");
  sql(
    "DROP TRIGGER play_probe ON app.play_transitions; UPDATE app.items SET revision=revision+1",
  );
  await page.reload();
  await expect(page.getByText(/Spielabend hat sich geändert/)).toBeVisible();
  expect(changes()).toBe("0");
  await pause(page).click();
  await expect(resume(page)).toBeEnabled();
  sql(
    "UPDATE app.characters SET name='Nera II',revision=revision+1 WHERE name='Nera'",
  );
  await resume(page).click();
  await expect(page.getByRole("heading", { name: "Nera II" })).toBeVisible();
  await expect(resume(page)).toBeEnabled();
  expect(changes()).toBe("1");
  const corrected = untouched();
  await resume(page).click();
  await expect(pause(page)).toBeEnabled();
  expect(untouched()).toBe(corrected);
  expect(changes()).toBe("2");
});

test("keeps counting across sign-out, closing and switching browsers until an explicit pause", async ({
  page,
  browser,
}) => {
  await open(page);
  const other = await browser.newPage({ locale: "de-DE" });
  await open(other);
  await button(page).click();
  await expect(pause(page)).toBeEnabled();
  at(0.5);
  await page.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  await page.close();
  at(1);
  await other.reload();
  await expect(pause(other)).toBeEnabled();
  await expect(other.getByText("1 Std. 00 Min.")).toBeVisible();
  expect(changes()).toBe("0");
  await pause(other).click();
  await expect(resume(other)).toBeEnabled();
  await other.close();
});

test("checks and retries a submitted pause without extending sign-in", async ({
  page,
}) => {
  await open(page);
  await button(page).click();
  await expect(pause(page)).toBeEnabled();
  const id = (await proposal(page))["X-Mira-Session"];
  const last = () =>
    sql(
      "SELECT extract(epoch from last_active_at-signed_in_at)::integer FROM app.sign_in_sessions WHERE encode(sha256(convert_to('sign-out:'||session_digest,'UTF8')),'hex')='" +
        id +
        "'",
    );
  at(1);
  await page.route("**/api/play", (r) => r.abort(), { times: 1 });
  const activity = page.waitForResponse((r) =>
    r.url().endsWith("/api/session/activity"),
  );
  await pause(page).tap();
  expect((await activity).status()).toBe(204);
  await expect(page.getByText(/Änderung unbestätigt/)).toBeVisible();
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/session/activity")) calls.push(r.url());
  });
  at(2);
  await page.getByRole("button", { name: "Status prüfen" }).click();
  at(2.5);
  await page.getByRole("button", { name: "Pause wiederholen" }).press("Enter");
  await expect(resume(page)).toBeEnabled();
  expect(last()).toBe("3600");
  expect(calls).toEqual([]);
  expect(changes()).toBe("1");
});

test("shows the saved pause while the sheet cannot refresh", async ({
  page,
}, info) => {
  await open(page);
  await button(page).click();
  await expect(pause(page)).toBeEnabled();
  at(1);
  await page.route("**/api/character", (route) => route.abort());
  await pause(page).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByText("Pause gespeichert.")).toBeVisible();
  await expect(page.getByText("Spielzeit")).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("saved-pause.png"),
    fullPage: true,
  });
  await page.unroute("**/api/character");
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(resume(page)).toBeEnabled();
  await expect(page.getByText("1 Std. 00 Min.")).toBeVisible();
});
