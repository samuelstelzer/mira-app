import {
  chromium,
  test,
  expect,
  type Page,
  type BrowserContext,
} from "@playwright/test";
import { writeFileSync } from "node:fs";
import { fixture } from "./refresh";
import { presentation, begin, drafts, field, panel } from "./damage";
import { visibility } from "./visibility";

const clock = process.env.MIRA_TEST_CLOCK;
const snapshot = process.env.MIRA_TEST_SNAPSHOT;
const start = Date.UTC(2026, 11, 30, 17);
const hour = 3600000;
const sam = "Sam.a+Table@example.test";
const jo = "Jo@example.test";
function at(hours: number) {
  if (!clock) throw Error("Missing test clock");
  writeFileSync(clock, String(start + hours * hour));
}
function stored() {
  if (!snapshot) throw Error("Missing snapshot");
  return fixture(
    snapshot +
      " UNION ALL SELECT 'session',xmin,to_jsonb(s)-'session_digest'-'browser_digest' FROM app.sign_in_sessions s ORDER BY 1,3",
  );
}
function health(current?: number, temporary?: number) {
  fixture(
    `UPDATE app.characters SET data=data || '${JSON.stringify({ health: { current, temporary }, hitPointBonus: { once: 8, perLevel: 2 } })}',revision=revision+1 WHERE name='Nera'`,
  );
}
async function signIn(
  page: Page,
  account = sam,
  password = "Café at the table ",
) {
  await page.getByLabel("E-Mail-Adresse").fill(account);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
}
async function open(page: Page) {
  await page.goto("/sheet");
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
}
async function refresh(page: Page) {
  await page.getByRole("button", { name: "Verbunden" }).click();
  await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
  await expect(page.getByRole("button", { name: "Verbunden" })).toBeVisible();
}
function balances() {
  return fixture(
    "SELECT name, data->'health', revision FROM app.characters ORDER BY id",
  );
}
async function savedDraft(page: Page) {
  // The storage reservation exists before the encrypted payload is written.
  await expect
    .poll(async () => (await drafts(page))[0]?.trim().length)
    .toBeGreaterThan(60);
  const sealed = await drafts(page);
  expect(sealed).toHaveLength(1);
  return sealed;
}
test.beforeEach(() => {
  at(0);
  health(35, 5);
});

test("keeps a draft private during a catalogue visit and rechecks access on return", async ({
  page,
}) => {
  await open(page);
  await begin(page);
  const sealed = await savedDraft(page);
  const personal: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (
      url.pathname.startsWith("/api/") &&
      !url.pathname.startsWith("/api/catalogue")
    )
      personal.push(url.pathname);
  });
  await page.getByRole("link", { name: /Mira/ }).click();
  await page.getByRole("link", { name: /Nachschlagewerk/ }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Noch keine Kategorien verfügbar.",
  );
  await expect(page.locator("body")).not.toContainText("Nera");
  await expect(panel(page)).toHaveCount(0);
  expect(await drafts(page)).toEqual(sealed);
  expect(personal).toEqual([]);
  await page.goBack();
  await expect(
    page.getByRole("link", { name: /Charakterbogen/ }),
  ).toBeVisible();
  await page.goBack();
  await expect(field(page)).toHaveValue("8");
  expect(personal).toEqual(["/api/session", "/api/character"]);
});
test("changes and discards damage without any server writes", async ({
  page,
}) => {
  await open(page);
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") writes.push(r.url());
  });
  const initial = stored();
  at(1);
  await begin(page);
  await expect(panel(page).locator("dd")).toHaveText([
    "35 / 60 → 32 / 60",
    "5 → 0",
    "5",
    "3",
    "0",
  ]);
  await field(page).fill("4");
  await panel(page).getByRole("button", { name: "Abbrechen" }).click();
  await page.reload();
  await expect(
    panel(page).getByRole("button", { name: "Schaden prüfen" }),
  ).toBeVisible();
  expect(await drafts(page)).toEqual([]);
  expect(stored()).toBe(initial);
  expect(writes).toEqual([]);
  // Theme and language changes are ordinary navigation and can renew sign-in.
  await presentation(page);
});
test("keeps invalid edits and distinguishes gaps from an unknown maximum", async ({
  page,
}) => {
  await open(page);
  await begin(page);
  for (const amount of ["", "0", "-1", "1.5", "eins"]) {
    await field(page).fill(amount);
    await expect(field(page)).toHaveValue(amount);
    await expect(panel(page)).toContainText("positive ganze Zahl");
    await expect(panel(page).locator("dd")).toHaveCount(0);
  }
  await field(page).fill("8");
  for (const [hp, temp, missing] of [
    [undefined, 5, "aktuellen"],
    [35, undefined, "temporären"],
  ] as const) {
    health(hp, temp);
    await refresh(page);
    await panel(page)
      .getByRole("button", { name: "Behalten und prüfen" })
      .click();
    await expect(panel(page)).toContainText("Ergänze die " + missing + " TP");
    await expect(field(page)).toHaveValue("8");
  }
  health(35, 5);
  fixture(
    `UPDATE app.characters SET data=jsonb_set(data,'{levels,1,hitPointRoll}','"unknown"'),revision=revision+1 WHERE name='Nera'`,
  );
  try {
    await refresh(page);
    await panel(page)
      .getByRole("button", { name: "Behalten und prüfen" })
      .click();
    await expect(panel(page)).toContainText("32 / Unbekannt");
  } finally {
    fixture(
      `UPDATE app.characters SET data=jsonb_set(data,'{levels,1,hitPointRoll}','6'),revision=revision+1 WHERE name='Nera'`,
    );
  }
});
for (const keep of [true, false])
  test(
    "restores only after a successful refresh and " +
      (keep ? "previews again" : "discards"),
    async ({ page, context }, info) => {
      await page.clock.install({ time: new Date(start) });
      health(35, 0);
      await open(page);
      const peer = await context.newPage();
      await peer.goto("/sheet");
      await expect(panel(peer)).toBeVisible();
      const original = stored();
      const saved = balances();
      await begin(page);
      await begin(peer, "4");
      await page.reload();
      await expect(field(page)).toHaveValue("8");
      await expect(panel(page)).toContainText("27 / 60");
      expect(stored()).toBe(original);
      await context.setOffline(true);
      for (const tab of [page, peer]) await expect(field(tab)).toBeDisabled();
      await expect(page.getByRole("alert")).toContainText("nicht gesendet");
      await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
      await expect(field(page)).toHaveValue("8");
      at(4);
      await page.clock.fastForward(4 * hour);
      for (const tab of [page, peer]) {
        await expect(tab.getByText("Sitzung beendet")).toBeVisible();
        await expect(panel(tab)).toHaveCount(0);
      }
      expect(stored()).toBe(original);
      const writes: string[] = [];
      context.on("request", (r) => {
        const path = new URL(r.url()).pathname;
        if (
          path.startsWith("/api/") &&
          r.method() !== "GET" &&
          path !== "/api/session"
        )
          writes.push(r.method() + " " + path);
      });
      await context.setOffline(false);
      await signIn(page, sam, "wrong");
      await expect(page.getByRole("alert")).toContainText("falsch");
      for (const tab of [page, peer]) {
        await expect(panel(tab)).toHaveCount(0);
        await expect(tab.locator("body")).not.toContainText("Nera");
      }
      await page.route("**/api/character", (route) => route.abort(), {
        times: 1,
      });
      await signIn(page);
      await expect(page.getByRole("alert")).toContainText("Keine Verbindung");
      for (const tab of [page, peer]) {
        await expect(panel(tab)).toHaveCount(0);
        await expect(tab.locator("body")).not.toContainText("Nera");
      }
      const refreshed = page.waitForResponse("**/api/character");
      await page.getByRole("button", { name: "Erneut versuchen" }).click();
      const response = await refreshed;
      expect(response.status()).toBe(200);
      expect(response.request().headers()["x-mira-character"]).toBe(
        process.env.MIRA_TEST_NERA,
      );
      expect(response.headers()["x-mira-character"]).toBe(
        process.env.MIRA_TEST_NERA,
      );
      expect((await response.json()).character.health).toEqual({
        current: 35,
        temporary: 0,
      });
      await expect(field(page)).toHaveValue("8");
      await expect(panel(page)).toContainText("Nicht gesendet");
      await peer.reload();
      await expect(field(peer)).toHaveValue("4");
      await expect(panel(peer)).toContainText("Nicht gesendet");
      expect(writes).toEqual([]);
      expect(balances()).toBe(saved);
      health(40, 0);
      const updated = stored();
      await refresh(page);
      await expect(field(page)).toHaveValue("8");
      await expect(panel(page).locator("dd")).toHaveText([
        "35 / 60",
        "0",
        "40 / 60",
        "0",
      ]);
      await page.screenshot({
        path: info.outputPath("changed.png"),
        fullPage: true,
      });
      await panel(page)
        .getByRole("button", {
          name: keep ? "Behalten und prüfen" : "Verwerfen",
        })
        .click();
      if (keep) await expect(panel(page)).toContainText("32 / 60");
      else await expect(field(page)).toHaveCount(0);
      await expect(page.locator("main header b,strong").first()).toHaveText(
        "40",
      );
      expect(stored()).toBe(updated);
    },
  );
test("warns across tabs, cancels and then locks until server sign-out", async ({
  page,
  context,
  browser,
}) => {
  await open(page);
  const phone = await browser.newPage({ locale: "de-DE" });
  await open(phone);
  await begin(phone, "12");
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await expect(panel(peer)).toBeVisible();
  const initial = stored();
  await begin(page, "unfinished");
  const exit = peer.getByRole("button", { name: "Diesen Browser abmelden" });
  const indicator = peer.locator(".masthead aside");
  await expect(indicator).toBeVisible();
  await indicator.getByRole("button", { name: "Verbunden" }).click();
  await expect(indicator.locator("time")).toBeVisible();
  await exit.click();
  await expect(indicator).toHaveCount(0);
  await expect(peer.locator(".masthead time")).toHaveCount(0);
  await peer.getByRole("button", { name: "Abbrechen" }).click();
  await expect(indicator).toBeVisible();
  await indicator.getByRole("button", { name: "Verbunden" }).click();
  await expect(indicator.locator("time")).toBeVisible();
  await expect(field(page)).toHaveValue("unfinished");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(field(page)).toHaveValue("unfinished");
  await exit.click();
  await peer.getByRole("button", { name: "Trotzdem abmelden" }).click();
  for (const tab of [page, peer]) {
    await expect(tab.getByText("Browser gesperrt")).toBeVisible();
    await expect(tab.locator(".masthead aside, .masthead time")).toHaveCount(0);
    await expect(panel(tab)).toHaveCount(0);
  }
  expect(await drafts(page)).toHaveLength(1);
  expect(JSON.stringify(await drafts(page))).not.toContain("unfinished");
  expect(stored()).toBe(initial);
  await context.setOffline(false);
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  expect(await drafts(page)).toEqual([]);
  await phone.reload();
  await expect(field(phone)).toHaveValue("12");
  await expect(panel(phone)).toContainText("28 / 60");
  await phone.close();
});
async function offlineShell(profile: BrowserContext) {
  // Only serve the public production build. The browser and its API remain offline.
  await profile.route(
    /^https?:\/\/[^/]+\/(?:assets\/[\w.-]+|sheet)$/,
    (route) => {
      const path = new URL(route.request().url()).pathname;
      return route.fulfill({
        path: path === "/sheet" ? "dist/index.html" : "dist" + path,
      });
    },
  );
  await profile.setOffline(true);
}
async function expectLocked(page: Page, sealed: (string | null)[]) {
  await expect(
    page.getByRole("heading", { name: "Browser gesperrt" }),
  ).toBeVisible();
  await expect(page.locator("form, input, [data-damage]")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Nera");
  expect(await drafts(page)).toEqual(sealed);
}
test("keeps encrypted input locked through offline reload, restart and expiry until sign-out", async ({
  baseURL,
  browser,
}, info) => {
  const launch = () =>
    chromium.launchPersistentContext(info.outputPath("profile"), {
      baseURL,
      locale: "de-DE",
      reducedMotion: "reduce",
      viewport: { width: 360, height: 800 },
    });
  let profile = await launch();
  try {
    const editor = await profile.newPage();
    await open(editor);
    const peer = await profile.newPage();
    await peer.goto("/sheet");
    await expect(panel(peer)).toBeVisible();
    const saved = balances();
    const original = await browser.newContext({
      baseURL,
      storageState: await profile.storageState(),
    });
    const session = async () =>
      (await original.request.get("/api/session")).json();
    const { signOutId } = await session();
    expect(signOutId).toBeTruthy();
    await begin(editor, "8");
    const sealed = await savedDraft(editor);
    await editor.reload();
    await expect(field(editor)).toHaveValue("8");
    expect(await drafts(editor)).toEqual(sealed);
    await offlineShell(profile);
    const offlineRequests: string[] = [];
    profile.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/"))
        offlineRequests.push(request.method() + " " + path);
    });
    const leave = peer.getByRole("button", { name: "Diesen Browser abmelden" });
    await leave.click();
    await peer.getByRole("button", { name: "Abbrechen" }).click();
    await expect(field(editor)).toHaveValue("8");
    await leave.click();
    await peer.getByRole("button", { name: "Trotzdem abmelden" }).click();
    await expect(
      peer.getByRole("button", { name: "Abmeldung erneut versuchen" }),
    ).toBeEnabled();
    for (const tab of [editor, peer]) {
      await expectLocked(tab, sealed);
      // On reload Chromium can signal "online" to the outgoing document
      // after Playwright loses network control. Keep only that document offline.
      await tab.evaluate(() => {
        const policy = document.createElement("meta");
        policy.httpEquiv = "Content-Security-Policy";
        policy.content = "connect-src 'none'";
        document.head.append(policy);
      });
      await tab.reload();
      await expectLocked(tab, sealed);
    }
    expect((await session()).authenticated).toBe(true);
    // Close both offline pages before Chromium restores connectivity on exit.
    await editor.close();
    await peer.close();
    await profile.close();
    expect(offlineRequests).toEqual(["DELETE /api/session"]);
    expect((await session()).authenticated).toBe(true);
    profile = await launch();
    await offlineShell(profile);
    const reopened = await profile.newPage();
    const second = await profile.newPage();
    await reopened.clock.install({ time: new Date(start) });
    const attempts: string[] = [];
    profile.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/"))
        attempts.push(request.method() + " " + path);
    });
    for (const tab of [reopened, second]) {
      await tab.goto("/sheet");
      await expectLocked(tab, sealed);
    }
    at(4);
    await reopened.clock.fastForward(4 * hour);
    for (const tab of [reopened, second]) await expectLocked(tab, sealed);
    expect(attempts).toEqual([]);
    await reopened.screenshot({
      path: info.outputPath("locked.png"),
      fullPage: true,
    });
    const ended = profile.waitForEvent(
      "response",
      (response) =>
        response.request().method() === "DELETE" &&
        response.url().endsWith("/api/session"),
    );
    await profile.setOffline(false);
    const confirmation = await ended;
    expect(confirmation.request().headers()["x-mira-sign-out"]).toBe(signOutId);
    expect(confirmation.status()).toBe(204);
    expect(attempts[0]).toBe("DELETE /api/session");
    for (const tab of [reopened, second]) {
      await expect(tab.getByLabel("E-Mail-Adresse")).toBeVisible();
      expect(
        await tab.evaluate(() =>
          Object.keys(localStorage).filter((key) => key.startsWith("mira:")),
        ),
      ).toEqual([]);
    }
    expect((await session()).authenticated).toBe(false);
    await original.close();
    await signIn(reopened, jo);
    await expect(reopened.getByRole("heading", { name: "Sora" })).toBeVisible();
    await second.reload();
    await expect(second.getByRole("heading", { name: "Sora" })).toBeVisible();
    for (const tab of [reopened, second]) {
      await expect(tab.locator("[data-damage] input")).toHaveCount(0);
      expect(await drafts(tab)).toEqual([]);
    }
    expect(balances()).toBe(saved);
  } finally {
    await profile.close();
  }
});
test("keeps a copied tab independent and checks the original target on reload", async ({
  page,
}) => {
  await open(page);
  await begin(page);
  const popup = page.waitForEvent("popup");
  await page.evaluate(() => {
    window.open("/sheet", "_blank");
  });
  const copy = await popup;
  await expect(panel(copy)).toBeVisible();
  await expect(field(copy)).toHaveCount(0);
  await begin(copy, "4");
  await panel(copy).getByRole("button", { name: "Abbrechen" }).click();
  await page.reload();
  await expect(field(page)).toHaveValue("8");

  try {
    move(jo);
    await page.reload();
    for (const tab of [page, copy])
      await expect(tab.getByText("Figur nicht verfügbar")).toBeVisible();
    expect(await drafts(page)).toEqual([]);
  } finally {
    move(sam);
  }
  await page.reload();
  await expect(panel(page)).toBeVisible();
  await expect(field(page)).toHaveCount(0);
});
test("refuses an unprotected first edit when storage is full", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => {
    let size = 1024 * 1024;
    while (size > 0) {
      try {
        localStorage.setItem("filler" + localStorage.length, "x".repeat(size));
      } catch {
        size = Math.floor(size / 2);
      }
    }
  });
  await panel(page).getByRole("button").click();
  await expect(panel(page).getByRole("alert")).toBeVisible();
  await expect(field(page)).toHaveCount(0);
});
async function holdEncryption(page: Page) {
  await page.evaluate(() => {
    const encrypt = crypto.subtle.encrypt.bind(crypto.subtle);
    const gate = new Promise<void>((resolve) =>
      window.addEventListener("finish-encryption", () => resolve(), {
        once: true,
      }),
    );
    crypto.subtle.encrypt = async (...args) => {
      crypto.subtle.encrypt = encrypt;
      await gate;
      return encrypt(...args);
    };
  });
}
test("warns before reload while encrypting and keeps the editor on cancelled sign-out", async ({
  page,
}) => {
  await open(page);
  await holdEncryption(page);
  await begin(page);
  await page.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(field(page)).toHaveValue("8");
  const dialog = page.waitForEvent("dialog");
  const navigating = page.evaluate(() => location.reload());
  const warning = await dialog;
  expect(warning.type()).toBe("beforeunload");
  await warning.dismiss();
  await navigating;
  await page.evaluate(() =>
    window.dispatchEvent(new Event("finish-encryption")),
  );
  await expect
    .poll(async () =>
      (await drafts(page)).some((value) => value && value.trim().length > 60),
    )
    .toBe(true);
  await page.reload();
  await expect(field(page)).toHaveValue("8");
});
test("restores even the first edit when encryption finishes after verified return", async ({
  page,
}) => {
  await page.clock.install({ time: new Date(start) });
  await open(page);
  await holdEncryption(page);
  await begin(page);
  at(4);
  await page.clock.fastForward(4 * hour);
  await page.getByRole("button", { name: "Zur Anmeldung" }).click();
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  await page.evaluate(() =>
    window.dispatchEvent(new Event("finish-encryption")),
  );
  await expect(field(page)).toHaveValue("8");
});
function move(email: string, name: "Nera" | "Sora" = "Nera") {
  fixture(
    `UPDATE app.characters SET owner_id=(SELECT id FROM app.accounts WHERE email='${email}') WHERE name='${name}'`,
  );
}
for (const other of [false, true])
  test(
    "clears lost ownership discovered by new tab with " +
      (other ? "only another sheet" : "no sheet"),
    async ({ page, context }) => {
      await open(page);
      await holdEncryption(page);
      await begin(page);
      try {
        move(jo);
        if (other) move(sam, "Sora");
        const peer = await context.newPage();
        await peer.goto("/sheet");
        await expect(
          peer.getByRole("heading", {
            name: other ? "Sora" : "Noch keine Figur",
          }),
        ).toBeVisible();
        await expect(field(peer)).toHaveCount(0);
        await expect(page.getByText("Figur nicht verfügbar")).toBeVisible();
        expect(await drafts(page)).toEqual([]);
      } finally {
        if (other) move(jo, "Sora");
        move(sam);
      }
      await page.getByRole("button", { name: "Zurück zum Konto" }).click();
      await expect(panel(page)).toBeVisible();
      await expect(field(page)).toHaveCount(0);
      await begin(page, "4");
      await expect
        .poll(async () =>
          (await drafts(page)).some(
            (value) => value && value.trim().length > 60,
          ),
        )
        .toBe(true);
      await page.evaluate(() =>
        window.dispatchEvent(new Event("finish-encryption")),
      );
      await refresh(page);
      await page.reload();
      await expect(field(page)).toHaveValue("4");
    },
  );
for (const other of [false, true])
  test(
    "covers an open sheet when the draft is discarded just before a peer receives " +
      (other ? "only another sheet" : "no sheet"),
    async ({ page, context }) => {
      await open(page);
      await begin(page);
      const before = balances();
      const peer = await context.newPage();
      await peer.route("**/api/character", async (route) => {
        const response = await route.fetch();
        expect(response.status()).toBe(other ? 200 : 204);
        await panel(page).getByRole("button", { name: "Abbrechen" }).click();
        expect(await drafts(page)).toEqual([]);
        await route.fulfill({ response });
      });
      const reads: string[] = [];
      await page.route("**/api/character", (route) => {
        reads.push(route.request().headers()["x-mira-character"] ?? "entry");
        return other ? route.abort() : route.continue();
      });
      try {
        move(jo);
        if (other) move(sam, "Sora");
        await peer.goto("/sheet");
        await expect(
          peer.getByRole("heading", {
            name: other ? "Sora" : "Noch keine Figur",
          }),
        ).toBeVisible();
        if (other) {
          await expect(page.getByRole("alert")).toContainText(
            "Keine Verbindung",
          );
          await expect(panel(page)).toHaveCount(0);
          await expect(page.getByRole("heading", { name: "Nera" })).toHaveCount(
            0,
          );
          await page.unroute("**/api/character");
          await page.getByRole("button", { name: "Erneut versuchen" }).click();
        }
        await expect(page.getByText("Figur nicht verfügbar")).toBeVisible();
        await expect(panel(page)).toHaveCount(0);
        expect(reads).toEqual([process.env.MIRA_TEST_NERA]);
        expect(await drafts(page)).toEqual([]);
        expect(balances()).toBe(before);
      } finally {
        if (other) move(jo, "Sora");
        move(sam);
      }
    },
  );
for (const restored of [true, false])
  test(
    "forgets the older draft during a failed recheck with access " +
      (restored ? "restored" : "lost"),
    async ({ page, context }) => {
      await open(page);
      const prior = await context.newPage();
      await prior.goto("/sheet");
      await begin(prior, "4");
      const peer = await context.newPage();
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let ready!: () => void;
      const captured = new Promise<void>((resolve) => {
        ready = resolve;
      });
      await peer.route("**/api/character", (route) => route.abort());
      await peer.route(
        "**/api/character",
        async (route) => {
          const response = await route.fetch();
          expect(response.status()).toBe(204);
          ready();
          await gate;
          await route.fulfill({ response });
        },
        { times: 1 },
      );
      try {
        move(jo);
        await peer.goto("/sheet");
        await captured;
        await begin(page);
        for (const tab of [prior, page])
          await tab.route("**/api/character", (route) => route.abort());
        release();
        for (const tab of [prior, page]) {
          await expect(tab.getByRole("alert")).toContainText(
            "Keine Verbindung",
          );
          await expect(panel(tab)).toHaveCount(0);
        }
        expect(await drafts(page)).toHaveLength(1);
        if (restored) move(sam);
        for (const tab of [page, prior]) await tab.unroute("**/api/character");
        await page.getByRole("button", { name: "Erneut versuchen" }).click();
        if (restored) {
          await expect(field(page)).toHaveValue("8");
          await prior.reload();
          await expect(panel(prior)).toBeVisible();
          await expect(prior.locator("[data-damage] input")).toHaveCount(0);
        } else {
          for (const tab of [prior, page])
            await expect(tab.getByText("Figur nicht verfügbar")).toBeVisible();
          expect(await drafts(page)).toEqual([]);
        }
      } finally {
        release();
        move(sam);
      }
    },
  );
test("ignores an older empty account response after a new authorised edit", async ({
  page,
  context,
}) => {
  await open(page);
  const peer = await context.newPage();
  let release!: () => void, ready!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const received = new Promise<void>((resolve) => {
    ready = resolve;
  });
  await peer.route(
    "**/api/character",
    async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(204);
      ready();
      await gate;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  try {
    move(jo);
    await peer.goto("/sheet");
    await received;
  } finally {
    move(sam);
  }
  await page.reload();
  await begin(page);
  release();
  await expect(peer.getByRole("heading", { name: "Nera" })).toBeVisible({
    timeout: 15000,
  });
  await expect(field(page)).toHaveValue("8");
  await page.reload();
  await expect(field(page)).toHaveValue("8");
});
for (const restored of [false, true])
  test(
    "rechecks a late activity denial with access " +
      (restored ? "restored" : "lost"),
    async ({ page }) => {
      await open(page);
      let release!: () => void, ready!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const received = new Promise<void>((resolve) => {
        ready = resolve;
      });
      let attempts = 0;
      await page.route("**/api/session/activity", async (route) => {
        attempts++;
        const response = await route.fetch();
        expect(response.status()).toBe(404);
        ready();
        await gate;
        await route.fulfill({ response });
      });
      try {
        move(jo);
        await page.getByRole("switch").click();
        await received;
        if (restored) move(sam);
        await begin(page);
        const read = page.waitForResponse("**/api/character");
        release();
        expect((await read).status()).toBe(restored ? 200 : 404);
        if (restored) {
          await expect(field(page)).toHaveValue("8");
          await page.reload();
          await expect(field(page)).toHaveValue("8");
        } else {
          await expect(page.getByText("Figur nicht verfügbar")).toBeVisible();
          await expect(panel(page)).toHaveCount(0);
          expect(await drafts(page)).toEqual([]);
        }
        expect(attempts).toBe(1);
      } finally {
        move(sam);
      }
    },
  );
test("clears a revoked draft when a second sign-in form detects suspension before failed credentials", async ({
  page,
  context,
}) => {
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await expect(peer.getByLabel("E-Mail-Adresse")).toBeVisible();
  await open(page);
  const saved = balances();
  await begin(page);
  const suspend = (value: boolean) =>
    fixture(`UPDATE app.accounts SET suspended=${value} WHERE email='${sam}'`);
  try {
    suspend(true);
    await signIn(peer, sam, "wrong");
    await expect(peer.getByRole("alert")).toContainText("falsch");
    await expect(
      page.getByRole("heading", { name: "Sitzung beendet" }),
    ).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
    expect(await drafts(page)).toEqual([]);
  } finally {
    suspend(false);
  }
  await context.setOffline(true);
  await context.setOffline(false);
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  expect(await (await page.request.get("/api/session")).json()).toEqual({
    authenticated: false,
  });
  expect(balances()).toBe(saved);
});
test("clears the draft on suspension even after access is restored", async ({
  page,
}) => {
  await open(page);
  await begin(page);
  const suspend = (value: boolean) =>
    fixture(`UPDATE app.accounts SET suspended=${value} WHERE email='${sam}'`);
  try {
    suspend(true);
    await page.getByRole("button", { name: "Verbunden" }).click();
    await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
    await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
    expect(await drafts(page)).toEqual([]);
  } finally {
    suspend(false);
  }
  await signIn(page);
  await expect(panel(page)).toBeVisible();
  await expect(field(page)).toHaveCount(0);
});
test("clears lost ownership in both tabs", async ({ page, context }) => {
  await open(page);
  await begin(page);
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await begin(peer, "4");

  try {
    move(jo);
    await page.getByRole("button", { name: "Verbunden" }).click();
    await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
    for (const tab of [page, peer]) {
      await expect(tab.getByText("Figur nicht verfügbar")).toBeVisible();
      await expect(panel(tab)).toHaveCount(0);
    }
    expect(await drafts(page)).toEqual([]);
  } finally {
    move(sam);
  }
});
test("never restores the first account after a switch, wake, Back or late response", async ({
  page,
  context,
}) => {
  await page.clock.install({ time: new Date(start) });
  await open(page);
  const saved = balances();
  await begin(page);
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await begin(peer, "4");
  await visibility(peer, true);
  let release!: () => void, ready!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const received = new Promise<void>((r) => (ready = r));
  await page.route(
    "**/api/character",
    async (route) => {
      const response = await route.fetch();
      ready();
      await gate;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Verbunden" }).click();
  await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
  await received;
  at(4);
  await page.clock.fastForward(4 * hour);
  await page.getByRole("button", { name: "Zur Anmeldung" }).click();
  await signIn(page, jo);
  await expect(page.getByText("Sora", { exact: true })).toBeVisible();
  expect(await drafts(page)).toEqual([]);
  release();
  await visibility(peer, false);
  await expect(peer.getByText("Sora", { exact: true })).toBeVisible();
  await peer.goto("about:blank");
  await peer.goBack();
  for (const tab of [page, peer]) {
    await expect(tab.getByText("Sora", { exact: true })).toBeVisible();
    await expect(field(tab)).toHaveCount(0);
    await expect(tab.locator("[data-damage] input")).toHaveCount(0);
    await expect(tab.locator("body")).not.toContainText("Nera");
    expect(await drafts(tab)).toEqual([]);
  }
  expect(balances()).toBe(saved);
});
