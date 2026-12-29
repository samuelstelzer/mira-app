import { test, expect, type Page } from "@playwright/test";
import { sql } from "./isolatedSql";
const path = "/api/account-profile";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const field = (p: Page) => p.locator("input#profile-name");
const player = (page: Page) => page.locator("input[name=player]");
const dm = (page: Page) => page.locator("input[name=dungeonMaster]");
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
  await button(page, "Profil bearbeiten").press("Enter");
  await expect(field(page)).toBeFocused();
  await field(page).fill(value);
}
async function binding(page: Page) {
  const session = (await (await page.request.get("/api/session")).json())
    .signOutId;
  const headers = {
    "X-Mira-Session": session,
    "X-Mira-Request": "change-profile",
    origin: new URL(page.url()).origin,
  };
  const read = await page.request.get(path, { headers });
  expect(read.status()).toBe(200);
  const owner = read.headers()["x-mira-profile"];
  if (!owner) throw Error("Missing profile binding");
  const data = {
    owner,
    version: read.headers()["x-mira-version"],
    operation: crypto.randomUUID(),
    displayName: "Ana",
    player: false,
    dungeonMaster: false,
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
    "UPDATE app.account_profiles p SET player=a.email='Jo@example.test', dungeon_master=a.email='Jo@example.test',display_name=CASE WHEN a.email='Jo@example.test' THEN 'Léa  Kim' ELSE 'Sam' END FROM app.accounts a WHERE a.id=p.account_id",
  );
});

test("changes roles by touch and keyboard and preserves both fields on cancel", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await start(page);
  await button(page, "Kontoprofil").tap();
  await button(page, "Profil bearbeiten").tap();
  await expect(player(page)).not.toBeChecked();
  await expect(dm(page)).not.toBeChecked();
  await page.getByText("Spieler", { exact: true }).tap();
  await button(page, "Speichern").tap();
  await expect(page.locator("dd")).toHaveText(["Sam", "Spieler"]);
  await button(page, "Profil bearbeiten").tap();
  await dm(page).tap();
  await field(page).fill(" Sam ");
  await expect(page.getByText(/Rechte in Mira/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("roles.png"), fullPage: true });
  await button(page, "English").tap();
  await expect(page.getByRole("checkbox", { name: "Player" })).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: "Dungeon Master" }),
  ).toBeChecked();
  await expect(page.getByText(/access in Mira/)).toBeVisible();
  await expect(field(page)).toHaveValue(" Sam ");
  await page.getByRole("switch").tap();
  await page.screenshot({
    path: info.outputPath("roles-en.png"),
    fullPage: true,
  });
  await button(page, "Save").tap();
  await expect(page.locator("dd")).toHaveText([
    "Sam",
    "Player and Dungeon Master",
  ]);
  await expect(page.getByRole("status")).toHaveText("Profile saved.");
  await button(page, "Back").press("Enter");
  await button(page, "Account profile").press("Enter");
  await button(page, "Edit profile").press("Enter");
  await page.keyboard.press("Tab");
  await expect(player(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(player(page)).not.toBeChecked();
  await expect(dm(page)).toBeChecked();
  await page.screenshot({
    path: info.outputPath("keyboard.png"),
    fullPage: true,
  });
  await button(page, "Save").press("Enter");
  await expect(page.locator("dd")).toHaveText(["Sam", "Dungeon Master"]);
  const before = rows(),
    receipts = count();
  await button(page, "Edit profile").click();
  await field(page).fill("Discard");
  await player(page).check();
  await button(page, "Cancel").click();
  await button(page, "Account profile").click();
  await expect(page.locator("dd")).toHaveText(["Sam", "Dungeon Master"]);
  await button(page, "Edit profile").click();
  await button(page, "Save").click();
  await expect(page.locator("dd")).toHaveText(["Sam", "Dungeon Master"]);
  expect(rows()).toBe(before);
  expect(count()).toBe(receipts);
});

test("enables the stored pair only after retry and rolls back both fields and receipt on write failure", async ({
  page,
  browser,
}, info) => {
  await start(page, "Jo");
  const before = rows(),
    receipts = count();
  await page.route("**" + path, (route) => route.abort(), { times: 1 });
  await button(page, "Kontoprofil").click();
  await expect(page.getByRole("alert")).toContainText("nicht laden");
  await expect(page.locator("main input, main form")).toHaveCount(0);
  await expect(button(page, "Profil bearbeiten")).toHaveCount(0);
  await button(page, "Erneut versuchen").click();
  await button(page, "Profil bearbeiten").click();
  await expect(field(page)).toHaveValue("Léa  Kim");
  await expect(player(page)).toBeChecked();
  await expect(dm(page)).toBeChecked();
  await dm(page).uncheck();
  await field(page).fill(" ");
  await button(page, "Speichern").click();
  await expect(field(page)).toHaveAttribute("aria-invalid", "true");
  await button(page, "English").click();
  await expect(page.getByRole("alert")).toContainText("1 to 64");
  await expect(dm(page)).not.toBeChecked();
  await field(page).fill("  Jo Kim  ");
  sql("REVOKE UPDATE(dungeon_master) ON app.account_profiles FROM mira_app");
  try {
    await button(page, "Save").click();
    await expect(page.getByRole("alert")).toContainText("saved");
    await expect(field(page)).toHaveValue("  Jo Kim  ");
    await expect(field(page)).toBeEditable();
    await expect(dm(page)).toBeEnabled();
    await expect(dm(page)).not.toBeChecked();
    await expect(player(page)).toBeChecked();
    expect(rows()).toBe(before);
    expect(count()).toBe(receipts);
    await page.screenshot({ path: info.outputPath("retry.png") });
  } finally {
    sql("GRANT UPDATE(dungeon_master) ON app.account_profiles TO mira_app");
  }
  await button(page, "Try again").click();
  await expect(page.locator("dd")).toHaveText(["Jo Kim", "Player"]);
  expect(count()).toBe(receipts + 1);
  expect(rows()).toMatch(/Jo@example.test\|\d+\|Jo Kim\|t\|f/);
  const phone = await browser.newPage({
    locale: "de-DE",
    hasTouch: true,
    viewport: { width: 360, height: 720 },
  });
  await start(phone, "Jo");
  await button(phone, "Kontoprofil").tap();
  await expect(phone.locator("dd")).toHaveText(["Jo Kim", "Spieler"]);
  await phone.screenshot({ path: info.outputPath("phone-saved.png") });
  await phone.close();
});

test("keeps all role combinations confined to the same account and session", async ({
  page,
  browser,
}) => {
  await start(page);
  const other = await browser.newPage({ locale: "de-DE" });
  await start(other, "Jo");
  const jo = await binding(other);
  const accountVersions = () =>
    sql(
      "SELECT a.xmin,p.email_verified_at FROM app.accounts a JOIN app.account_profiles p ON a.id=p.account_id ORDER BY a.email",
    );
  const accounts = accountVersions();
  const original = await binding(page);
  for (const [player, dungeonMaster] of [
    [true, false],
    [true, true],
    [false, true],
  ] as const) {
    const { headers, data } = await binding(page);
    expect(headers).toEqual(original.headers);
    const edit = { ...data, displayName: "Sam", player, dungeonMaster };
    const saved = await page.request.post(path, { headers, data: edit });
    expect(saved.status()).toBe(200);
    const expected = { displayName: "Sam", player, dungeonMaster };
    expect(await saved.json()).toEqual(expected);
    expect(await (await page.request.get(path, { headers })).json()).toEqual(
      expected,
    );
    const before = rows();
    for (const owner of [data.owner, "e".repeat(64)]) {
      const read = await other.request.get(path, {
        headers: { ...jo.headers, "X-Mira-Owner": owner },
      });
      const write = await other.request.post(path, {
        headers: jo.headers,
        data: { ...edit, owner, operation: crypto.randomUUID() },
      });
      for (const response of [read, write]) {
        expect(response.status()).toBe(404);
        expect(await response.json()).toEqual({ code: "not_found" });
      }
    }
    expect(rows()).toBe(before);
    expect(accountVersions()).toBe(accounts);
    expect((await binding(other)).headers).toEqual(jo.headers);
  }
  await other.close();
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
    await expect(button(page, "Profil bearbeiten")).toHaveCount(0);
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
  await button(page, "Profil bearbeiten").press("Enter");
  await expect(field(page)).toHaveValue("Sam");
  await field(page).fill("  Léa  Kim  ");
  await button(page, "English").tap();
  await expect(field(page)).toHaveValue("  Léa  Kim  ");
  await button(page, "Deutsch").tap();
  await page.screenshot({ path: info.outputPath("draft.png") });
  expect(writes).toBe(0);
  await field(page).press("Enter");
  await expect(button(page, "Wird gespeichert …")).toBeDisabled();
  await expect(player(page)).toBeDisabled();
  await expect(dm(page)).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Profil gespeichert.")).toHaveCount(0);
  saved.open();
  await expect(page.getByRole("status")).toContainText("Profil gespeichert");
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
  await button(page, "Profil bearbeiten").tap();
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
  await button(page, "Profil bearbeiten").tap();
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
        headers: {
          origin: String(baseURL),
          "X-Mira-Request": "change-profile",
        },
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
    { role: "admin" },
  ])
    expect((await post(change)).status()).toBe(400);
  for (const displayName of ["🎲".repeat(65), "   ", "A\nB", "A\u0001B"])
    expect((await post({ displayName, player: true })).status()).toBe(422);
  const invalid = await post({ dungeonMaster: "admin" });
  expect(invalid.status()).toBe(422);
  expect(await invalid.json()).toEqual({ code: "invalid_roles" });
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

test("keeps the phone profile without resubmitting the rejected draft", async ({
  page,
  browser,
}, info) => {
  await start(page);
  await edit(page, "Draft");
  await player(page).check();
  const phone = await browser.newPage({
    locale: "de-DE",
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });
  await start(phone);
  await edit(phone, "Phone");
  await dm(phone).tap();
  await button(phone, "Speichern").tap();
  await expect(phone.locator("dd").first()).toHaveText("Phone");
  const stored = rows(),
    receipts = count();
  let posts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith(path) && r.method() === "POST") posts++;
  });
  const response = page.waitForResponse((r) => r.url().endsWith(path));
  await button(page, "Speichern").press("Enter");
  expect((await response).status()).toBe(409);
  await expect(page.getByRole("alert")).toContainText("inzwischen geändert");
  await expect(page.locator("dd")).toHaveText([
    "Draft",
    "Spieler",
    "Phone",
    "Spielleitung",
  ]);
  await expect(button(page, "Speichern")).toHaveCount(0);
  await expect(page.getByRole("alert")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Entwurf überarbeiten")).toBeFocused();
  await page.screenshot({
    path: info.outputPath("conflict.png"),
    fullPage: true,
  });
  await page.keyboard.press("Tab");
  await expect(button(page, "Gespeichertes Profil behalten")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(page, "Profil bearbeiten")).toBeFocused();
  await expect(page.locator("dd")).toHaveText(["Phone", "Spielleitung"]);
  await page.screenshot({ path: info.outputPath("kept.png") });
  expect(await sealed(page)).toEqual([]);
  expect(posts).toBe(1);
  expect(stored).toContain("|Phone|f|t");
  expect(rows()).toBe(stored);
  expect(count()).toBe(receipts);
  await phone.close();
});

test("rechecks a revised draft after a role-only change and saves only on request", async ({
  page,
  browser,
}, info) => {
  const phone = await browser.newPage({
    locale: "de-DE",
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });
  const receipts = count();
  await start(page);
  await edit(page, "Draft");
  await player(page).check();
  await start(phone);
  await edit(phone, "Phone");
  await dm(phone).tap();
  await button(phone, "Speichern").tap();
  await expect(phone.locator("dd")).toHaveText(["Phone", "Spielleitung"]);
  const statuses: number[] = [];
  page.on("response", (r) => {
    if (r.url().endsWith(path) && r.request().method() === "POST")
      statuses.push(r.status());
  });
  await button(page, "Speichern").click();
  await button(page, "Entwurf überarbeiten").press("Enter");
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue("Draft");
  await expect(player(page)).toBeChecked();
  await expect(dm(page)).not.toBeChecked();
  await field(page).fill("Revised");
  await button(phone, "Profil bearbeiten").tap();
  await player(phone).tap();
  await button(phone, "Speichern").tap();
  await expect(phone.locator("dd")).toHaveText([
    "Phone",
    "Spieler und Spielleitung",
  ]);
  expect(statuses).toEqual([409]);
  await field(page).press("Enter");
  await expect(page.locator("dd")).toHaveText([
    "Revised",
    "Spieler",
    "Phone",
    "Spieler und Spielleitung",
  ]);
  expect(count()).toBe(receipts + 2);
  await button(page, "English").click();
  await page.getByRole("switch").click();
  await page.setViewportSize({ width: 320, height: 760 });
  await expect(page.locator("dd")).toHaveText([
    "Revised",
    "Player",
    "Phone",
    "Player and Dungeon Master",
  ]);
  await page.screenshot({ path: info.outputPath("again.png"), fullPage: true });
  await button(page, "Revise draft").tap();
  await dm(page).tap();
  await page.screenshot({
    path: info.outputPath("revise.png"),
    fullPage: true,
  });
  expect(statuses).toEqual([409, 409]);
  await button(page, "Save").tap();
  await expect(page.getByRole("status")).toHaveText("Profile saved.");
  expect(statuses).toEqual([409, 409, 200]);
  expect(rows()).toContain("|Revised|t|t");
  expect(count()).toBe(receipts + 3);
  await button(phone, "Zurück").tap();
  await button(phone, "Kontoprofil").tap();
  await expect(phone.locator("dd")).toHaveText([
    "Revised",
    "Spieler und Spielleitung",
  ]);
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
  await dm(page).check();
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
  expect(rows()).toContain("|Private draft|f|t");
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
  await expect(fresh.locator("dd")).toHaveText([
    "Private draft",
    "Spielleitung",
    "Private draft",
    "Spielleitung",
  ]);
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
  await player(page).check();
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
    async ({ page, context, browser }, info) => {
      await page.clock.install();
      await start(page);
      await edit(page, "Hidden");
      await player(page).check();
      await expect.poll(async () => (await sealed(page))[0]).toMatch(/^draft:/);
      await context.setOffline(true);
      expire();
      let posts = 0;
      page.on("request", (r) => {
        if (r.url().endsWith(path) && r.method() === "POST") posts++;
      });
      if (conflict) {
        const phone = await browser.newPage({
          locale: "de-DE",
          hasTouch: true,
          viewport: { width: 360, height: 800 },
        });
        await start(phone);
        await edit(phone, "Changed");
        await dm(phone).tap();
        await button(phone, "Speichern").tap();
        await expect(phone.locator("dd")).toHaveText([
          "Changed",
          "Spielleitung",
        ]);
        await phone.close();
      }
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
      await expect(page.locator("body")).not.toContainText(
        /Hidden|Changed|Entwurf überarbeiten/,
      );
      await button(page, "Erneut versuchen").click();
      if (conflict) {
        await expect(page.locator("dd")).toHaveText([
          "Hidden",
          "Spieler",
          "Changed",
          "Spielleitung",
        ]);
        await expect(button(page, "Entwurf überarbeiten")).toBeVisible();
        await page.screenshot({
          path: info.outputPath("returned.png"),
          fullPage: true,
        });
        expire();
        await page.clock.fastForward(14400001);
        await login(page, "Jo");
        await button(page, "Kontoprofil").click();
        await expect(page.locator("dd")).toHaveText([
          "Léa  Kim",
          "Spieler und Spielleitung",
        ]);
        expect(await sealed(page)).toEqual([]);
        await expect(page.locator("body")).not.toContainText(
          /Hidden|Changed|Entwurf überarbeiten/,
        );
      } else {
        await expect(field(page)).toHaveValue("Hidden");
        await expect(player(page)).toBeChecked();
        await expect(dm(page)).not.toBeChecked();
      }
      expect(posts).toBe(0);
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
  await dm(page).check();
  const peer = await context.newPage();
  await peer.goto("/");
  await leave(peer).click();
  await expect(peer.getByText(/automatische Wiederholungen/)).toContainText(
    "bereits gespeichert",
  );
  await button(peer, "Abbrechen").click();
  await expect(field(page)).toHaveValue("Secret");
  await expect(dm(page)).toBeChecked();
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
  await dm(page).check();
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
  await button(page, "Profil bearbeiten").click();
  await expect(page.getByRole("alert")).toContainText("sichern");
  await page.screenshot({ path: info.outputPath("storage.png") });
  await expect(field(page)).toHaveCount(0);
  expect(writes).toBe(0);
});
