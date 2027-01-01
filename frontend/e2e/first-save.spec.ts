import { test, expect, type Page } from "@playwright/test";
import { at, sql } from "./session-fixture";
import { checkPartialSheet } from "./partial-sheet";

const save = (page: Page) =>
  page.getByRole("button", { name: "Figur speichern" });
const name = (page: Page) => page.getByLabel("Name der Figur");
const dex = (page: Page) => page.getByLabel("Geschicklichkeit");
const rules = (page: Page) =>
  page.getByRole("checkbox", { name: /Standard 2024/ });
const snapshot = () => sql(String(process.env.MIRA_TEST_SNAPSHOT));
const row = (email: string) =>
  sql(`SELECT c.name,c.schema_version,c.revision,c.data->>'kind',c.data->'baseAbilities'->>'dexterity',r.revision,p.namespace,p.version,s.compendium_entry_id
 FROM app.characters c JOIN app.accounts a ON a.id=c.owner_id JOIN app.rule_contexts r ON r.id=c.rule_context_id
 JOIN app.rule_context_packages p ON p.rule_context_id=r.id JOIN app.rule_context_rule_sets s ON s.rule_context_id=r.id WHERE a.email='${email}'`);
async function login(page: Page, email: string) {
  await page.goto("/sheet");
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
  await rules(page).press("Tab");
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
  const before = snapshot();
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
        const res = await route.fetch({ postData: { ...body, ...fields } });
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
      expect(snapshot()).toBe(before);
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
  const before = snapshot();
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
    expect(snapshot()).toBe(before);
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
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(
        "**/api/character",
        async (route) => {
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
      await page.reload();
      await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Figur erfassen" }),
      ).toHaveCount(0);
      await page
        .getByRole("button", { name: "Diesen Browser abmelden" })
        .click();
      await page.getByRole("button", { name: "Trotzdem abmelden" }).click();
      await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
      expect(
        await page.evaluate(() => JSON.stringify(localStorage)),
      ).not.toContain("Nera");
    },
  );
}
