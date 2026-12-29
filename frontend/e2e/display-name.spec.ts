import { test, expect, type Page } from "@playwright/test";
import { sql } from "./isolatedSql";
const path = "/api/account-profile";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const field = (p: Page) => p.locator("input#profile-name");
const account = (p: Page) => p.getByLabel("E-Mail-Adresse");
const leave = (p: Page) => button(p, "Diesen Browser abmelden");
async function login(
  page: Page,
  name = "Sam",
  password = "Café at the table ",
) {
  await account(page).fill(name + "@example.test");
  await page.locator("input[name=password]").fill(password);
  await button(page, "Anmelden").click();
}
async function start(page: Page, name = "Sam") {
  await page.goto("/");
  await login(page, name);
  await expect(button(page, "Kontoprofil")).toBeVisible();
}
async function edit(page: Page, value: string) {
  await button(page, "Kontoprofil").click();
  await button(page, "Namen ändern").press("Enter");
  await expect(field(page)).toBeFocused();
  await field(page).fill(value);
}
async function binding(page: Page) {
  const session = (await (await page.request.get("/api/session")).json())
    .signOutId;
  const headers = {
    "X-Mira-Session": session,
    "X-Mira-Request": "change-name",
    origin: new URL(page.url()).origin,
  };
  const read = await page.request.get(path, { headers });
  expect(read.status()).toBe(200);
  const data = {
    owner: read.headers()["x-mira-profile"],
    version: read.headers()["x-mira-version"],
    operation: crypto.randomUUID(),
    displayName: "Ana",
  };
  return { headers, data };
}
function rows() {
  return sql(
    "SELECT a.email,p.xmin,p.display_name,p.player,p.dungeon_master FROM app.account_profiles p JOIN app.accounts a ON a.id=p.account_id ORDER BY a.email",
  );
}
function count() {
  return Number(sql("SELECT count(*) FROM app.profile_changes"));
}
function expire() {
  sql(
    "UPDATE app.sign_in_sessions SET signed_in_at=now()-interval '6 hours',last_active_at=now()-interval '5 hours' WHERE last_active_at<>'-infinity'",
  );
}
async function sealed(page: Page) {
  return page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.includes(":profile:"))
      .map((k) => localStorage.getItem(k)),
  );
}
function gate() {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open, wait };
}
test.beforeEach(() => {
  sql(
    "UPDATE app.account_profiles p SET display_name=CASE WHEN a.email='Jo@example.test' THEN 'Léa  Kim' ELSE 'Sam' END FROM app.accounts a WHERE a.id=p.account_id",
  );
});

test("enables editing only after a fresh read and confirms a trimmed name once across devices", async ({
  page,
  browser,
}, info) => {
  await start(page);
  const first = gate(),
    retry = gate(),
    saved = gate();
  let reads = 0,
    writes = 0;
  await page.route("**" + path, async (route) => {
    if (route.request().method() === "POST") {
      writes++;
      const response = await route.fetch();
      await saved.wait;
      return route.fulfill({ response });
    }
    if (++reads === 1) {
      await first.wait;
      return route.abort();
    }
    await retry.wait;
    await route.continue();
  });
  const locked = async () => {
    await expect(field(page)).toHaveCount(0);
    await expect(button(page, "Namen ändern")).toHaveCount(0);
    await expect(button(page, "Speichern")).toHaveCount(0);
    expect(writes).toBe(0);
  };
  await button(page, "Kontoprofil").click();
  await expect(page.getByRole("status")).toContainText("geladen");
  await locked();
  first.open();
  await expect(page.getByRole("alert")).toContainText("laden");
  await locked();
  await button(page, "Erneut versuchen").click();
  await expect(page.getByRole("status")).toContainText("geladen");
  await locked();
  retry.open();
  await button(page, "Namen ändern").press("Enter");
  await expect(field(page)).toHaveValue("Sam");
  await field(page).fill("  Léa  Kim  ");
  await button(page, "English").tap();
  await expect(field(page)).toHaveValue("  Léa  Kim  ");
  await button(page, "Deutsch").tap();
  await page.screenshot({ path: info.outputPath("draft.png") });
  expect(writes).toBe(0);
  await field(page).press("Enter");
  await expect(button(page, "Wird gespeichert …")).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Anzeigename gespeichert.")).toHaveCount(0);
  saved.open();
  await expect(page.getByRole("status")).toContainText(
    "Anzeigename gespeichert",
  );
  expect(writes).toBe(1);
  expect(rows()).toMatch(/Sam@example.test\|\d+\|Léa  Kim\|f\|f/);
  await page.screenshot({ path: info.outputPath("confirmed.png") });
  const phone = await browser.newPage({
    locale: "de-DE",
    hasTouch: true,
    viewport: { width: 360, height: 720 },
  });
  await start(phone);
  await button(phone, "Kontoprofil").tap();
  await expect(phone.locator("dd")).toHaveText([
    "Léa  Kim",
    "Keine Rolle ausgewählt",
  ]);
  await phone.close();
});

test("keeps roles and corrects invalid input without writing offline or on cancel", async ({
  page,
  context,
}, info) => {
  await start(page, "Jo");
  await page.setViewportSize({ width: 320, height: 740 });
  await page.getByRole("switch").tap();
  const before = rows();
  let writes = 0;
  page.on("request", (r) => {
    if (r.url().endsWith(path) && r.method() === "POST") writes++;
  });
  await edit(page, "Discard");
  await button(page, "Abbrechen").tap();
  await expect(button(page, "Kontoprofil")).toBeFocused();
  await edit(page, " Léa  Kim ");
  await button(page, "Speichern").tap();
  await expect(page.locator("dd").first()).toHaveText("Léa  Kim");
  await button(page, "Namen ändern").tap();
  for (const type of ["paste", "drop"]) {
    const accepted = await field(page).evaluate((input, type) => {
      const data = new DataTransfer();
      data.setData("text/plain", "A\r\nB");
      const event =
        type === "paste"
          ? new ClipboardEvent(type, { clipboardData: data, cancelable: true })
          : new DragEvent(type, { dataTransfer: data, cancelable: true });
      return input.dispatchEvent(event);
    }, type);
    expect(accepted).toBe(false);
    await expect(field(page)).toHaveValue("Léa  Kim");
    await expect(page.getByRole("alert")).toContainText("eine Zeile");
  }
  await page.screenshot({ path: info.outputPath("multiline.png") });
  for (const bad of ["🎲".repeat(65), "A\u0001B", "  "]) {
    await field(page).fill(bad);
    await button(page, "Speichern").tap();
    await expect(field(page)).toHaveAttribute("aria-invalid", "true");
  }
  await page.screenshot({ path: info.outputPath("invalid.png") });
  await context.setOffline(true);
  await field(page).fill("🎲");
  await expect(button(page, "Speichern")).toBeDisabled();
  await field(page).press("Enter");
  expect(writes).toBe(0);
  expect(rows()).toBe(before);
  await context.setOffline(false);
  await expect(button(page, "Speichern")).toBeEnabled();
  sql("REVOKE UPDATE(display_name) ON app.account_profiles FROM mira_app");
  try {
    await button(page, "Speichern").tap();
    await expect(page.getByRole("alert")).toContainText("nicht gespeichert");
    await expect(field(page)).toHaveValue("🎲");
    expect(rows()).toBe(before);
  } finally {
    sql("GRANT UPDATE(display_name) ON app.account_profiles TO mira_app");
  }
  await button(page, "Erneut versuchen").tap();
  await expect(page.locator("dd")).toHaveText([
    "🎲",
    "Spieler und Spielleitung",
  ]);
  await button(page, "Namen ändern").tap();
  const long = "🎲".repeat(64);
  await field(page).fill(long);
  await expect(field(page)).toHaveValue(long);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await button(page, "English").tap();
  await button(page, "Save").tap();
  await expect(page.locator("dd")).toHaveText([
    long,
    "Player and Dungeon Master",
  ]);
  expect(rows()).toContain("|" + long + "|t|t");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({ path: info.outputPath("long.png"), fullPage: true });
});
test("rejects forged, foreign, malformed and stale writes and serializes independent sessions", async ({
  page,
  browser,
  baseURL,
}) => {
  const before = rows(),
    total = count();
  expect(
    (
      await page.request.post(path, {
        headers: { origin: String(baseURL), "X-Mira-Request": "change-name" },
        data: {},
      })
    ).status(),
  ).toBe(401);
  await start(page);
  const { headers, data } = await binding(page);
  const post = (changes: object = {}, extra: object = {}) =>
    page.request.post(path, {
      headers: { ...headers, ...extra },
      data: { ...data, ...changes },
    });
  expect((await post({}, { origin: "https://other.invalid" })).status()).toBe(
    403,
  );
  expect((await post({}, { "X-Mira-Session": "f".repeat(64) })).status()).toBe(
    401,
  );
  for (const change of [
    { email: "x" },
    { permission: true },
    { player: true },
    { dungeonMaster: true },
  ])
    expect((await post(change)).status()).toBe(400);
  for (const displayName of ["🎲".repeat(65), "   ", "A\nB", "A\u0001B"])
    expect((await post({ displayName })).status()).toBe(422);
  const other = await browser.newPage({ locale: "de-DE" });
  await start(other, "Jo");
  const jo = await binding(other);
  for (const owner of [data.owner, "e".repeat(64)]) {
    const rejected = await other.request.post(path, {
      headers: jo.headers,
      data: { ...data, owner },
    });
    expect(rejected.status()).toBe(404);
    expect(await rejected.json()).toEqual({ code: "not_found" });
  }
  await other.close();
  expect((await post({ displayName: "  Sam " })).status()).toBe(200);
  expect(rows()).toBe(before);
  expect(count()).toBe(total);
  const peer = await browser.newPage({ locale: "de-DE" });
  await start(peer);
  const second = await binding(peer);
  const responses = await Promise.all([
    post(),
    peer.request.post(path, {
      ...second,
      data: { ...second.data, displayName: "Second" },
    }),
  ]);
  expect(responses.map((r) => r.status()).sort()).toEqual([200, 409]);
  expect(await responses[0]?.json()).toEqual(await responses[1]?.json());
  expect(count()).toBe(total + 1);
  await peer.close();
});

test("shows current and draft together on stale submission", async ({
  page,
  browser,
}, info) => {
  await start(page);
  await edit(page, "Draft");
  const phone = await browser.newPage({ locale: "de-DE" });
  await start(phone);
  await edit(phone, "Phone");
  await button(phone, "Speichern").click();
  await expect(phone.locator("dd").first()).toHaveText("Phone");
  await button(page, "Speichern").click();
  await expect(page.getByRole("alert")).toContainText("inzwischen geändert");
  await expect(page.locator("dd")).toHaveText([
    "Draft",
    "Phone",
    "Keine Rolle ausgewählt",
  ]);
  await expect(button(page, "Speichern")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("conflict.png") });
  expect(rows()).toContain("|Phone|");
  await phone.close();
});

test("keeps the original unconfirmed operation through restart without the transient cookie", async ({
  page,
  context,
  browser,
}, info) => {
  const total = count();
  await start(page);
  await edit(page, "Private draft");
  let operation = "";
  await page.route(
    "**" + path,
    async (route) => {
      operation = route.request().postDataJSON().operation;
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      await route.abort();
    },
    { times: 1 },
  );
  await button(page, "Speichern").click();
  await expect(page.getByRole("alert")).toContainText("unbestätigt");
  expect(rows()).toContain("|Private draft|");
  expect(count()).toBe(total + 1);
  expect(operation).toMatch(/^[a-f0-9-]{36}$/);
  expect(
    sql(
      "SELECT count(*) FROM app.profile_changes WHERE operation='" +
        operation +
        "'",
    ),
  ).toBe("1");
  const original = await sealed(page);
  expect(original).toHaveLength(1);
  expect(original[0]).not.toContain("Private draft");
  const saved = await context.storageState();
  saved.cookies = saved.cookies.filter((c) => c.expires > 0);
  await page.close();
  const fresh = await browser.newPage({ locale: "de-DE", storageState: saved });
  let posts = 0;
  fresh.on("request", (r) => {
    if (r.url().endsWith(path) && r.method() === "POST") posts++;
  });
  await start(fresh);
  await button(fresh, "Kontoprofil").click();
  await expect(fresh.getByRole("alert")).toContainText("unbestätigt");
  await expect(button(fresh, "Speichern")).toHaveCount(0);
  expect(await sealed(fresh)).toEqual(original);
  expect(posts).toBe(0);
  await fresh.screenshot({ path: info.outputPath("unknown.png") });
  await fresh.close();
});

test("never restores or posts an unconfirmed save after switching accounts on expiry", async ({
  page,
  context,
}) => {
  await page.clock.install();
  await start(page);
  await edit(page, "Hidden");
  let posts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith(path) && r.method() === "POST") posts++;
  });
  await page.route("**" + path, (route) => route.abort(), { times: 1 });
  await button(page, "Speichern").click();
  await expect(page.getByRole("alert")).toContainText("unbestätigt");
  expire();
  await page.clock.fastForward(14400001);
  await login(page, "Jo");
  await expect(button(page, "Kontoprofil")).toBeVisible();
  expect(await sealed(page)).toEqual([]);
  await context.setOffline(true);
  await context.setOffline(false);
  await button(page, "Kontoprofil").click();
  await expect(page.locator("dd")).toHaveText([
    "Léa  Kim",
    "Spieler und Spielleitung",
  ]);
  expect(posts).toBe(1);
  expect(rows()).not.toContain("Hidden");
});

for (const conflict of [false, true])
  test(
    "restores only after verification and a fresh profile, changed base " +
      conflict,
    async ({ page, context }) => {
      await page.clock.install();
      await start(page);
      await edit(page, "Hidden");
      await expect.poll(async () => (await sealed(page))[0]).toMatch(/^draft:/);
      await context.setOffline(true);
      expire();
      if (conflict)
        sql(
          "UPDATE app.account_profiles SET display_name='Changed' WHERE display_name='Sam'",
        );
      await page.clock.fastForward(14400001);
      await expect(field(page)).toHaveCount(0);
      await expect(page.locator("body")).not.toContainText("Hidden");
      await context.setOffline(false);
      await account(page).waitFor();
      await login(page, "Sam", "wrong");
      await expect(page.getByRole("alert")).toContainText("falsch");
      await expect(field(page)).toHaveCount(0);
      await page.route("**" + path, (route) => route.abort(), { times: 1 });
      await login(page);
      await expect(page.getByRole("alert")).toContainText("nicht laden");
      await expect(field(page)).toHaveCount(0);
      await button(page, "Erneut versuchen").click();
      if (conflict)
        await expect(page.locator("dd")).toHaveText([
          "Hidden",
          "Changed",
          "Keine Rolle ausgewählt",
        ]);
      else await expect(field(page)).toHaveValue("Hidden");
      expect(rows()).not.toContain("Hidden");
    },
  );
test("warns peers, locks even across restart and discards a late save on sign-out", async ({
  page,
  context,
  browser,
}) => {
  await start(page);
  await edit(page, "Secret");
  const peer = await context.newPage();
  await peer.goto("/");
  await leave(peer).click();
  await expect(peer.getByText(/automatische Wiederholungen/)).toContainText(
    "bereits gespeichert",
  );
  await button(peer, "Abbrechen").click();
  await expect(field(page)).toHaveValue("Secret");
  const gateSave = gate(),
    ready = gate();
  await page.route(
    "**" + path,
    async (route) => {
      const response = await route.fetch();
      ready.open();
      await gateSave.wait;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await button(page, "Speichern").click();
  await ready.wait;
  await leave(peer).click();
  await context.route("**/api/session", (route) => route.abort());
  await button(peer, "Trotzdem abmelden").click();
  for (const tab of [page, peer])
    await expect(
      tab.getByRole("heading", { name: "Browser gesperrt" }),
    ).toBeVisible();
  const restart = await browser.newPage({
    locale: "de-DE",
    storageState: await context.storageState(),
  });
  const requests: string[] = [];
  await restart.route("**/api/**", (route) => {
    requests.push(
      route.request().method() + " " + new URL(route.request().url()).pathname,
    );
    return route.abort();
  });
  await restart.goto("/");
  await expect(button(restart, "Abmeldung erneut versuchen")).toBeEnabled();
  expect(requests).toEqual(["DELETE /api/session"]);
  await restart.close();
  await context.unroute("**/api/session");
  await button(peer, "Abmeldung erneut versuchen").click();
  await expect(account(page)).toBeVisible();
  expect(await sealed(page)).toEqual([]);
  await login(page, "Jo");
  await button(page, "Kontoprofil").click();
  gateSave.open();
  await expect(page.locator("dd")).toHaveText([
    "Léa  Kim",
    "Spieler und Spielleitung",
  ]);
  await page.goto("about:blank");
  await page.goBack();
  await expect(leave(page)).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Secret");
});

test("clears every tab when the server revokes an open edit", async ({
  page,
  context,
}) => {
  await start(page);
  const peer = await context.newPage();
  await peer.goto("/");
  await edit(peer, "Private");
  await edit(page, "Original");
  await expect.poll(async () => (await sealed(page)).length).toBe(2);
  sql("UPDATE app.sign_in_sessions SET last_active_at='-infinity'");
  await button(page, "Speichern").click();
  for (const tab of [page, peer]) await expect(field(tab)).toHaveCount(0);
  await expect.poll(() => sealed(page)).toEqual([]);
  await page.reload();
  await start(page);
  await button(page, "Kontoprofil").click();
  await expect(page.locator("dd")).toHaveText([
    "Sam",
    "Keine Rolle ausgewählt",
  ]);
});
for (const resumeFirst of [true, false])
  test(
    "keeps a rejected edit correctable when covered, resume before response " +
      resumeFirst,
    async ({ page }) => {
      await start(page);
      await edit(page, "Try again");
      const held = gate(),
        ready = gate();
      await page.route(
        "**" + path,
        async (route) => {
          ready.open();
          await held.wait;
          await route.fulfill({
            status: 503,
            json: { code: "profile_unavailable" },
          });
        },
        { times: 1 },
      );
      await button(page, "Speichern").click();
      await ready.wait;
      const show = (hidden: boolean) =>
        page.evaluate((value) => {
          Object.defineProperty(document, "hidden", {
            value,
            configurable: true,
          });
          document.dispatchEvent(new Event("visibilitychange"));
        }, hidden);
      await show(true);
      await expect(field(page)).toHaveCount(0);
      if (resumeFirst) {
        await show(false);
        await expect(
          page.getByRole("heading", { name: "Kontoprofil" }),
        ).toBeVisible();
        await expect(page.getByRole("status")).toContainText("geladen");
      }
      held.open();
      await expect.poll(async () => (await sealed(page))[0]).toMatch(/^draft:/);
      if (!resumeFirst) await show(false);
      await expect(field(page)).toHaveValue("Try again");
      await expect(button(page, "Speichern")).toBeEnabled();
    },
  );

test("restores a rejected write after reauthentication without retry", async ({
  page,
}) => {
  await start(page);
  await edit(page, "Rejected");
  await expect.poll(async () => (await sealed(page))[0]).toMatch(/^draft:/);
  await page.route("**/api/session/activity", (route) => route.abort());
  expire();
  await button(page, "Speichern").click();
  await login(page);
  await expect(field(page)).toHaveValue("Rejected");
  expect(rows()).not.toContain("Rejected");
});

test("blocks editing when the shared warning cannot be reserved", async ({
  page,
}, info) => {
  await start(page);
  await button(page, "Kontoprofil").click();
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.includes(":profile:"))
        throw new DOMException("full", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  let writes = 0;
  page.on("request", (r) => {
    if (r.url().endsWith(path) && r.method() === "POST") writes++;
  });
  await button(page, "Namen ändern").click();
  await expect(page.getByRole("alert")).toContainText("sichern");
  await page.screenshot({ path: info.outputPath("storage.png") });
  await expect(field(page)).toHaveCount(0);
  expect(writes).toBe(0);
});
