import { chromium, test, expect, type Page } from "@playwright/test";
import { at, hour, sql } from "./session-fixture";
import { checkPartialSheet } from "./partial-sheet";

const save = (page: Page) =>
  page.getByRole("button", { name: "Figur speichern" });
const name = (page: Page) => page.getByLabel("Name der Figur");
const dex = (page: Page) => page.getByLabel("Geschicklichkeit");
const rules = (page: Page) =>
  page.getByRole("checkbox", { name: /Standard 2024/ });
const snapshot = (includeReceipts = true) => {
  const rows = sql(String(process.env.MIRA_TEST_SNAPSHOT));
  return includeReceipts
    ? rows
    : rows
        .split("\n")
        .filter((r) => !r.startsWith("app.creation_receipts|"))
        .join("\n");
};
const row = (email: string) =>
  sql(`SELECT c.name,c.schema_version,c.revision,c.data->>'kind',c.data->'baseAbilities'->>'dexterity',r.revision,p.namespace,p.version,s.compendium_entry_id
 FROM app.characters c JOIN app.accounts a ON a.id=c.owner_id JOIN app.rule_contexts r ON r.id=c.rule_context_id
 JOIN app.rule_context_packages p ON p.rule_context_id=r.id JOIN app.rule_context_rule_sets s ON s.rule_context_id=r.id WHERE a.email='${email}'`);
async function login(page: Page, email: string) {
  await page.goto("/sheet");
  await credentials(page, email);
}
async function credentials(page: Page, email: string) {
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill("Café at the table ");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
}
async function draft(page: Page, email: string, value = "16") {
  await login(page, email);
  await page.getByRole("button", { name: "Figur erfassen" }).click();
  await rules(page).check();
  await expect(save(page)).toBeDisabled();
  await name(page).fill("Nera");
  if (value) await dex(page).fill(value);
}
test.beforeEach(() => at(0));
test("creates one partial character and reopens the same sheet on another device", async ({
  page,
  browser,
}, info) => {
  const email = "Empty@example.test";
  await draft(page, email);
  await rules(page).uncheck();
  await expect(save(page)).toBeDisabled();
  await rules(page).check();
  await page.setViewportSize({ width: 320, height: 800 });
  const choices = page.getByRole("button", { name: /eintragen$/ });
  await expect(choices).toHaveCount(4);
  await rules(page).press("Tab");
  for (const choice of [
    page.getByLabel("Persönliches TP-Maximum"),
    page.getByLabel("Zusätzliche Sprache"),
    ...(await choices.all()),
  ]) {
    await expect(choice).toBeFocused();
    await page.keyboard.press("Tab");
  }
  await expect(
    page.getByRole("button", { name: "Entwurf verwerfen" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(save(page)).toBeFocused();
  await expect(save(page)).not.toHaveCSS("outline-style", "none");
  await page.screenshot({
    path: info.outputPath("editor.png"),
    fullPage: true,
  });
  await save(page).press("Enter");
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  expect(row(email)).toBe(
    "Nera|2|1|partial|16|1|core|C|core:rule-set:standard:2024",
  );
  const confirmed = snapshot();
  await checkPartialSheet(page, info);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  const peer = await browser.newPage({ locale: "de-DE" });
  try {
    await login(peer, email);
    await expect(peer.getByRole("heading", { name: "Nera" })).toBeVisible();
    await expect(peer.getByText("+3", { exact: true })).toHaveCount(2);
    expect(snapshot()).toBe(confirmed);
  } finally {
    await peer.close();
  }
});
test("keeps a rejected first level out of the preview across reconnect", async ({
  page,
  context,
}) => {
  const email = "MissingPaths@example.test";
  await draft(page, email);
  await page.getByRole("button", { name: /Paladin eintragen/ }).click();
  const summary = page.locator(".level-summary");
  await expect(summary).toContainText("Paladin 1");
  const rejected = page.waitForResponse(
    (response) =>
      response.request().headers()["x-mira-request"] === "create-character",
  );
  await save(page).click();
  expect((await rejected).status()).toBe(422);
  const notice = page.getByText(/gewählte Regelsatz ist nicht verfügbar/);
  await expect(notice).toBeVisible();
  await expect(summary).toHaveCount(0);
  await context.setOffline(true);
  await expect(save(page)).toBeDisabled();
  await expect(summary).toHaveCount(0);
  await context.setOffline(false);
  await expect(save(page)).toBeEnabled();
  await expect(notice).toBeVisible();
  await expect(summary).toHaveCount(0);
  await dex(page).fill("15");
  await expect(summary).toContainText("Paladin 1");
  expect(row(email)).toBe("");
});
test("waits for the session and a fresh empty account on reconnect", async ({
  page,
  context,
}) => {
  await draft(page, "Refresh@example.test");
  await context.setOffline(true);
  await expect(save(page)).toBeDisabled();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/session",
    async (route) => {
      await gate;
      await route.abort();
    },
    { times: 1 },
  );
  const session = page.waitForRequest("**/api/session");
  await context.setOffline(false);
  await session;
  await expect(save(page)).toBeDisabled({ timeout: 1000 });
  release();
  const retry = page.getByRole("button", { name: "Anmeldung erneut prüfen" });
  await expect(retry).toBeVisible();
  await expect(save(page)).toBeDisabled();
  await expect(dex(page)).toBeEditable();
  let finish!: () => void;
  const hold = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route(
    "**/api/character",
    async (route) => {
      await hold;
      await route.continue();
    },
    { times: 1 },
  );
  const read = page.waitForRequest("**/api/character", { timeout: 5000 });
  await retry.click();
  await read;
  await expect(save(page)).toBeDisabled();
  await dex(page).fill("15");
  finish();
  await expect(save(page)).toBeEnabled();
  await expect(dex(page)).toHaveValue("15");
  expect(row("Refresh@example.test")).toBe("");
});
test("releases a competing tab when the sender receives confirmation", async ({
  page,
  context,
}) => {
  const email = "Second@example.test";
  await draft(page, email);
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await peer.getByRole("button", { name: "Figur erfassen" }).click();
  await name(peer).fill("Nera");
  await dex(peer).fill("9");
  await rules(peer).check();
  // Queue both clicks before either tab has reserved the operation.
  await page.evaluate(
    () =>
      new Promise<void>((ready) => {
        void navigator.locks.request(
          "mira-sign-out-cleanup",
          () =>
            new Promise<void>((release) => {
              window.addEventListener("release", () => release(), {
                once: true,
              });
              ready();
            }),
        );
      }),
  );
  let confirm!: () => void;
  const gate = new Promise<void>((resolve) => {
    confirm = resolve;
  });
  await page.route(
    "**/api/character",
    async (route) => {
      const response = await route.fetch();
      await gate;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await save(page).click();
  await expect(page.getByText(/Nera wird angelegt/)).toBeVisible();
  await save(peer).click();
  await expect(peer.getByText(/Nera wird angelegt/)).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("release")));
  await expect(peer.getByText(/anderer Auftrag/)).toBeVisible();
  await expect(save(peer)).toBeDisabled();
  confirm();
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  await expect(save(peer)).toBeEnabled();
  await save(peer).click();
  await expect(peer.getByText(/bereits eine Figur gespeichert/)).toBeVisible();
  await expect(dex(peer)).toHaveValue("9");
  expect(row(email)).toContain("|partial|16|");
});
for (const parallel of [false, true]) {
  test(
    "keeps the losing same-name draft, simultaneous " + parallel,
    async ({ page, browser }, info) => {
      const email = parallel ? "Race@example.test" : "Later@example.test";
      const peer = await browser.newPage({ locale: "de-DE" });
      try {
        await Promise.all([draft(page, email), draft(peer, email, "9")]);
        if (parallel)
          await Promise.all([save(page).click(), save(peer).click()]);
        else {
          await save(page).click();
          await expect(
            page.getByRole("heading", { name: "Nera" }),
          ).toBeVisible();
          await save(peer).click();
        }
        const lost = await Promise.race(
          [page, peer].map(async (p) => {
            await p.getByText(/bereits eine Figur gespeichert/).waitFor();
            return p;
          }),
        );
        await expect(dex(lost)).toHaveValue(lost === page ? "16" : "9");
        await expect(save(lost)).toBeDisabled();
        const expected = lost === page ? "9" : "16";
        await expect(lost.getByText("Gespeichert für Nera")).toBeVisible();
        await expect(
          lost.getByText("Geschicklichkeit " + expected, { exact: true }),
        ).toBeVisible();
        await lost.screenshot({
          path: info.outputPath("conflict.png"),
          fullPage: true,
        });
        expect(row(email)).toBe(
          "Nera|2|1|partial|" +
            expected +
            "|1|core|C|core:rule-set:standard:2024",
        );
        const before = snapshot();
        await lost.getByRole("button", { name: "Entwurf verwerfen" }).click();
        await expect(lost.getByRole("heading", { name: "Nera" })).toBeVisible();
        expect(snapshot()).toBe(before);
      } finally {
        await peer.close();
      }
    },
  );
}
test("checks access, required name, explicit context and operation identity on the server", async ({
  page,
}) => {
  // Two installed rule sets must never turn omission into a default.
  sql(`INSERT INTO compendium.entry_identities(id,type,edition) VALUES('alternative','rule-set','2024');
  INSERT INTO compendium.package_entries(namespace,version,entry_id,content_hash,data)
  SELECT namespace,version,'alternative',content_hash,data FROM compendium.package_entries WHERE entry_id='core:rule-set:standard:2024'`);
  const email = "Double@example.test";
  await draft(page, email, "");
  const before = snapshot(false);
  await page.route(
    "**/api/character",
    async (route) => {
      const req = route.request();
      if (req.method() !== "POST") return route.continue();
      const body = req.postDataJSON();
      const headers = req.headers();
      for (const fields of [
        { name: "  " },
        { ruleSet: undefined },
        { version: "missing" },
        { ruleSet: "alternative" },
      ]) {
        const res = await route.fetch({
          postData: { ...body, ...fields, operation: crypto.randomUUID() },
        });
        expect(res.status()).toBe(
          "name" in fields ||
            (fields.ruleSet === undefined && "ruleSet" in fields)
            ? 400
            : 422,
        );
      }
      expect(
        (
          await route.fetch({
            headers: { ...headers, "x-mira-session": "a".repeat(64) },
          })
        ).status(),
      ).toBe(401);
      expect(snapshot(false)).toBe(before);
      const [first, again] = await Promise.all([route.fetch(), route.fetch()]);
      expect(first.status()).toBe(200);
      expect(await again.json()).toEqual(await first.json());
      expect(
        (
          await route.fetch({
            postData: { ...body, baseAbilities: { dexterity: 10 } },
          })
        ).status(),
      ).toBe(409);
      await route.fulfill({ response: first });
    },
    { times: 1 },
  );
  const confirmation = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/character") &&
      response.request().method() === "POST",
  );
  await save(page).tap();
  expect((await confirmation).status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  expect(row(email)).toBe(
    "Nera|2|1|partial||1|core|C|core:rule-set:standard:2024",
  );
});
test("rolls back a broken rule, retains the input and permits correction", async ({
  page,
}) => {
  const email = "Broken@example.test";
  await draft(page, email);
  const before = snapshot(false);
  sql(
    "BEGIN; CREATE TABLE app.saved_rule AS SELECT * FROM compendium.package_entries WHERE data->>'mechanic'='initiative'; UPDATE compendium.package_entries SET data='{}' WHERE data->>'mechanic'='initiative'; COMMIT",
  );
  try {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(
      "**/api/character",
      async (route) => {
        const response = await route.fetch();
        await hold;
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    await save(page).click();
    await expect(page.getByText(/Nera wird angelegt/)).toBeVisible();
    await page.getByRole("button", { name: "Diesen Browser abmelden" }).click();
    await page.getByRole("button", { name: "Abbrechen" }).click();
    await expect(dex(page)).toHaveValue("16");
    release();
    await expect(page.getByRole("alert")).toContainText("Regelsatz");
    await expect(dex(page)).toHaveValue("16");
    expect(snapshot(false)).toBe(before);
  } finally {
    sql(
      "UPDATE compendium.package_entries p SET data=b.data FROM app.saved_rule b WHERE p.entry_id=b.entry_id AND p.version=b.version; DROP TABLE app.saved_rule",
    );
  }
  await save(page).click();
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
});
for (const committed of [true, false]) {
  test(
    "persists an unconfirmed request and blocks a second creation, committed " +
      committed,
    async ({ page, context }, info) => {
      const email = committed ? "After@example.test" : "Before@example.test";
      await draft(page, email);
      const peer = await context.newPage();
      await peer.goto("/sheet");
      await peer.getByRole("button", { name: "Figur erfassen" }).click();
      await name(peer).fill("Nera");
      await dex(peer).fill("9");
      await rules(peer).check();
      const bodies: string[] = [];
      let unavailable = true;
      await context.route("**/api/character", async (route) => {
        const req = route.request();
        if (req.method() === "POST") {
          bodies.push(req.postData()!);
          if (
            unavailable &&
            req.headers()["x-mira-request"] === "reconcile-character"
          )
            return route.abort();
        }
        await route.continue();
      });
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(
        "**/api/character",
        async (route) => {
          bodies.push(route.request().postData()!);
          if (committed) expect((await route.fetch()).status()).toBe(200);
          await gate;
          await route.abort();
        },
        { times: 1 },
      );
      await save(page).click();
      await expect(page.getByText(/Nera wird angelegt/)).toBeVisible();
      await expect(save(page)).toBeDisabled();
      release();
      await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
      await expect(save(page)).toBeDisabled();
      await page.screenshot({
        path: info.outputPath("unknown.png"),
        fullPage: true,
      });
      await expect(peer.getByText(/anderer Auftrag/)).toBeVisible();
      await expect(save(peer)).toBeDisabled();
      await expect(dex(peer)).toBeEditable();
      await expect(dex(peer)).toHaveValue("9");
      await peer.getByRole("button", { name: "Entwurf verwerfen" }).click();
      await expect(peer.getByText(/Speicherung unbestätigt/)).toBeVisible();
      expect(Boolean(row(email))).toBe(committed);
      await peer.close();
      if (committed)
        sql(
          `UPDATE app.characters SET name='Aster',revision=revision+1 WHERE owner_id=(SELECT id FROM app.accounts WHERE email='${email}')`,
        );
      const prior = snapshot();
      const check = page.waitForRequest(
        (r) => r.headers()["x-mira-request"] === "reconcile-character",
      );
      await page.reload();
      await check;
      const retry = page.getByRole("button", {
        name: "Speicherung erneut prüfen",
      });
      await expect(retry).toBeEnabled();
      await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Figur erfassen" }),
      ).toHaveCount(0);
      const width = committed ? 1280 : 320;
      await page.setViewportSize({ width, height: 820 });
      if (committed) {
        await page.getByRole("switch").tap();
        await page.getByRole("button", { name: "English" }).tap();
        await expect(
          page.getByRole("button", { name: "Check save again" }),
        ).toBeEnabled();
      }
      const action = page.getByRole("button", {
        name: committed ? "Check save again" : "Speicherung erneut prüfen",
      });
      await action.focus();
      await action.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(action).toBeFocused();
      await expect(action).not.toHaveCSS("outline-style", "none");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await page.screenshot({
        path: info.outputPath("retry-" + width + ".png"),
        fullPage: true,
      });
      const replay: string[] = [];
      page.on("request", (r) => {
        if (r.headers()["x-mira-request"] === "create-character")
          replay.push(r.postData()!);
      });
      unavailable = false;
      if (committed) await action.press("Enter");
      else await page.reload();
      await expect(
        page.getByRole("heading", { name: committed ? "Aster" : "Nera" }),
      ).toBeVisible();
      await expect(action).toHaveCount(0);
      expect(replay).toEqual(committed ? [] : [bodies[0]]);
      expect(new Set(bodies).size).toBe(1);
      expect(row(email)).toContain("|partial|16|");
      if (committed) expect(snapshot()).toBe(prior);
      await expect
        .poll(() => page.evaluate(() => JSON.stringify(localStorage)))
        .not.toContain("Nera");
    },
  );
}

async function interrupt(page: Page, email: string, accepted?: number) {
  await draft(page, email);
  await page.route(
    "**/api/character",
    async (route) => {
      if (accepted !== undefined)
        expect((await route.fetch()).status()).toBe(accepted);
      await route.abort();
    },
    { times: 1 },
  );
  await save(page).click();
  await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
}
for (const outcome of ["rejected", "removed", "same"] as const) {
  test(
    "does not replay a lost " + outcome + " creation",
    async ({ page, browser }) => {
      const email = {
        rejected: "Denied@example.test",
        removed: "Gone@example.test",
        same: "Same@example.test",
      }[outcome];
      if (outcome === "rejected") {
        sql(
          "BEGIN; CREATE TABLE app.previous_rule AS SELECT * FROM compendium.package_entries WHERE data->>'mechanic'='initiative'; UPDATE compendium.package_entries SET data='{}' WHERE data->>'mechanic'='initiative'; COMMIT",
        );
        try {
          await interrupt(page, email, 422);
        } finally {
          sql(
            "UPDATE compendium.package_entries p SET data=b.data FROM app.previous_rule b WHERE p.entry_id=b.entry_id AND p.version=b.version; DROP TABLE app.previous_rule",
          );
        }
      } else if (outcome === "removed") {
        await interrupt(page, email, 200);
        sql(
          `UPDATE app.characters SET owner_id=(SELECT id FROM app.accounts WHERE email='Many@example.test') WHERE owner_id=(SELECT id FROM app.accounts WHERE email='${email}')`,
        );
      } else {
        const other = await browser.newPage({ locale: "de-DE" });
        try {
          await draft(other, email);
          await interrupt(page, email);
          await save(other).click();
          await expect(
            other.getByRole("heading", { name: "Nera" }),
          ).toBeVisible();
        } finally {
          await other.close();
        }
      }
      const before = snapshot();
      const writes: string[] = [];
      page.on("request", (r) => {
        if (r.headers()["x-mira-request"] === "create-character")
          writes.push(r.url());
      });
      await page.reload();
      if (outcome === "removed") {
        await expect(
          page.getByRole("button", { name: "Figur erfassen" }),
        ).toBeVisible();
        await expect(name(page)).toHaveCount(0);
      } else {
        await expect(
          page.getByText(
            outcome === "same"
              ? /bereits eine Figur gespeichert/
              : /gewählte Regelsatz ist nicht verfügbar/,
          ),
        ).toBeVisible();
        await expect(dex(page)).toHaveValue("16");
        if (outcome === "same") await expect(save(page)).toBeDisabled();
        else await expect(save(page)).toBeEnabled();
      }
      expect(writes).toEqual([]);
      expect(snapshot()).toBe(before);
    },
  );
}
test("a lost sign-out reply locks both tabs and preserves the other device", async ({
  page,
  context,
  browser,
}) => {
  const email = "Lock@example.test";
  await interrupt(page, email, 200);
  await context.route("**/api/character", (r) =>
    r.request().method() === "POST" ? r.abort() : r.continue(),
  );
  const peer = await context.newPage();
  await peer.goto("/sheet");
  const leave = peer.getByRole("button", { name: "Diesen Browser abmelden" });
  await expect(peer.getByRole("heading", { name: "Nera" })).toBeVisible();
  const other = await browser.newPage({ locale: "de-DE" });
  try {
    await login(other, email);
    await expect(other.getByRole("heading", { name: "Nera" })).toBeVisible();
    await leave.click();
    await peer.getByRole("button", { name: "Abbrechen" }).click();
    await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
    await context.route("**/api/session", async (route) => {
      if (route.request().method() !== "DELETE") return route.continue();
      expect((await route.fetch()).status()).toBe(204);
      await route.abort();
    });
    await leave.click();
    await peer.getByRole("button", { name: "Trotzdem abmelden" }).click();
    const retry = peer.getByRole("button", {
      name: "Abmeldung erneut versuchen",
    });
    await expect(retry).toBeEnabled();
    await expect(name(page)).toHaveCount(0);
    const calls: string[] = [];
    peer.on("request", (r) => {
      if (r.url().includes("/api/"))
        calls.push(r.method() + " " + new URL(r.url()).pathname);
    });
    await peer.reload();
    await expect(retry).toBeEnabled();
    expect(calls.every((c) => c === "DELETE /api/session")).toBe(true);
    await context.unroute("**/api/session");
    await retry.click();
    await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
    expect(
      await page.evaluate(() => JSON.stringify(localStorage)),
    ).not.toContain("Nera");
    await other.reload();
    await expect(other.getByRole("heading", { name: "Nera" })).toBeVisible();
  } finally {
    await other.close();
  }
});

const pendingRecord = (page: Page) =>
  page.evaluate(() =>
    Object.keys(localStorage).some((k) => k.endsWith(":entry:creation")),
  );
for (const scenario of ["committed", "absent", "switch", "revoked"] as const) {
  test(
    "reconciles only for the authorised account after browser restart: " +
      scenario,
    async ({ baseURL }, info) => {
      const email = scenario + "@example.test";
      const launch = () =>
        chromium.launchPersistentContext(info.outputPath("profile"), {
          baseURL,
          locale: "de-DE",
          reducedMotion: "reduce",
        });
      let profile = await launch();
      try {
        const original = await profile.newPage();
        const writes: string[] = [];
        const track = (page: Page) =>
          page.on("request", (r) => {
            if (r.headers()["x-mira-request"] === "create-character")
              writes.push(r.postData()!);
          });
        track(original);
        await interrupt(
          original,
          email,
          scenario === "committed" ? 200 : undefined,
        );
        expect(await pendingRecord(original)).toBe(true);
        expect(
          await original.evaluate(() => JSON.stringify(localStorage)),
        ).not.toContain("Nera");
        await profile.close();
        at(96);
        if (scenario === "revoked")
          sql(
            `UPDATE app.accounts SET suspended=true WHERE email='${email}'; UPDATE app.accounts SET suspended=false WHERE email='${email}'`,
          );
        profile = await launch();
        expect(
          (await profile.cookies()).some(
            (c) => c.name === "__Host-mira-session",
          ),
        ).toBe(false);
        if (scenario !== "committed") await profile.clearCookies();
        const page = await profile.newPage();
        track(page);
        await page.goto("/sheet");
        await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
        expect(await pendingRecord(page)).toBe(scenario !== "revoked");
        await expect(page.locator("body")).not.toContainText("Nera");
        await credentials(
          page,
          scenario === "switch" ? "Different@example.test" : email,
        );
        if (scenario === "switch" || scenario === "revoked") {
          await expect(
            page.getByRole("button", { name: "Figur erfassen" }),
          ).toBeVisible();
          expect(row(email)).toBe("");
          expect(row("Different@example.test")).toBe("");
        } else {
          await expect(
            page.getByRole("heading", { name: "Nera" }),
          ).toBeVisible();
          expect(row(email).split("\n")).toHaveLength(1);
        }
        await expect.poll(() => pendingRecord(page)).toBe(false);
        expect(writes).toHaveLength(scenario === "absent" ? 2 : 1);
        expect(new Set(writes).size).toBe(1);
      } finally {
        await profile.close();
      }
    },
  );
}
test("a peer settles the pending creation without displacing a denied direct link", async ({
  page,
  context,
}) => {
  const email = "Peer@example.test";
  await page.clock.install();
  await interrupt(page, email, 200);
  const link = await context.newPage();
  const calls: string[] = [];
  link.on("request", (r) => {
    if (r.url().includes("/api/character"))
      calls.push(r.method() + " " + r.headers()["x-mira-character"]);
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await link.route("**/api/character", async (route) => {
    if (!route.request().headers()["x-mira-character"]) return route.continue();
    const response = await route.fetch();
    expect(response.status()).toBe(404);
    await gate;
    await route.fulfill({ response });
  });
  const requested = link.waitForRequest("**/api/character");
  await link.goto("/#character=" + process.env.MIRA_TEST_TARGET);
  await requested;
  const peer = await context.newPage();
  await peer.goto("/sheet");
  await expect(peer.getByRole("heading", { name: "Nera" })).toBeVisible();
  await expect.poll(() => pendingRecord(peer)).toBe(false);
  release();
  expect(new Set(calls)).toEqual(
    new Set(["GET " + process.env.MIRA_TEST_TARGET]),
  );
  await page.clock.fastForward(6000);
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  await expect(
    link.getByRole("heading", { name: "Figur nicht verfügbar" }),
  ).toBeVisible();
});
test("restores only the submitted creation after timeout and same-account return", async ({
  page,
}) => {
  const email = "Expired@example.test";
  await page.clock.install();
  await interrupt(page, email);
  at(4);
  await page.clock.fastForward(4 * hour);
  await page.getByRole("button", { name: "Zur Anmeldung" }).click();
  await credentials(page, email);
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  expect(await pendingRecord(page)).toBe(false);
});
test("ignores a delayed absence after revocation in another tab", async ({
  page,
  context,
}) => {
  const email = "Late@example.test";
  await interrupt(page, email);
  let release!: () => void, received!: () => void, settle!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const ready = new Promise<void>((resolve) => {
    received = resolve;
  });
  const done = new Promise<void>((resolve) => {
    settle = resolve;
  });
  const creates: string[] = [];
  await context.route("**/api/character", async (route) => {
    const action = route.request().headers()["x-mira-request"];
    if (action === "create-character") creates.push(action);
    if (action !== "reconcile-character") return route.continue();
    const response = await route.fetch();
    expect(response.status()).toBe(404);
    received();
    await gate;
    await route.fulfill({ response });
    settle();
  });
  await page.reload();
  await ready;
  const peer = await context.newPage();
  sql(`UPDATE app.accounts SET suspended=true WHERE email='${email}'`);
  await peer.goto("/sheet");
  await expect(peer.getByLabel("E-Mail-Adresse")).toBeVisible();
  await expect.poll(() => pendingRecord(peer)).toBe(false);
  release();
  await done;
  await expect(page.locator("body")).not.toContainText("Nera");
  expect(creates).toEqual([]);
  expect(row(email)).toBe("");
});

test("recovers after the browser binding expires before the session cookie is removed", async ({
  page,
  context,
}) => {
  const email = "Unbound@example.test";
  await interrupt(page, email);
  at(96);
  await context.clearCookies({ name: "__Host-mira-browser" });
  expect(
    (await context.cookies()).some((c) => c.name === "__Host-mira-session"),
  ).toBe(true);
  await login(page, email);
  await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
  expect(row(email)).toContain("|partial|16|");
  expect(await pendingRecord(page)).toBe(false);
});
test("checks an unresolved save after returning to an already bound sheet", async ({
  page,
}) => {
  const email = "Pinned@example.test";
  await page.clock.install();
  await interrupt(page, email, 200);
  let interrupted = true;
  const creates: string[] = [];
  await page.route("**/api/character", (route) => {
    const action = route.request().headers()["x-mira-request"];
    if (action === "create-character") creates.push(action);
    return action === "reconcile-character" && interrupted
      ? route.abort()
      : route.continue();
  });
  await page.reload();
  const sheet = page.getByRole("heading", { name: "Nera" });
  const retry = page.getByRole("button", { name: "Speicherung erneut prüfen" });
  await expect(sheet).toBeVisible();
  await expect(retry).toBeEnabled();
  at(4);
  await page.clock.fastForward(4 * hour);
  await page.getByRole("button", { name: "Zur Anmeldung" }).click();
  await credentials(page, email);
  await expect(sheet).toBeVisible();
  await expect(retry).toBeEnabled();
  interrupted = false;
  await retry.click();
  await expect.poll(() => pendingRecord(page)).toBe(false);
  await expect(sheet).toBeVisible();
  expect(creates).toEqual([]);
});

test("keeps a direct link visible until the owner chooses to review a competing creation", async ({
  page,
  browser,
}, info) => {
  const email = "Direct@example.test";
  const other = await browser.newPage({ locale: "de-DE" });
  try {
    await draft(other, email, "9");
    await interrupt(page, email);
    await page.goto("about:blank");
    await save(other).click();
    await expect(other.getByRole("heading", { name: "Nera" })).toBeVisible();
    const ref = sql(
      `SELECT encode(sha256(convert_to('character:'||c.id::text,'UTF8')),'hex') FROM app.characters c JOIN app.accounts a ON a.id=c.owner_id WHERE a.email='${email}'`,
    );
    const before = snapshot();
    await page.goto("/#character=" + ref);
    const review = page.getByRole("button", { name: "Eingabe prüfen" });
    await expect(review).toBeVisible();
    await expect(page.getByRole("heading", { name: "Nera" })).toBeVisible();
    await expect(name(page)).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath("direct-review.png"),
      fullPage: true,
    });
    await review.click();
    await expect(dex(page)).toHaveValue("16");
    await expect(
      page.getByText("Geschicklichkeit 9", { exact: true }),
    ).toBeVisible();
    await expect(save(page)).toBeDisabled();
    expect(snapshot()).toBe(before);
  } finally {
    await other.close();
  }
});
