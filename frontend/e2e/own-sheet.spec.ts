import { visibility } from "./visibility";
import { test, expect, type Page } from "@playwright/test";

const sam = "Sam.a+Table@example.test";
const jo = "Jo@example.test";
const many = "Many@example.test";
const nera = process.env.MIRA_TEST_NERA;
const ash = process.env.MIRA_TEST_TARGET;
if (!nera || !ash) throw Error("Missing isolated targets");
const sheet = "/api/character";
const leave = (page: Page) =>
  page.getByRole("button", { name: "Diesen Browser abmelden" });
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
async function signIn(page: Page, email = sam) {
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill("Café at the table ");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
}
async function session(page: Page): Promise<string> {
  return (await (await page.request.get("/api/session")).json()).signOutId;
}
test("opens only Nera on the phone and signs out from the sheet", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/sheet");
  await signIn(page);
  await expect(heading(page, "Nera")).toBeVisible();
  await expect(page.getByRole("img")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("nera.png"), fullPage: true });
  await leave(page).tap();
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  await expect(heading(page, "Nera")).toHaveCount(0);
});
test("distinguishes ambiguous entry from a specific owned destination", async ({
  page,
}, info) => {
  await page.goto("/sheet");
  await signIn(page, many);
  await expect(heading(page, "Mehrere Figuren")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Figur erfassen" }),
  ).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/Ash|Elm|Noch keine/);
  await page.screenshot({ path: info.outputPath("multiple.png") });
  await page.goto("/#character=" + ash);
  await expect(heading(page, "Ash")).toBeVisible();
});
for (const target of [nera, "f".repeat(64)]) {
  test(
    "checks a signed-out " +
      (target === nera ? "foreign" : "absent") +
      " link only after login",
    async ({ page }, info) => {
      let reads = 0;
      page.on("request", (r) => {
        if (r.url().endsWith(sheet)) reads++;
      });
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto("/#character=" + target);
      await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
      expect(reads).toBe(0);
      expect(page.url()).not.toContain(target);
      await signIn(page, jo);
      await expect(heading(page, "Figur nicht verfügbar")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Figur erfassen" }),
      ).toHaveCount(0);
      await expect(page.locator("body")).not.toContainText(/Nera|Sora/);
      expect(reads).toBe(1);
      await page.getByRole("switch").tap();
      await page.getByRole("button", { name: "English" }).tap();
      const back = page.getByRole("button", { name: "Back to account" });
      await expect(back).toBeVisible();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(back).toBeFocused();
      await expect(back).not.toHaveCSS("outline-style", "none");
      await page.screenshot({ path: info.outputPath("denied.png") });
      await back.press("Enter");
      await expect(heading(page, "Sora")).toBeVisible();
    },
  );
}
test("validates the actual inventory parent and ignores forged roles, owners and changes", async ({
  page,
  browser,
  baseURL,
}) => {
  const other = await browser.newPage({ locale: "de-DE" });
  await page.goto("/sheet");
  await other.goto("/sheet");
  await signIn(page);
  await signIn(other, jo);
  await expect(heading(page, "Nera")).toBeVisible();
  await expect(heading(other, "Sora")).toBeVisible();
  const samId = await session(page),
    joId = await session(other);
  const read = (p: Page, id: string, ref?: string, item?: string) =>
    p.request.get(sheet, {
      headers: {
        "X-Mira-Session": id,
        "X-Mira-Role": "DM",
        "X-Mira-Owner": sam,
        ...(ref ? { "X-Mira-Character": ref } : {}),
        ...(item ? { "X-Mira-Item": item } : {}),
      },
    });
  const mine = await read(page, samId),
    theirs = await read(other, joId);
  const a = mine.headers()["x-mira-character"],
    b = theirs.headers()["x-mira-character"];
  expect(a).toBe(nera);
  expect(b).toMatch(/^[a-f0-9]{64}$/);
  const own = (await mine.json()).items[0].id,
    foreign = (await theirs.json()).items[0].id;
  for (const [p, id, ref, valid, wrong] of [
    [page, samId, a, own, foreign],
    [other, joId, b, foreign, own],
  ] as const) {
    expect((await read(p, id, ref, valid)).status()).toBe(200);
    for (const denial of [
      await read(p, id, ref, wrong),
      await read(p, id, ref, "unknown"),
      await read(p, id, ref === a ? b : a),
      await read(p, id, "0".repeat(64)),
    ]) {
      expect(denial.status()).toBe(404);
      expect(await denial.json()).toEqual({ code: "character_missing" });
      expect(denial.headers()["x-mira-character"]).toBeUndefined();
    }
  }
  expect((await read(other, samId)).status()).toBe(401);
  for (const origin of ["https://elsewhere.example.test", String(baseURL)]) {
    const headers = { origin, "X-Mira-Session": joId };
    const data = { owner: jo, role: "DM", character: a, name: "Changed" };
    const unmarked = await other.request.patch(sheet, { headers, data });
    expect(unmarked.status()).toBe(403);
    const forged = await other.request.patch(sheet, {
      headers: { ...headers, "X-Mira-Request": "correct-character" },
      data,
    });
    expect(forged.status()).toBe(origin === baseURL ? 404 : 403);
  }
  expect(await session(other)).toBe(joId);
  await other.close();
});
test("keeps the open sheet during failed session verification and refreshes immediately on each reconnect", async ({
  page,
}, info) => {
  await page.clock.install();
  await page.goto("/sheet");
  await signIn(page);
  await expect(heading(page, "Nera")).toBeVisible();
  await page.clock.pauseAt(new Date(Date.now() + 10000));
  let reads = 0;
  await page.route("**/api/character", (route) => {
    reads++;
    return route.fulfill({ status: 503, json: { code: "source_unavailable" } });
  });
  await page.route(
    "**/api/session",
    (route) => route.fulfill({ status: 503, json: { code: "unavailable" } }),
    { times: 1 },
  );
  async function reconnect() {
    const checked = page.waitForResponse((response) =>
      response.url().endsWith("/api/session"),
    );
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await checked;
  }
  await reconnect();
  await expect(
    page.getByRole("alert").filter({ hasText: "Anmeldung nicht prüfen" }),
  ).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: "Nur lesbar" }),
  ).toBeVisible();
  expect(reads).toBe(1);
  await expect(heading(page, "Nera")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Anmeldung erneut prüfen" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Erneut versuchen" }),
  ).toHaveCount(1);
  await page.screenshot({ path: info.outputPath("recheck.png") });
  await reconnect();
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(page.getByRole("alert")).toContainText("Nur lesbar");
  await expect(heading(page, "Nera")).toBeVisible();
  expect(reads).toBe(2);
});

test("locks both open tabs at the known deadline without a connection", async ({
  page,
}, info) => {
  await page.clock.install();
  await page.goto("/sheet");
  await signIn(page);
  await expect(heading(page, "Nera")).toBeVisible();
  const peer = await page.context().newPage();
  await peer.goto("/sheet");
  await expect(heading(peer, "Nera")).toBeVisible();
  await page.context().setOffline(true);
  await page.clock.fastForward(3 * 3600000);
  await expect(heading(page, "Nera")).toBeVisible();
  await page.clock.fastForward(3600000);
  for (const tab of [page, peer]) {
    await expect(heading(tab, "Sitzung beendet")).toBeVisible();
    await expect(tab.locator("body")).not.toContainText("Nera");
  }
  await page.screenshot({ path: info.outputPath("expired.png") });
});
test("rechecks a sleeping tab and removes a revoked session in both tabs", async ({
  page,
  baseURL,
}) => {
  await page.goto("/sheet");
  await signIn(page);
  await expect(heading(page, "Nera")).toBeVisible();
  const peer = await page.context().newPage();
  await peer.goto("/sheet");
  await expect(heading(peer, "Nera")).toBeVisible();
  await visibility(page, true);
  await expect(heading(page, "Nera")).toHaveCount(0);
  const id = await session(page);
  const revoke = await page.request.delete("/api/session", {
    headers: {
      origin: String(baseURL),
      "X-Mira-Request": "sign-out",
      "X-Mira-Sign-Out": id,
    },
  });
  expect(revoke.status()).toBe(204);
  await visibility(page, false);
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  await expect(heading(peer, "Sitzung beendet")).toBeVisible();
  await peer.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(peer.getByLabel("E-Mail-Adresse")).toBeVisible();
  await expect(heading(peer, "Nera")).toHaveCount(0);
});
test("locks an older tab when a new tab discovers revocation before a different sign-in", async ({
  page,
  baseURL,
}) => {
  await page.goto("/sheet");
  await signIn(page);
  await expect(heading(page, "Nera")).toBeVisible();
  const revoke = await page.request.delete("/api/session", {
    headers: {
      origin: String(baseURL),
      "X-Mira-Request": "sign-out",
      "X-Mira-Sign-Out": await session(page),
    },
  });
  expect(revoke.status()).toBe(204);
  const newTab = await page.context().newPage();
  await newTab.goto("/sheet");
  await expect(newTab.getByLabel("E-Mail-Adresse")).toBeVisible();
  await expect(heading(page, "Sitzung beendet")).toBeVisible();
  await signIn(newTab, jo);
  await expect(heading(newTab, "Sora")).toBeVisible();
  await expect(heading(page, "Nera")).toHaveCount(0);
});
test("drops an outstanding sheet after sign-out and a different login", async ({
  page,
}) => {
  await page.goto("/sheet");
  await signIn(page);
  await expect(heading(page, "Nera")).toBeVisible();
  const late = await page.context().newPage();
  let settled!: () => void;
  const finished = new Promise<void>((resolve) => {
    settled = resolve;
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let fetched!: () => void;
  const ready = new Promise<void>((resolve) => {
    fetched = resolve;
  });
  await late.route(
    "**/api/character",
    async (route) => {
      const response = await route.fetch();
      fetched();
      await gate;
      await route.fulfill({ response });
      settled();
    },
    { times: 1 },
  );
  await late.goto("/sheet");
  await ready;
  await leave(page).click();
  await expect(late.getByLabel("E-Mail-Adresse")).toBeVisible();
  await signIn(page, jo);
  await expect(heading(page, "Sora")).toBeVisible();
  await late.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(heading(late, "Sora")).toBeVisible();
  release();
  await finished;
  await expect(heading(late, "Nera")).toHaveCount(0);
  await late.reload();
  await expect(heading(late, "Sora")).toBeVisible();
});
