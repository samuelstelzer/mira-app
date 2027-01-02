import { chromium, test, expect, type Page } from "@playwright/test";
import { at, hour, sql } from "./session-fixture";
import { checkCorrection } from "./check-correction";
const account = "Sam.a+Table@example.test";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const dex = (page: Page) =>
  page.getByRole("textbox", { name: "Geschicklichkeit" });
const correct = (page: Page) => button(page, "Korrektur speichern");
const owner = "(SELECT id FROM app.original_sheet)";
const sheet = () =>
  sql(
    "SELECT name,revision,data->'baseAbilities'->>'dexterity' FROM app.characters WHERE id=" +
      owner,
  );
const unrelated = () =>
  sql(
    "SELECT id,owner_id,rule_context_id,data-'baseAbilities' FROM app.characters WHERE id=" +
      owner +
      "; SELECT to_jsonb(i),xmin FROM app.items i ORDER BY id",
  );
async function login(
  page: Page,
  email = account,
  password = "Café at the table ",
) {
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.locator("input[name=password]").fill(password);
  await button(page, "Anmelden").click();
}
async function open(page: Page) {
  await page.goto("/sheet");
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Mira Thalwind" }),
  ).toBeVisible();
}
async function change(page: Page, value = "11") {
  await button(page, "Grundwerte korrigieren").click();
  await dex(page).fill(value);
  await expect(correct(page)).toBeEnabled();
}
test.beforeEach(() => {
  at(0);
  sql(
    "UPDATE app.characters c SET data=o.data,name=o.name,owner_id=o.owner_id FROM app.original_sheet o WHERE o.id=c.id",
  );
});
test("corrects one base on the same sheet and preserves independent contributions", async ({
  page,
  browser,
}, info) => {
  await open(page);
  const before = sheet(),
    rest = unrelated();
  await change(page);
  const preview = page.locator(".effect");
  await expect(preview).toContainText("Initiative +2");
  await expect(preview).toContainText("Rüstungsklasse 15");
  await expect(
    preview.locator(".line").filter({ hasText: "Geschicklichkeit" }),
  ).toContainText(/11.*\+2 Hintergrund.*\+1 Stufe 4.*14/);
  await expect(
    preview.locator(".line").filter({ hasText: "Weisheit" }),
  ).toContainText(/15$/);
  expect(sheet()).toBe(before);
  await checkCorrection(page, info, "scores");
  await page.route("**/api/character", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    const headers = route.request().headers();
    for (const reference of [
      String(process.env.MIRA_TEST_TARGET),
      "e".repeat(64),
    ]) {
      const missing = await route.fetch({
        headers: { ...headers, "x-mira-character": reference },
      });
      expect(missing.status()).toBe(404);
      expect(await missing.json()).toEqual({ code: "character_missing" });
    }
    const first = await route.fetch();
    expect(first.status()).toBe(204);
    expect((await route.fetch()).status()).toBe(204);
    await route.fulfill({ response: first });
  });
  await correct(page).tap();
  await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
  expect(sheet()).toBe(
    "Mira Thalwind|" + (Number(before.split("|")[1]) + 1) + "|11",
  );
  expect(unrelated()).toBe(rest);
  const peer = await browser.newPage({ locale: "de-DE" });
  try {
    await open(peer);
    await button(peer, "Grundwerte korrigieren").click();
    await expect(dex(peer)).toHaveValue("11");
  } finally {
    await peer.close();
  }
});
test("blocks a stale correction and follows a rename only on its original target", async ({
  page,
}) => {
  await open(page);
  await change(page);
  sql(
    "UPDATE app.characters SET name='Aster',revision=revision+1 WHERE id=" +
      owner,
  );
  const before = sheet();
  await correct(page).click();
  await expect(
    page.getByText(/gespeicherte Bogen hat sich geändert/),
  ).toBeVisible();
  await expect(dex(page)).toHaveValue("11");
  await expect(correct(page)).toBeDisabled();
  await expect(page.getByRole("heading", { name: "Aster" })).toBeVisible();
  await button(page, "Entwurf verwerfen").click();
  expect(sheet()).toBe(before);
});
test("withdraws a rejected preview, keeps the draft offline and waits for a new read", async ({
  page,
  context,
}) => {
  await open(page);
  await change(page);
  const before = sheet();
  await page.route(
    "**/api/character",
    async (route) => {
      const input = route.request().postDataJSON();
      const response = await route.fetch({
        postData: {
          ...input,
          change: { kind: "scores", baseAbilities: { dexterity: 11 } },
        },
      });
      expect(response.status()).toBe(422);
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await correct(page).click();
  await expect(page.getByText(/Korrektur abgelehnt/)).toBeVisible();
  await expect(page.locator(".effect")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/Korrektur abgelehnt/)).toBeVisible();
  await expect(correct(page)).toBeDisabled();
  await expect(page.locator(".effect")).toHaveCount(0);
  await expect(dex(page)).toHaveValue("11");
  await context.setOffline(true);
  await expect(page.locator(".request-state")).toContainText(
    "Korrektur · nicht gesendet",
  );
  await expect(page.locator(".request-state")).not.toContainText(
    "Keine Änderungen ausstehend",
  );
  await dex(page).fill("12");
  await expect(correct(page)).toBeDisabled();
  await expect(
    page.getByRole("heading", { name: "Mira Thalwind" }),
  ).toBeVisible();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/character",
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  const read = page.waitForRequest("**/api/character");
  await context.setOffline(false);
  await read;
  await expect(correct(page)).toBeDisabled();
  release();
  await expect(correct(page)).toBeEnabled();
  expect(sheet()).toBe(before);
});
test("restores only after authenticated return and successful refresh", async ({
  page,
}) => {
  await page.clock.install();
  await open(page);
  await change(page);
  await page.reload();
  await expect(dex(page)).toHaveValue("11");
  at(4);
  await page.clock.fastForward(4 * hour);
  await expect(dex(page)).toHaveCount(0);
  await button(page, "Zur Anmeldung").click();
  await login(page, account, "wrong");
  await expect(page.getByRole("alert")).toContainText("falsch");
  await expect(dex(page)).toHaveCount(0);
  await page.route("**/api/character", (route) => route.abort(), { times: 1 });
  await login(page);
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(dex(page)).toHaveCount(0);
  await button(page, "Erneut versuchen").click();
  await expect(dex(page)).toHaveValue("11");
});
test("drops the protected input when ownership is revoked", async ({
  page,
}) => {
  await open(page);
  await change(page);
  const stored = () =>
    page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.includes(":correction:")),
    );
  await expect.poll(stored).toBe(true);
  sql(
    "UPDATE app.characters SET owner_id=(SELECT id FROM app.accounts WHERE email='Many@example.test') WHERE id=" +
      owner,
  );
  await correct(page).click();
  await expect(
    page.getByRole("heading", { name: "Figur nicht verfügbar" }),
  ).toBeVisible();
  await expect(dex(page)).toHaveCount(0);
  await expect.poll(stored).toBe(false);
});

test("ignores a delayed confirmation after switching accounts", async ({
  page,
}) => {
  await page.clock.install();
  await open(page);
  await change(page);
  let release!: () => void, ready!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const received = new Promise<void>((r) => (ready = r));
  await page.route(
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
  await correct(page).click();
  await received;
  at(4);
  await page.clock.fastForward(4 * hour);
  await button(page, "Zur Anmeldung").click();
  await login(page, "Jo@example.test");
  await expect(page.getByText("Sora", { exact: true })).toBeVisible();
  release();
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).some((k) => k.includes(":correction:")),
      ),
    )
    .toBe(false);
  await expect(dex(page)).toHaveCount(0);
  await expect(page.getByText("Änderung gespeichert.")).toHaveCount(0);
  await expect(page.getByText("Sora", { exact: true })).toBeVisible();
});

test("reconciles one concurrent operation after losing the response", async ({
  page,
}) => {
  await open(page);
  await change(page);
  const before = Number(sheet().split("|")[1]);
  const attempts: string[] = [];
  await page.route("**/api/character", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    attempts.push(route.request().postDataJSON().operation);
    if (attempts.length === 1) {
      const results = await Promise.all([route.fetch(), route.fetch()]);
      expect(results.map((r) => r.status())).toContain(204);
      return route.abort();
    }
    await route.continue();
  });
  await correct(page).click();
  await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
  await button(page, "Stand prüfen").click();
  await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
  expect(attempts).toEqual([attempts[0], attempts[0]]);
  expect(sheet()).toBe("Mira Thalwind|" + (before + 1) + "|11");
});

test("explains edition restrictions and saves only the chosen legacy supplements", async ({
  page,
  browser,
}, info) => {
  await open(page);
  const rest = () =>
    sql(
      "SELECT id,name,owner_id,rule_context_id,data-'origin' FROM app.characters WHERE id=" +
        owner +
        "; SELECT to_jsonb(i),xmin FROM app.items i ORDER BY id",
    );
  const before = rest();
  const edit = button(page, "Herkunft bearbeiten");
  await edit.click();
  const field = (name: string) =>
    page.getByRole("combobox", { name, exact: true });
  const preview = page.locator(".effect");
  await expect(page.getByText(/Dunkelsicht.*Speziesbonus/)).toBeVisible();
  await expect(
    preview.locator(".line").filter({ hasText: "Geschicklichkeit" }),
  ).toContainText(/13.*\+2 Hintergrund.*\+1 Stufe 4.*16/);
  await expect(
    preview.locator(".line").filter({ hasText: "Weisheit" }),
  ).toContainText(/13.*\+1 Hintergrund.*\+1 Stufe 4.*15/);
  await field("Erschaffungsregeln").selectOption("2014");
  await expect(
    page.getByText(/Erschaffung 2014 erlaubt keinen Hintergrund/),
  ).toBeVisible();
  await expect(correct(page)).toBeDisabled();
  await field("Hintergrund").selectOption("origin:background:scout:2014");
  await field("Charisma").selectOption("2");
  await field("Geschicklichkeit").selectOption("1");
  await field("Weisheit").selectOption("1");
  await expect(preview).toContainText("+2 Spezies");
  await field("Erschaffungsregeln").selectOption("2024");
  await expect(page.getByText(/Erhöhung ist noch offen/)).toBeVisible();
  await expect(field("Herkunftstalent")).toHaveValue("");
  await field("Geschicklichkeit").selectOption("2");
  await expect(correct(page)).toBeDisabled();
  await field("Weisheit").selectOption("1");
  await checkCorrection(page, info, "origin");
  await field("Herkunftstalent").selectOption("origin:feat:watchful:2024");
  const saved = sheet();
  await page.route(
    "**/api/character",
    async (route) => {
      const input = route.request().postDataJSON();
      for (const choice of [
        {
          ...input.change.choice,
          backgroundId: "origin:background:scout:2024",
        },
        {
          ...input.change.choice,
          backgroundId: "core:background:guide:2024",
          creationRules: "2014",
          featId: undefined,
        },
      ]) {
        const answer = await route.fetch({
          postData: {
            ...input,
            operation: crypto.randomUUID(),
            change: { kind: "origin", choice },
          },
        });
        expect(answer.status()).toBe(422);
        expect(sheet()).toBe(saved);
      }
      await route.continue();
    },
    { times: 1 },
  );
  await correct(page).click();
  await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
  await expect(page.locator(".summary")).toContainText("Wachsam");
  expect(rest()).toBe(before);
  const peer = await browser.newPage({ locale: "de-DE" });
  try {
    await open(peer);
    await button(peer, "Herkunft bearbeiten").click();
    await expect(
      peer.getByRole("combobox", { name: "Herkunftstalent" }),
    ).toHaveValue("origin:feat:watchful:2024");
    await expect(
      peer.locator(".effect .line").filter({ hasText: "Geschicklichkeit" }),
    ).toContainText(/13.*\+2 Hintergrund.*\+1 Stufe 4.*16/);
  } finally {
    await peer.close();
  }
});

test("adds an origin to a partial sheet without inferring an unknown base", async ({
  page,
}) => {
  await page.goto("/sheet");
  await login(page, "Empty@example.test");
  await button(page, "Figur erfassen").click();
  await page.getByRole("checkbox", { name: /Standard 2024/ }).check();
  await page.getByLabel("Name der Figur").fill("Lyn");
  await dex(page).fill("12");
  await button(page, "Figur speichern").click();
  await button(page, "Herkunft bearbeiten").click();
  const field = (name: string) =>
    page.getByRole("combobox", { name, exact: true });
  await field("Erschaffungsregeln").selectOption("2024");
  await field("Spezies").selectOption("core:species:half-elf:2014");
  await field("Hintergrund").selectOption("core:background:guide:2024");
  await field("Geschicklichkeit").selectOption("2");
  await field("Weisheit").selectOption("1");
  await expect(page.getByText(/Obergrenze ungeprüft/)).toBeVisible();
  await correct(page).click();
  await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
  await page.reload();
  await expect(page.locator(".initiative")).toContainText("+2");
  await expect(page.locator(".scores")).toContainText("12 → 14");
  await button(page, "Grundwerte korrigieren").click();
  await expect(dex(page)).toHaveValue("12");
  await dex(page).fill("19");
  await expect(correct(page)).toBeDisabled();
  await expect(
    page.getByText(/Geschicklichkeit.*20.*Ausrüstung/),
  ).toBeVisible();
  await expect(page.locator(".effect")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Weisheit" })).toHaveValue("");
});

async function train(page: Page) {
  await button(page, "Ausbildung und Sprachen").click();
}
const trainingBook = () =>
  JSON.parse(
    sql("SELECT data->'training' FROM app.characters WHERE id=" + owner),
  );
async function confirmTraining(page: Page) {
  await correct(page).click();
  await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
  await train(page);
}
test("changes one rank without changing its save or unrelated grants", async ({
  page,
  browser,
}, info) => {
  await open(page);
  await train(page);
  const initial = trainingBook();
  await button(page, "Fertigkeit · Heimlichkeit · Geübt · +6").click();
  await page.getByLabel("Ausbildungsgrad").selectOption("expertise");
  const preview = page.locator(".training-preview");
  await expect(preview).toContainText("Heimlichkeit · Expertise · +9");
  await expect(preview).toContainText("Geschicklichkeit · Geübt · +6");
  await checkCorrection(page, info, "training");
  await page.reload();
  await expect(preview).toContainText("Heimlichkeit · Expertise · +9");
  await page.route(
    "**/api/character",
    async (route) => {
      const input = route.request().postDataJSON();
      const response = await route.fetch({
        postData: {
          ...input,
          change: {
            ...input.change,
            edit: { ...input.change.edit, id: crypto.randomUUID() },
          },
        },
      });
      expect(response.status()).toBe(422);
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await correct(page).click();
  await expect(page.getByText(/Korrektur abgelehnt/)).toBeVisible();
  expect(trainingBook()).toEqual(initial);
  await page.getByLabel("Ausbildungsgrad").selectOption("half");
  await expect(preview).toContainText("Halbe Übung · +4");
  await page.getByLabel("Ausbildungsgrad").selectOption("expertise");
  await confirmTraining(page);
  await button(page, "Rettungswurf · Geschicklichkeit · Geübt · +6").click();
  await button(page, "Eintrag entfernen").click();
  await expect(preview).toContainText("Heimlichkeit · Expertise · +9");
  await confirmTraining(page);
  expect(trainingBook().entries).toEqual([
    { ...initial.entries[0], rank: "expertise" },
  ]);
  expect(trainingBook().grants).toEqual(initial.grants);
  const peer = await browser.newPage({ locale: "de-DE" });
  try {
    await open(peer);
    await train(peer);
    await expect(
      button(peer, "Fertigkeit · Heimlichkeit · Expertise · +9"),
    ).toBeVisible();
  } finally {
    await peer.close();
  }
});
test("records an unknown source then corrects it, retaining the independent language", async ({
  page,
}) => {
  await open(page);
  await train(page);
  const before = trainingBook();
  const record = button(page, "Bestehendes nachtragen");
  await record.click();
  await page.getByLabel("Bezeichnung").fill("Kartografie");
  await confirmTraining(page);
  const tool = button(page, "Werkzeug · Kartografie · Geübt");
  await tool.click();
  await page.getByLabel("Quelle (optional)").fill("Feldschule");
  await confirmTraining(page);
  await button(page, "Neu erworben").click();
  await page
    .getByRole("combobox", { name: "Art", exact: true })
    .selectOption("language");
  await page.getByLabel("Bezeichnung").fill("Elfisch");
  await page.route(
    "**/api/character",
    async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(204);
      expect((await route.fetch()).status()).toBe(204);
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await button(page, "Erwerb speichern").click();
  await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
  await page.reload();
  await train(page);
  await expect(tool).toHaveCount(1);
  await expect(page.getByText("Feldschule", { exact: true })).toBeVisible();
  const language = button(page, "Sprache · Elfisch");
  await expect(language).toHaveCount(1);
  const saved = trainingBook();
  expect(saved.entries.slice(2)).toMatchObject([
    { target: "Kartografie", source: "Feldschule", acquired: false },
    { target: "Elfisch", acquired: true },
  ]);
  await language.click();
  await button(page, "Eintrag entfernen").click();
  await button(page, "Entwurf verwerfen").click();
  expect(trainingBook()).toEqual(saved);
  await train(page);
  await language.click();
  await button(page, "Eintrag entfernen").click();
  await confirmTraining(page);
  await expect(language).toHaveCount(0);
  await expect(page.locator(".grant")).toContainText("Elfisch · Archiv");
  expect(trainingBook().grants).toEqual(before.grants);
  expect(trainingBook().entries).toEqual(saved.entries.slice(0, 3));
});

test("rechecks the original operation when the new origin would exceed the limit", async ({
  page,
}) => {
  await page.goto("/sheet");
  await login(page, "Second@example.test");
  await button(page, "Figur erfassen").click();
  await page.getByRole("checkbox", { name: /Standard 2024/ }).check();
  await page.getByLabel("Name der Figur").fill("Ari");
  await dex(page).fill("12");
  await button(page, "Figur speichern").click();
  await button(page, "Herkunft bearbeiten").click();
  const option = (name: string) =>
    page.getByRole("combobox", { name, exact: true });
  await option("Erschaffungsregeln").selectOption("2024");
  await option("Spezies").selectOption("core:species:half-elf:2014");
  await option("Hintergrund").selectOption("core:background:guide:2024");
  await option("Geschicklichkeit").selectOption("2");
  await option("Weisheit").selectOption("1");
  const bodies: string[] = [];
  await page.route("**/api/character", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    bodies.push(String(route.request().postData()));
    if (bodies.length === 1) {
      sql(
        "UPDATE app.characters SET data=jsonb_set(data,'{baseAbilities,dexterity}','19') WHERE name='Ari'",
      );
      return route.abort();
    }
    return route.continue();
  });
  await correct(page).click();
  await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
  await button(page, "Verbunden").click();
  await expect(page.locator(".details")).toContainText(
    "Korrektur · unbestätigt",
  );
  await page.reload();
  await expect(button(page, "Entwurf verwerfen")).toBeEnabled();
  expect(bodies).toEqual([bodies[0], bodies[0]]);
  await button(page, "Entwurf verwerfen").click();
  expect(
    sql(
      "SELECT data->'baseAbilities'->>'dexterity' FROM app.characters WHERE name='Ari'",
    ),
  ).toBe("19");
});
test("reads again after confirmation even with an older refresh in flight", async ({
  page,
}) => {
  await open(page);
  await change(page);
  let allowWrite!: () => void, release!: () => void, notify!: () => void;
  const gate = new Promise<void>((r) => (allowWrite = r));
  const wait = new Promise<void>((r) => (release = r));
  const held = new Promise<void>((r) => (notify = r));
  let reads = 0;
  await page.route("**/api/character", async (route) => {
    if (route.request().method() === "PATCH") {
      await gate;
      return route.continue();
    }
    if (++reads !== 1) return route.continue();
    const response = await route.fetch();
    notify();
    await wait;
    await route.fulfill({ response });
  });
  const sent = page.waitForRequest((r) => r.method() === "PATCH");
  await correct(page).click();
  await sent;
  await button(page, "Verbunden").click();
  await button(page, "Jetzt aktualisieren").click();
  await held;
  allowWrite();
  await expect.poll(() => sheet().endsWith("|11")).toBe(true);
  release();
  await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
  await expect.poll(() => reads).toBeGreaterThanOrEqual(2);
  await button(page, "Grundwerte korrigieren").click();
  await expect(dex(page)).toHaveValue("11");
});

test("keeps the previous sheet when a refreshed saving throw claims expertise", async ({
  page,
}) => {
  await open(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.name));
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("Invalid rank"))
      errors.push("Invalid rank");
  });
  await page.route(
    "**/api/character",
    async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      json.character.name = "Invalid";
      json.character.training.entries[1].rank = "expertise";
      await route.fulfill({ response, json });
    },
    { times: 1 },
  );
  await button(page, "Verbunden").click();
  await button(page, "Jetzt aktualisieren").click();
  await expect(
    page.getByText(/fehlerhafte oder unvollständige Daten/),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Mira Thalwind" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

for (const scenario of [
  "draft",
  "tab-live",
  "tab-before",
  "tab-after",
  "restart-before",
  "restart-after",
  "inventory-before",
  "switch",
  "revoked",
]) {
  test(
    "only recovers submitted corrections on the original account: " + scenario,
    scenario === "inventory-before" ? { tag: "@holdings" } : {},
    async ({ baseURL }, info) => {
      const launch = () =>
        chromium.launchPersistentContext(info.outputPath("profile"), {
          baseURL,
          locale: "de-DE",
          reducedMotion: "reduce",
        });
      let profile = await launch();
      const requests: string[] = [];
      const observe = (page: Page) =>
        page.on("request", (req) => {
          if (req.method() === "PATCH") requests.push(String(req.postData()));
        });
      const stored = (page: Page) =>
        page.evaluate(() =>
          Object.keys(localStorage).some((k) => k.includes(":correction:")),
        );
      try {
        const first = await profile.newPage();
        observe(first);
        await open(first);
        const mixed = scenario === "inventory-before";
        const originalStock = mixed ? stock() : undefined;
        if (mixed) {
          await first.getByRole("radio", { name: /000104/ }).check();
          await button(first, "Ablegen").click();
          await expect(button(first, "Änderung bestätigen")).toBeEnabled();
          await expect
            .poll(() =>
              first.evaluate(() =>
                Object.keys(localStorage).some(
                  (k) =>
                    k.endsWith(":armor") &&
                    localStorage.getItem(k)?.startsWith("sealed:"),
                ),
              ),
            )
            .toBe(true);
        }
        await change(first);
        const before = sheet();
        if (scenario !== "draft") {
          await first.route("**/api/character", async (route) => {
            if (route.request().method() !== "PATCH") return route.continue();
            if (scenario.endsWith("after"))
              expect((await route.fetch()).status()).toBe(204);
            return route.abort();
          });
          await correct(first).click();
          await expect(
            first.getByText(/Speicherung unbestätigt/),
          ).toBeVisible();
          expect(sheet() === before).toBe(!scenario.endsWith("after"));
        }
        expect(await stored(first)).toBe(true);
        const restart = !scenario.startsWith("tab") && scenario !== "draft";
        if (restart) {
          await profile.close();
          at(96);
          if (scenario === "revoked")
            sql(
              "UPDATE app.accounts SET suspended=true WHERE email='Sam.a+Table@example.test';UPDATE app.accounts SET suspended=false WHERE email='Sam.a+Table@example.test'",
            );
          profile = await launch();
          await profile.clearCookies();
        } else if (scenario !== "tab-live") await first.close();
        const page = await profile.newPage();
        observe(page);
        await page.goto("/sheet");
        if (scenario === "tab-live") {
          await expect(button(page, "Grundwerte korrigieren")).toBeEnabled();
          await expect(dex(page)).toHaveCount(0);
          expect(await stored(page)).toBe(true);
          expect(sheet()).toBe(before);
          expect(
            await page.evaluate(() =>
              sessionStorage.getItem("mira:damage-tab"),
            ),
          ).toBeNull();
          expect(requests).toHaveLength(1);
          await first.close();
          await button(page, "Verbunden").click();
          await button(page, "Jetzt aktualisieren").click();
        }
        if (restart) {
          await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
          expect(requests).toHaveLength(1);
          await expect(dex(page)).toHaveCount(0);
          expect(await stored(page)).toBe(scenario !== "revoked");
          await login(
            page,
            scenario === "switch" ? "Jo@example.test" : account,
          );
        }
        await expect(
          page.getByRole("heading", {
            name: scenario === "switch" ? "Sora" : "Mira Thalwind",
          }),
        ).toBeVisible();
        if (
          scenario === "switch" ||
          scenario === "revoked" ||
          scenario === "draft"
        ) {
          await expect(button(page, "Grundwerte korrigieren")).toBeEnabled();
          await expect(dex(page)).toHaveCount(0);
          expect(await stored(page)).toBe(scenario === "draft");
          expect(requests).toHaveLength(scenario === "draft" ? 0 : 1);
          expect(sheet()).toBe(before);
        } else {
          await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
          expect(requests).toEqual([requests[0], requests[0]]);
          if (mixed) {
            await expect(page.locator("section.inventory form")).toContainText(
              "Ablegen",
            );
            expect(stock()).toBe(originalStock);
          }
          expect(await stored(page)).toBe(false);
          expect(sheet()).toBe(
            "Mira Thalwind|" + (Number(before.split("|")[1]) + 1) + "|11",
          );
        }
      } finally {
        await profile.close();
      }
    },
  );
}

for (const delivered of [false, true]) {
  test(
    "checks two abandoned corrections exactly once after " +
      (delivered ? "success" : "discarding a conflict"),
    async ({ page, context }) => {
      const submitted: string[] = [];
      const checked: string[] = [];
      const outcomes: number[] = [];
      const outstanding = (view: Page) =>
        view.evaluate(
          () =>
            Object.keys(localStorage).filter((key) =>
              key.includes(":correction:"),
            ).length,
        );
      async function interrupt(tab: Page, value: string) {
        await change(tab, value);
        await tab.route("**/api/character", async (route) => {
          const req = route.request();
          if (req.method() !== "PATCH") return route.continue();
          submitted.push(String(req.postData()));
          if (delivered) expect((await route.fetch()).status()).toBe(204);
          return route.abort();
        });
        await correct(tab).click();
        await expect(tab.getByText(/Speicherung unbestätigt/)).toBeVisible();
      }
      await open(page);
      await interrupt(page, "11");
      const peer = await context.newPage();
      await peer.goto("/sheet");
      await interrupt(peer, "12");
      expect(await outstanding(peer)).toBe(2);
      await page.close();
      await peer.close();
      expect(submitted).toHaveLength(2);
      expect(new Set(submitted).size).toBe(2);
      if (!delivered)
        sql("UPDATE app.characters SET revision=revision+1 WHERE id=" + owner);
      const before = sheet();
      const view = await context.newPage();
      view.on("request", (req) => {
        if (req.method() === "PATCH") checked.push(String(req.postData()));
      });
      view.on("response", (response) => {
        if (response.request().method() === "PATCH")
          outcomes.push(response.status());
      });
      await view.goto("/sheet");
      if (delivered) {
        await expect.poll(() => outstanding(view)).toBe(0);
        await expect(view.getByText("Änderung gespeichert.")).toBeVisible();
      } else {
        const conflict = view.getByText(/gespeicherte Bogen hat sich geändert/);
        await expect(conflict).toBeVisible();
        const first = await dex(view).inputValue();
        expect(["11", "12"]).toContain(first);
        expect(checked).toHaveLength(1);
        expect(await outstanding(view)).toBe(2);
        await button(view, "Entwurf verwerfen").click();
        await expect(dex(view)).toHaveValue(first === "11" ? "12" : "11");
        await expect(conflict).toBeVisible();
        await expect(correct(view)).toBeDisabled();
        expect(await outstanding(view)).toBe(1);
        await button(view, "Entwurf verwerfen").click();
        await expect(button(view, "Grundwerte korrigieren")).toBeEnabled();
        expect(await outstanding(view)).toBe(0);
      }
      expect(checked.sort()).toEqual(submitted.sort());
      expect(outcomes).toEqual(delivered ? [204, 204] : [409, 409]);
      expect(sheet()).toBe(before);
    },
  );
}

for (const resolution of ["draft", "discard", "apply"])
  test(
    resolution === "discard"
      ? "discards a proven unapplied operation"
      : resolution === "apply"
        ? "reviews an interrupted operation again after a second concurrent correction"
        : "keeps or discards a competing draft without writing",
    async ({ page, browser }, info) => {
      const peer = await browser.newPage({ locale: "de-DE" });
      try {
        await open(page);
        await open(peer);
        await change(page);
        const sent = resolution !== "draft";
        const requests: string[] = [];
        await page.route("**/api/character", async (route) => {
          if (route.request().method() === "PATCH") {
            requests.push(String(route.request().postData()));
            if (sent && requests.length === 1) return route.abort();
            if (resolution === "apply" && requests.length === 4) {
              expect((await route.fetch()).status()).toBe(204);
              return route.abort();
            }
          }
          return route.continue();
        });
        if (sent) {
          await correct(page).click();
          await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
          await page.goto("about:blank");
        }
        await change(peer, "15");
        await correct(peer).click();
        await train(peer);
        await button(peer, "Bestehendes nachtragen").click();
        await peer
          .getByRole("combobox", { name: "Art", exact: true })
          .selectOption("language");
        await peer.getByLabel("Bezeichnung").fill("Gnomisch");
        await correct(peer).click();
        await expect(peer.getByText("Änderung gespeichert.")).toBeVisible();
        const before = sheet();
        const language = trainingBook();
        if (sent) await page.goto("/sheet");
        else await page.reload();
        await expect(
          page.getByText(/Ursprünglich 13 · Gespeichert 15 · Eingabe 11/),
        ).toBeVisible();
        await expect(
          page.getByText(/Gespeicherte Sprachen.*Gnomisch/),
        ).toBeVisible();
        if (!sent) {
          await checkCorrection(page, info, "conflict", [
            "Entwurf behalten",
            "Keep draft",
          ]);
          await button(page, "Entwurf behalten").tap();
          await expect(correct(page)).toBeEnabled();
          await expect(dex(page)).toHaveValue("11");
          await change(peer, "14");
          await correct(peer).click();
          await expect(peer.getByText("Änderung gespeichert.")).toBeVisible();
          await page.reload();
          await button(page, "Aktuellen Stand übernehmen").click();
          expect(requests).toEqual([]);
          expect(sheet()).toMatch(/\|14$/);
          return;
        }
        await expect(button(page, "Neue Vorschau prüfen")).toBeEnabled();
        expect(requests).toEqual([requests[0], requests[0]]);
        if (resolution === "discard") {
          await button(page, "Entwurf verwerfen").click();
          await expect(button(page, "Grundwerte korrigieren")).toBeEnabled();
          expect(sheet()).toBe(before);
          expect(trainingBook()).toEqual(language);
          return;
        }
        await button(page, "Neue Vorschau prüfen").click();
        await expect(page.locator(".effect")).toContainText("Initiative +2");
        expect(sheet()).toBe(before);
        await change(peer, "14");
        await correct(peer).click();
        await expect(peer.getByText("Änderung gespeichert.")).toBeVisible();
        await button(page, "Erneut anwenden").click();
        await expect(
          page.getByText(/Ursprünglich 15 · Gespeichert 14 · Eingabe 11/),
        ).toBeVisible();
        expect(sheet()).toMatch(/\|14$/);
        await button(page, "Neue Vorschau prüfen").click();
        await button(page, "Erneut anwenden").click();
        await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
        const applied = sheet();
        await page.reload();
        await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
        expect(sheet()).toBe(applied);
        expect(requests).toHaveLength(5);
        expect(requests[4]).toEqual(requests[3]);
        expect(sheet()).toMatch(/\|11$/);
        expect(trainingBook()).toEqual(language);
        await peer.reload();
        await button(peer, "Grundwerte korrigieren").click();
        await expect(dex(peer)).toHaveValue("11");
      } finally {
        await peer.close();
      }
    },
  );

async function addLanguage(peer: Page) {
  await train(peer);
  await button(peer, "Bestehendes nachtragen").click();
  await peer
    .getByRole("combobox", { name: "Art", exact: true })
    .selectOption("language");
  await peer.getByLabel("Bezeichnung").fill("Gnomisch");
  await correct(peer).click();
  await expect(peer.getByText("Änderung gespeichert.")).toBeVisible();
}
test(
  "keeps a level edit for review after a concurrent language change",
  { tag: "@levels" },
  async ({ page, browser }) => {
    const peer = await browser.newPage({ locale: "de-DE" });
    try {
      await open(page);
      await open(peer);
      const requests: string[] = [];
      page.on("request", (r) => {
        if (r.method() === "PATCH") requests.push(String(r.postData()));
      });
      await button(page, "Stufen korrigieren").click();
      const roll = page.getByLabel("Wurf", { exact: true }).last();
      const previous = await roll.inputValue();
      const changeTo = previous === "5" ? "6" : "5";
      await roll.fill(changeTo);
      await addLanguage(peer);
      const saved = sheet();
      const languages = trainingBook();
      await page.reload();
      await expect(page.locator(".level-comparison")).toContainText(
        "Wurf " + changeTo,
      );
      await expect(
        page.getByText(/Gespeicherte Sprachen.*Gnomisch/),
      ).toBeVisible();
      await expect(correct(page)).toBeDisabled();
      await button(page, "Entwurf behalten").click();
      await expect(roll).toHaveValue(changeTo);
      await expect(correct(page)).toBeEnabled();
      expect(sheet()).toBe(saved);
      expect(requests).toEqual([]);
      await correct(page).click();
      await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
      expect(requests).toHaveLength(1);
      expect(trainingBook()).toEqual(languages);
      await peer.reload();
      await button(peer, "Stufen korrigieren").click();
      await expect(peer.getByLabel("Wurf", { exact: true }).last()).toHaveValue(
        changeTo,
      );
    } finally {
      await peer.close();
    }
  },
);
test(
  "records twelve existing levels with open rolls and corrects one class without replacing levels",
  { tag: "@levels" },
  async ({ page, browser }, info) => {
    await page.goto("/sheet");
    await login(page, "Levels@example.test");
    await button(page, "Figur erfassen").click();
    await page.getByRole("checkbox", { name: /Standard 2024/ }).check();
    await page.getByLabel("Name der Figur").fill("Nel");
    await dex(page).fill("16");
    for (let i = 0; i < 12; i++)
      await page
        .getByRole("button", {
          name: i < 8 ? /Paladin eintragen/ : /Hexenmeister eintragen/,
        })
        .click();
    const summary = page.locator(".level-summary");
    await expect(summary).toContainText("Stufe 12 · Übungsbonus +4");
    await expect(summary).toContainText("Paladin 8 · 8W10");
    await expect(summary).toContainText("Hexenmeister 4 · 4W8");
    await expect(summary).toContainText("Offene Zuwächse · 11");
    await page.route("**/api/character", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      const body = route.request().postDataJSON();
      const counts = () =>
        sql(
          "SELECT (SELECT count(*) FROM app.characters),(SELECT count(*) FROM app.rule_contexts),(SELECT count(*) FROM app.rule_context_packages)",
        );
      const initial = counts();
      for (const fields of [{ classId: "missing" }, { hitPointRoll: 47 }]) {
        const bad = structuredClone(body);
        bad.operation = crypto.randomUUID();
        Object.assign(bad.levels[1], fields);
        expect((await route.fetch({ postData: bad })).status()).toBe(422);
        expect(counts()).toBe(initial);
      }
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      const saved = counts();
      expect((await route.fetch()).status()).toBe(200);
      body.levels[1].classId = "paths:class:warlock:2024";
      expect((await route.fetch({ postData: body })).status()).toBe(409);
      expect(counts()).toBe(saved);
      return route.fulfill({ response });
    });
    await button(page, "Figur speichern").click();
    await expect(page.getByRole("heading", { name: "Nel" })).toBeVisible();
    await expect(page.locator(".initiative")).toContainText("+3");
    const levels = () =>
      JSON.parse(
        sql("SELECT data->'levels' FROM app.characters WHERE name='Nel'"),
      ) as { id: string; classId: string }[];
    const before = levels();
    expect(before[0]).not.toHaveProperty("hitPointRoll");
    for (const row of before.slice(1))
      expect(row).toMatchObject({
        hitPointRoll: "unknown",
        hitPointRollAdjustment: "unknown",
      });
    await button(page, "Stufen korrigieren").click();
    await page
      .getByRole("combobox", { name: "Klasse auf Stufe 2", exact: true })
      .selectOption("paths:class:warlock:2024");
    await expect(summary).toContainText("Anrufung (5)");
    await checkCorrection(page, info, "levels");
    await correct(page).tap();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    expect(levels()).toEqual(
      before.map((r, i) =>
        i === 1 ? { ...r, classId: "paths:class:warlock:2024" } : r,
      ),
    );
    const peer = await browser.newPage({ locale: "de-DE" });
    try {
      await peer.goto("/sheet");
      await login(peer, "Levels@example.test");
      await expect(peer.locator(".level-summary")).toContainText(
        "Hexenmeister 5 · 5W8",
      );
      await peer.reload();
      await expect(peer.locator(".level-summary")).toContainText(
        "Paladin 7 · 7W10",
      );
      await expect(peer.locator(".level-summary")).toContainText(
        "Anrufung (5)",
      );
      expect(
        (await peer.locator(".level-summary").innerText()).match(/Anrufung/g),
      ).toHaveLength(1);
    } finally {
      await peer.close();
    }
  },
);

function fourLevels() {
  sql("UPDATE app.characters SET data=data #- '{levels,4}' WHERE id=" + owner);
}
const storedLevels = () =>
  JSON.parse(
    sql("SELECT data->'levels' FROM app.characters WHERE id=" + owner),
  ) as { id: string; classId: string; hitPointRoll?: number }[];
async function beginGain(page: Page, classId: string) {
  fourLevels();
  await open(page);
  await expect(page.locator(".level-summary")).toContainText(
    "Max. Trefferpunkte · 36",
  );
  await button(page, "Stufe hinzufügen").click();
  await page
    .getByRole("combobox", { name: "Klasse", exact: true })
    .selectOption(classId);
  return page.getByLabel("Trefferwurf");
}
test(
  "adds one rogue level and corrects its roll under the same level identity",
  { tag: "@levels" },
  async ({ page, browser }, info) => {
    const roll = await beginGain(page, "paths:class:rogue:2024");
    const before = storedLevels();
    await roll.fill("4");
    const preview = page.locator(".level-summary");
    await expect(preview).toContainText("Stufe 5 · Übungsbonus +3");
    await expect(preview).toContainText("Waldläufer 4 · 4W10");
    await expect(preview).toContainText("Schurke 1 · 1W8");
    await expect(preview).toContainText("Max. Trefferpunkte · 42");
    await checkCorrection(page, info, "gain", [
      "Aufstieg bestätigen",
      "Confirm level",
    ]);
    const bodies: string[] = [];
    await page.route("**/api/character", async (route) => {
      if (route.request().method() !== "PATCH") return route.continue();
      bodies.push(String(route.request().postData()));
      if (bodies.length === 1) {
        const response = await route.fetch();
        expect(response.status()).toBe(204);
        return route.abort();
      }
      return route.continue();
    });
    await button(page, "Aufstieg bestätigen").tap();
    await expect(page.getByText(/Speicherung unbestätigt/)).toBeVisible();
    await expect(roll).toBeDisabled();
    await expect(button(page, "Stufen korrigieren")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    expect(bodies).toEqual([bodies[0], bodies[0]]);
    const saved = storedLevels();
    expect(saved.slice(0, 4)).toEqual(before);
    expect(saved).toHaveLength(5);
    expect(saved[4]).toMatchObject({
      hitPointRoll: 4,
      hitPointRollAdjustment: 0,
    });
    await button(page, "Stufen korrigieren").click();
    await page.getByLabel("Wurf", { exact: true }).last().fill("5");
    await expect(preview).toContainText("Max. Trefferpunkte · 43");
    await correct(page).click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    expect(storedLevels()).toEqual([
      ...before,
      { ...saved[4], hitPointRoll: 5 },
    ]);
    const peer = await browser.newPage({ locale: "de-DE" });
    try {
      await open(peer);
      await expect(peer.locator(".level-summary")).toContainText(
        "Max. Trefferpunkte · 43",
      );
    } finally {
      await peer.close();
    }
  },
);
test(
  "rejects an impossible gain and accepts one corrected roll once",
  { tag: "@levels" },
  async ({ page }) => {
    const roll = await beginGain(page, "core:class:ranger:2024");
    const before = storedLevels();
    const save = button(page, "Aufstieg bestätigen");
    await roll.fill("47");
    await expect(save).toBeDisabled();
    await expect(page.getByRole("alert")).toContainText("1 bis 10");
    await roll.fill("7");
    let first = true;
    await page.route("**/api/character", async (route) => {
      if (route.request().method() !== "PATCH") return route.continue();
      if (first) {
        first = false;
        const input = route.request().postDataJSON();
        input.change.level.hitPointRoll = 47;
        expect(
          (
            await route.fetch({
              postData: {
                ...input,
                change: { ...input.change, exception: true },
              },
            })
          ).status(),
        ).toBe(400);
        const response = await route.fetch({ postData: input });
        expect(response.status()).toBe(422);
        return route.fulfill({ response });
      }
      const response = await route.fetch();
      expect(response.status()).toBe(204);
      expect((await route.fetch()).status()).toBe(204);
      return route.fulfill({ response });
    });
    await save.click();
    await expect(page.getByRole("alert")).toContainText("Aufstieg abgelehnt");
    await expect(page.locator(".level-summary")).toHaveCount(0);
    expect(storedLevels()).toEqual(before);
    await roll.fill("6");
    await expect(page.locator(".level-summary")).toContainText(
      "Max. Trefferpunkte · 44",
    );
    await save.click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    await page.reload();
    await expect(page.locator(".level-summary")).toContainText(
      "Zusätzlicher Angriff (5)",
    );
    expect(storedLevels()).toHaveLength(5);
    expect(storedLevels()[4]).toMatchObject({
      hitPointRoll: 6,
      hitPointRollAdjustment: 0,
    });
  },
);

test(
  "recomputes known maximum hit points from a first partial save and a corrected gain",
  { tag: "@levels" },
  async ({ page }) => {
    await page.goto("/sheet");
    await login(page, "Known@example.test");
    await button(page, "Figur erfassen").click();
    await page.getByRole("checkbox", { name: /Standard 2024/ }).check();
    await page.getByLabel("Name der Figur").fill("Rian");
    await page.getByLabel("Konstitution", { exact: true }).fill("14");
    const add = page.getByRole("button", { name: /Waldläufer eintragen/ });
    await add.click();
    for (const roll of ["6", "5", "7"]) {
      await add.click();
      await page.getByLabel("Wurf", { exact: true }).last().fill(roll);
      await page.getByLabel("Anpassung", { exact: true }).last().fill("0");
    }
    await button(page, "Figur speichern").click();
    const summary = page.locator(".level-summary");
    await expect(summary).toContainText("Max. Trefferpunkte · 36");
    await button(page, "Stufe hinzufügen").click();
    await page
      .getByRole("combobox", { name: "Klasse", exact: true })
      .selectOption("paths:class:rogue:2024");
    await page.getByLabel("Trefferwurf").fill("4");
    await button(page, "Aufstieg bestätigen").click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    await expect(summary).toContainText("Max. Trefferpunkte · 42");
    await button(page, "Stufen korrigieren").click();
    await page.getByLabel("Wurf", { exact: true }).last().fill("5");
    await correct(page).click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    await page.reload();
    await expect(summary).toContainText("Max. Trefferpunkte · 43");
  },
);

test(
  "reapplies a rejected gain once after a concurrent language change",
  { tag: "@levels" },
  async ({ page, browser }) => {
    const peer = await browser.newPage({ locale: "de-DE" });
    try {
      const roll = await beginGain(page, "paths:class:rogue:2024");
      await roll.fill("4");
      await open(peer);
      await addLanguage(peer);
      const stored = trainingBook();
      const before = storedLevels();
      const operations: string[] = [];
      const outcomes: number[] = [];
      page.on("response", (response) => {
        if (response.request().method() === "PATCH") {
          operations.push(String(response.request().postDataJSON().operation));
          outcomes.push(response.status());
        }
      });
      await button(page, "Aufstieg bestätigen").click();
      await expect(button(page, "Neue Vorschau prüfen")).toBeEnabled();
      await page.reload();
      await expect(page.locator(".level-comparison")).toContainText("Schurke");
      await expect(
        page.getByText(/Gespeicherte Sprachen.*Gnomisch/),
      ).toBeVisible();
      await button(page, "Neue Vorschau prüfen").click();
      await expect(page.locator(".level-summary")).toContainText(
        "Max. Trefferpunkte · 42",
      );
      expect(outcomes).toEqual([409]);
      expect(storedLevels()).toEqual(before);
      await button(page, "Erneut anwenden").click();
      await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
      expect(outcomes).toEqual([409, 204]);
      expect(new Set(operations).size).toBe(2);
      expect(storedLevels()).toHaveLength(5);
      expect(trainingBook()).toEqual(stored);
    } finally {
      await peer.close();
    }
  },
);

test(
  "distinguishes a fixed gain from a rolled one after reload",
  { tag: "@levels" },
  async ({ page, browser }) => {
    await beginGain(page, "paths:class:rogue:2024");
    await page.getByLabel("Erwerbsart").selectOption("fixed");
    await page.getByLabel("Festwert", { exact: true }).fill("5");
    await button(page, "Aufstieg bestätigen").click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    await page.reload();
    const peer = await browser.newPage({ locale: "de-DE" });
    try {
      await open(peer);
      for (const device of [page, peer]) {
        await expect(device.locator(".level-summary")).toContainText(
          "Stufe 5 · Festwert 5",
        );
        await expect(device.locator(".level-summary")).toContainText(
          "Max. Trefferpunkte · 43",
        );
      }
    } finally {
      await peer.close();
    }
    expect(storedLevels()[4]).toMatchObject({
      hitPointMethod: "fixed",
      hitPointRoll: 5,
      hitPointRollAdjustment: 0,
    });
  },
);

test(
  "keeps the minimum adjustment after a Constitution correction",
  { tag: "@levels" },
  async ({ page, browser }) => {
    await page.goto("/sheet");
    await login(page, "Minimum@example.test");
    await button(page, "Figur erfassen").click();
    await page.getByRole("checkbox", { name: /Standard 2024/ }).check();
    await page.getByLabel("Name der Figur").fill("Min");
    const score = page.getByLabel("Konstitution", { exact: true });
    await score.fill("8");
    await page.getByRole("button", { name: /Waldläufer eintragen/ }).click();
    await button(page, "Figur speichern").click();
    await button(page, "Stufe hinzufügen").click();
    await page
      .getByRole("combobox", { name: "Klasse", exact: true })
      .selectOption("core:class:ranger:2024");
    await page.getByLabel("Trefferwurf").fill("1");
    await button(page, "Aufstieg bestätigen").click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    const summary = page.locator(".level-summary");
    await expect(summary).toContainText("Max. Trefferpunkte · 10");
    await button(page, "Grundwerte korrigieren").click();
    await score.fill("10");
    await correct(page).click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    await page.reload();
    const peer = await browser.newPage({ locale: "de-DE" });
    try {
      await peer.goto("/sheet");
      await login(peer, "Minimum@example.test");
      for (const device of [page, peer]) {
        await expect(device.locator(".level-summary")).toContainText(
          "Max. Trefferpunkte · 12",
        );
        await button(device, "Stufen korrigieren").click();
        await expect(
          device.getByLabel("Anpassung", { exact: true }),
        ).toHaveValue("1");
      }
    } finally {
      await peer.close();
    }
  },
);

test(
  "checks level-four increases on permanent scores with or without equipment",
  { tag: "@levels" },
  async ({ page }) => {
    const item = "'00000000-0000-4000-8000-000000000122'";
    const definition = "'00000000-0000-4000-8000-000000000121'";
    sql(`INSERT INTO homebrew.entries(id,rule_context_id,type,data) SELECT ${definition},rule_context_id,'item','{"spells":[],"constitutionBonus":2}' FROM app.characters WHERE id=${owner};
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned) VALUES(${item},${owner},${definition},1,true,false)`);
    try {
      for (const equipped of [true, false]) {
        for (const value of [18, 20]) {
          sql(
            `UPDATE app.items SET equipped=${equipped} WHERE id=${item};UPDATE app.characters SET data=jsonb_set(data #- '{levels,3,selections}','{baseAbilities,constitution}','${value}') WHERE id=${owner}`,
          );
          if (page.url() === "about:blank") await open(page);
          else await page.reload();
          await button(page, "Stufen korrigieren").click();
          const field = page.locator(".increase");
          await expect(field).toContainText("Wahl offen");
          const con = field.getByLabel(/Konstitution/);
          await con.selectOption("2");
          if (value === 18) await expect(correct(page)).toBeEnabled();
          else {
            await expect(field).toContainText(
              "Konstitution würde 20 übersteigen",
            );
            await expect(correct(page)).toBeDisabled();
          }
          await expect(page.locator(".correction")).not.toContainText(
            /Prüfe (Wurf|Zuwachs) und Anpassung/,
          );
          await field.getByLabel(/Weisheit/).selectOption("1");
          await expect(field.getByRole("alert")).toContainText(
            "Verteile entweder",
          );
          await expect(page.locator(".correction")).not.toContainText(
            /Prüfe (Wurf|Zuwachs) und Anpassung/,
          );
          await expect(correct(page)).toBeDisabled();
          await button(page, "Entwurf verwerfen").click();
        }
      }
    } finally {
      sql(
        `DELETE FROM app.items WHERE id=${item};DELETE FROM homebrew.entries WHERE id=${definition}`,
      );
    }
  },
);

test(
  "records an increase on level four without changing Guide and rechecks the distribution on the server",
  { tag: "@levels" },
  async ({ page, browser }) => {
    sql(
      "UPDATE app.characters SET data=data #- '{levels,3,selections}' WHERE id=" +
        owner,
    );
    await open(page);
    await button(page, "Stufen korrigieren").click();
    const field = page.locator(".increase");
    await field.getByLabel(/Geschicklichkeit/).selectOption("1");
    await field.getByLabel(/Weisheit/).selectOption("1");
    const original = storedLevels();
    await page.route(
      "**/api/character",
      async (route) => {
        if (route.request().method() !== "PATCH") return route.continue();
        const input = route.request().postDataJSON();
        for (const values of [{ dexterity: 2, wisdom: 1 }, { strength: 2 }]) {
          const response = await route.fetch({
            postData: {
              ...input,
              operation: crypto.randomUUID(),
              change: {
                ...input.change,
                increase: { ...input.change.increase, values },
              },
            },
          });
          expect(response.status()).toBe(422);
          expect(storedLevels()).toEqual(original);
        }
        await route.continue();
      },
      { times: 1 },
    );
    await correct(page).click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    await page.reload();
    await change(page);
    await expect(
      page.locator(".effect .line").filter({ hasText: "Geschicklichkeit" }),
    ).toContainText(/11.*\+2 Hintergrund.*\+1 Stufe 4.*14/);
    await correct(page).click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    await page.reload();
    const peer = await browser.newPage({ locale: "de-DE" });
    try {
      await open(peer);
      for (const device of [page, peer]) {
        await button(device, "Grundwerte korrigieren").click();
        await expect(device.locator(".effect")).toContainText("Initiative +2");
        await expect(device.locator(".effect")).toContainText(
          "Rüstungsklasse 15",
        );
        await expect(
          device.locator(".effect .line").filter({ hasText: "Weisheit" }),
        ).toContainText(/15$/);
        await expect(
          device
            .locator(".effect .line")
            .filter({ hasText: "Geschicklichkeit" }),
        ).toContainText(/11.*\+2 Hintergrund.*\+1 Stufe 4.*14/);
      }
    } finally {
      await peer.close();
    }
  },
);

test(
  "replaces a subclass without transferring the reaction or removing a second language grant",
  { tag: "@levels" },
  async ({ page, browser }, info) => {
    sql(
      `UPDATE app.characters SET data=jsonb_set(data,'{training,grants}',(data#>'{training,grants}') || '[{"category":"language","target":"Sylvan","rank":"trained","source":"Guide"}]') WHERE id=${owner}`,
    );
    await open(page);
    const edit = button(page, "Stufen korrigieren");
    const path = page.locator(".path");
    const select = path.getByLabel("Unterklasse");
    const saved = page.getByText("Änderung gespeichert.");
    await edit.click();
    await path.getByLabel("Klassentechnik").selectOption("trail");
    await select.selectOption("warden");
    await expect(path).toContainText("Reaktionswahl offen");
    await path.getByLabel("Reaktionswahl").selectOption("ward");
    await correct(page).click();
    await expect(saved).toBeVisible();
    const original = storedLevels();
    expect(original[2]).toMatchObject({
      selections: { subclass: "warden", technique: "trail" },
      subclass: { selections: { technique: "ward" } },
    });
    await edit.click();
    await select.selectOption("scout");
    await expect(path).toContainText("Entfällt · Wache · Abfangen");
    await expect(path).toContainText("Sylvan bleibt über Guide");
    await expect(path).toContainText("Gelände erkunden");
    await page.setViewportSize({ width: 320, height: 900 });
    await path.screenshot({ path: info.outputPath("subclass-loss.png") });
    await button(page, "Entwurf verwerfen").click();
    await path.locator("summary").click();
    await expect(path.getByText("Schutz für einen Verbündeten")).toBeVisible();
    expect(storedLevels()).toEqual(original);
    await edit.click();
    await select.selectOption("mirror");
    await expect(path).toContainText("Reaktionswahl offen");
    await expect(path.locator("summary")).toHaveCount(0);
    await select.selectOption("scout");
    await page.route(
      "**/api/character",
      async (route) => {
        const input = route.request().postDataJSON();
        input.operation = crypto.randomUUID();
        input.change.specialization.technique = "ward";
        const rejected = await route.fetch({ postData: input });
        expect(rejected.status()).toBe(422);
        expect(storedLevels()).toEqual(original);
        await route.continue();
      },
      { times: 1 },
    );
    await correct(page).click();
    await expect(saved).toBeVisible();
    await page.reload();
    const peer = await browser.newPage({ locale: "de-DE" });
    try {
      await open(peer);
      for (const device of [page, peer]) {
        await expect(device.locator(".path")).toContainText(
          "Klassentechnik · Spur lesen",
        );
        await expect(device.locator(".path")).toContainText("Gelände erkunden");
        await expect(device.locator(".path summary")).toHaveCount(0);
        expect(storedLevels()[2]).not.toHaveProperty("subclass");
        await button(device, "Ausbildung und Sprachen").click();
        const grants = device.locator(".grant").filter({ hasText: "Sylvan" });
        await expect(grants).toHaveCount(1);
        await expect(grants).toContainText("Guide");
      }
    } finally {
      await peer.close();
    }
  },
);

const rogueId = "paths:class:rogue:2024";
async function changeOnOtherDevice(page: Page, identical: boolean) {
  await open(page);
  if (identical) {
    await button(page, "Stufe hinzufügen").click();
    await page
      .getByRole("combobox", { name: "Klasse", exact: true })
      .selectOption(rogueId);
    await page.getByLabel("Trefferwurf").fill("4");
    await button(page, "Aufstieg bestätigen").click();
  } else {
    await button(page, "Stufen korrigieren").click();
    await page.getByLabel("Wurf", { exact: true }).last().fill("5");
    await correct(page).click();
  }
  await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
}

for (const scenario of [
  "before",
  "after",
  "corrected",
  "identical",
  "rejected",
  "revoked",
]) {
  test(
    "checks one interrupted gain after restart: " + scenario,
    { tag: "@reconcile" },
    async ({ browser, baseURL }, info) => {
      const launch = () =>
        chromium.launchPersistentContext(info.outputPath("profile"), {
          baseURL,
          locale: "de-DE",
          reducedMotion: "reduce",
        });
      let profile = await launch();
      const saved = scenario === "after" || scenario === "corrected";
      const rejected = scenario === "rejected";
      const attempts: string[] = [];
      const unknown = (page: Page) => page.getByText(/Speicherung unbestätigt/);
      try {
        const first = await profile.newPage();
        const roll = await beginGain(first, rogueId);
        await roll.fill("4");
        const before = storedLevels();
        const revision = () => Number(sheet().split("|")[1]);
        const start = revision();
        await first.route("**/api/character", async (route) => {
          if (route.request().method() !== "PATCH") return route.continue();
          attempts.push(String(route.request().postData()));
          if (rejected) {
            const input = route.request().postDataJSON();
            input.change.level.hitPointRoll = 47;
            const response = await route.fetch({ postData: input });
            expect(response.status()).toBe(422);
            return route.fulfill({ response });
          }
          if (saved) expect((await route.fetch()).status()).toBe(204);
          return route.abort();
        });
        await button(first, "Aufstieg bestätigen").click();
        await expect(
          rejected ? first.getByText(/Aufstieg abgelehnt/) : unknown(first),
        ).toBeVisible();
        await profile.close();
        expect(attempts).toHaveLength(1);
        const operation = JSON.parse(attempts[0]!).operation;
        expect(operation).toMatch(/^[a-f0-9-]{36}$/);
        const receipt = () =>
          sql(
            `SELECT outcome FROM app.correction_receipts WHERE operation='${operation}'`,
          );
        expect(revision()).toBe(start + Number(saved));
        const initial = storedLevels();
        expect(initial).toHaveLength(saved ? 5 : 4);
        if (scenario === "corrected" || scenario === "identical") {
          const peer = await browser.newPage({ locale: "de-DE" });
          try {
            await changeOnOtherDevice(peer, scenario === "identical");
          } finally {
            await peer.close();
          }
        }
        const prior = storedLevels();
        at(96);
        if (scenario === "revoked")
          sql(
            "UPDATE app.accounts SET suspended=true WHERE email='Sam.a+Table@example.test';UPDATE app.accounts SET suspended=false WHERE email='Sam.a+Table@example.test'",
          );
        profile = await launch();
        await profile.clearCookies();
        const page = await profile.newPage();
        await page.route("**/api/character", async (route) => {
          if (route.request().method() !== "PATCH") return route.continue();
          attempts.push(String(route.request().postData()));
          if (scenario === "after" && attempts.length === 2)
            return route.abort();
          return route.continue();
        });
        await page.goto("/sheet");
        await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
        expect(attempts).toHaveLength(1);
        await login(page);
        await expect(
          page.getByRole("heading", { name: "Mira Thalwind" }),
        ).toBeVisible();
        if (rejected || scenario === "revoked") {
          await expect(button(page, "Stufe hinzufügen")).toBeEnabled();
          expect(attempts).toHaveLength(1);
          expect(storedLevels()).toEqual(before);
          expect(revision()).toBe(start);
          expect(receipt()).toBe(rejected ? "invalid" : "");
          return;
        }
        if (scenario === "after") {
          await expect(unknown(page)).toBeVisible();
          await expect(page.getByLabel("Trefferwurf")).toHaveAttribute(
            "aria-invalid",
            "false",
          );
          await expect(page.locator("#gain-rule")).not.toHaveAttribute(
            "role",
            "alert",
          );
          await expect(page.locator(".level-summary")).toHaveCount(0);
          await expect(page.getByLabel("Trefferwurf")).toBeDisabled();
          await expect(button(page, "Stufe hinzufügen")).toHaveCount(0);
          await page
            .locator(".correction")
            .screenshot({ path: info.outputPath("gain-unknown.png") });
          await button(page, "Stand prüfen").click();
        }
        const success = page.getByText("Änderung gespeichert.");
        if (scenario === "identical") {
          await expect(
            page.getByText(/Korrektur wurde nicht angewendet/),
          ).toBeVisible();
          await expect(success).toHaveCount(0);
          await expect(button(page, "Neue Vorschau prüfen")).toHaveCount(0);
          await page.reload();
          await expect(
            page.getByText(/Korrektur wurde nicht angewendet/),
          ).toBeVisible();
          expect(receipt()).toBe("conflict");
        } else {
          await expect(success).toBeVisible();
          await expect(page.locator(".level-summary")).toContainText("Stufe 5");
          await expect(page.locator(".level-summary")).toContainText(
            "Schurke 1 · 1W8",
          );
          await expect(page.locator(".level-summary")).toContainText(
            "Max. Trefferpunkte · " + (scenario === "corrected" ? 43 : 42),
          );
          expect(receipt()).toBe("saved");
        }
        expect(attempts).toEqual(
          Array(scenario === "after" ? 3 : 2).fill(attempts[0]),
        );
        expect(revision()).toBe(start + (scenario === "corrected" ? 2 : 1));
        const result = storedLevels();
        expect(result).toHaveLength(5);
        expect(result.slice(0, 4)).toEqual(before);
        expect(result[4]).toMatchObject({
          classId: rogueId,
          hitPointRoll: scenario === "corrected" ? 5 : 4,
        });
        if (saved) expect(result[4]?.id).toBe(initial[4]?.id);
        if (scenario !== "before") expect(result).toEqual(prior);
      } finally {
        await profile.close();
      }
    },
  );
}

test(
  "allows an independent language while a gain awaits verification",
  { tag: "@reconcile" },
  async ({ page }) => {
    const roll = await beginGain(page, rogueId);
    await roll.fill("4");
    let pending = true;
    const attempts: string[] = [];
    await page.route("**/api/character", async (route) => {
      if (route.request().method() !== "PATCH") return route.continue();
      attempts.push(String(route.request().postData()));
      if (attempts.length === 1)
        expect((await route.fetch()).status()).toBe(204);
      if (pending) return route.abort();
      return route.continue();
    });
    await button(page, "Aufstieg bestätigen").click();
    const independent = page.getByRole("link", {
      name: /Unabhängige Änderungen/,
    });
    await expect(independent).toBeVisible();
    const saved = storedLevels();
    const opened = page.context().waitForEvent("page");
    await independent.click();
    const peer = await opened;
    try {
      await addLanguage(peer);
      expect(storedLevels()).toEqual(saved);
      await expect(roll).toBeDisabled();
    } finally {
      await peer.close();
    }
    await expect(independent).toBeVisible();
    pending = false;
    await button(page, "Stand prüfen").click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    expect(new Set(attempts).size).toBe(1);
    expect(storedLevels()).toEqual(saved);
    expect(JSON.stringify(trainingBook())).toContain("Gnomisch");
    await expect(page.locator(".level-summary")).toContainText(
      "Max. Trefferpunkte · 42",
    );
  },
);

for (const kind of ["total", "modifier"]) {
  test(
    "preserves an explicit armor " + kind + " across a base correction",
    { tag: "@individual" },
    async ({ page, browser }, info) => {
      const item = "'00000000-0000-4000-8000-000000000128'";
      const definition = "'00000000-0000-4000-8000-000000000129'";
      sql(`UPDATE app.items SET equipped=false WHERE character_id=${owner} AND compendium_entry_id IS NOT NULL;
 INSERT INTO homebrew.entries(id,rule_context_id,type,data) SELECT ${definition},rule_context_id,'item','{"spells":[],"armorClass":{"base":16,"modifiers":[{"ability":"dexterity"}]}}' FROM app.characters WHERE id=${owner};
 INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned) VALUES(${item},${owner},${definition},1,true,false)`);
      const other = () =>
        sql(
          "SELECT id,revision,data FROM app.characters WHERE id<>" +
            owner +
            " ORDER BY id",
        );
      const saved = () =>
        sql(
          "SELECT data->'armorAdjustment' FROM app.characters WHERE id=" +
            owner,
        );
      const rest = other();
      try {
        await open(page);
        await button(page, "Grundwerte korrigieren").click();
        await expect(page.locator(".effect")).toContainText(
          "Rüstungsklasse 19",
        );
        await page.getByLabel("Wert für den Bogen").selectOption(kind);
        const input = page.getByRole("textbox", {
          name:
            kind === "total" ? "Persönlicher Gesamtwert" : "Bonus oder Abzug",
        });
        await input.fill("2.5");
        await expect(correct(page)).toBeDisabled();
        await input.fill(kind === "total" ? "21" : "+2");
        const before = sheet();
        if (kind === "total") await checkCorrection(page, info, "armor");
        await page.route(
          "**/api/character",
          async (route) => {
            const post = route.request().postDataJSON();
            const foreign = await route.fetch({
              headers: {
                ...route.request().headers(),
                "x-mira-character": String(process.env.MIRA_TEST_TARGET),
              },
            });
            expect(foreign.status()).toBe(404);
            const invalid = await route.fetch({
              postData: {
                ...post,
                change: {
                  ...post.change,
                  armorAdjustment: { kind, value: 1.5 },
                },
              },
            });
            expect(invalid.status()).toBe(400);
            expect(sheet()).toBe(before);
            const first = await route.fetch();
            expect(first.status()).toBe(204);
            expect((await route.fetch()).status()).toBe(204);
            await route.fulfill({ response: first });
          },
          { times: 1 },
        );
        await correct(page).tap();
        await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
        expect(Number(sheet().split("|")[1])).toBe(
          Number(before.split("|")[1]) + 1,
        );
        expect(JSON.parse(saved())).toEqual({
          kind,
          value: kind === "total" ? 21 : 2,
        });
        await change(page);
        await expect(page.locator(".effect")).toContainText(
          "Rüstungsklasse " + (kind === "total" ? 21 : 20),
        );
        await correct(page).click();
        await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
        const peer = await browser.newPage({ locale: "de-DE" });
        try {
          await open(peer);
          const result = peer.locator(".sheet .armor-details");
          await expect(result).toContainText(/16\s*\+\s*2\s*=\s*18/);
          await expect(result).toContainText("Quelle unbekannt");
          await expect(result).toContainText(
            kind === "total" ? "Gesamtwert 21" : "Abzug +2",
          );
          if (kind === "modifier") {
            await button(peer, "Grundwerte korrigieren").click();
            await peer
              .getByRole("textbox", { name: "Bonus oder Abzug" })
              .fill("-1");
            const source = "Frost" + "a".repeat(114) + "🛡";
            await peer.getByLabel("Quelle (optional)").fill(source);
            await correct(peer).click();
            await expect(result).toContainText(/-1.*Frost/);
            expect(JSON.parse(saved())).toEqual({
              kind,
              value: -1,
              source,
            });
          }
        } finally {
          await peer.close();
        }
        expect(other()).toBe(rest);
      } finally {
        sql(
          `DELETE FROM app.items WHERE id=${item}; DELETE FROM homebrew.entries WHERE id=${definition}; UPDATE app.items SET equipped=true WHERE character_id=${owner} AND compendium_entry_id IS NOT NULL`,
        );
      }
    },
  );
}

test(
  "saves the known paper maximum and a language once with twelve existing levels",
  { tag: "@individual" },
  async ({ page, browser }, info) => {
    const mail = "Paper@example.test";
    const read = () =>
      JSON.parse(sql("SELECT data FROM app.characters WHERE name='Nera'"));
    const counts = () =>
      sql(
        "SELECT (SELECT count(*) FROM app.characters),(SELECT count(*) FROM app.rule_contexts),(SELECT count(*) FROM app.rule_context_packages)",
      );
    await page.goto("/sheet");
    await login(page, mail);
    await button(page, "Figur erfassen").click();
    await page.getByRole("checkbox", { name: /Standard 2024/ }).check();
    await page.getByLabel("Name der Figur").fill("Nera");
    const max = page.getByLabel("Persönliches TP-Maximum");
    await max.fill("9.7");
    await expect(button(page, "Figur speichern")).toBeDisabled();
    await max.fill("97");
    await page.getByLabel("Zusätzliche Sprache").fill("Gnomisch");
    for (let i = 0; i < 12; i++)
      await page
        .getByRole("button", {
          name: i < 8 ? /Paladin eintragen/ : /Hexenmeister eintragen/,
        })
        .click();
    await expect(page.locator(".level-summary")).toContainText(
      "Offene Zuwächse · 11",
    );
    const initial = counts();
    await page.route("**/api/character", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      const input = route.request().postDataJSON();
      for (const fields of [
        { recordedMaximum: -1 },
        { language: " " },
        { health: { current: 1 } },
      ]) {
        expect(
          (await route.fetch({ postData: { ...input, ...fields } })).status(),
        ).toBe(400);
      }
      const broken = structuredClone(input);
      broken.operation = crypto.randomUUID();
      broken.levels[3].classId = "missing";
      expect((await route.fetch({ postData: broken })).status()).toBe(422);
      expect(counts()).toBe(initial);
      const answer = await route.fetch();
      expect(answer.status()).toBe(200);
      expect((await route.fetch()).status()).toBe(200);
      for (const fields of [{ recordedMaximum: 98 }, { language: "Elfisch" }]) {
        expect(
          (await route.fetch({ postData: { ...input, ...fields } })).status(),
        ).toBe(409);
      }
      return route.fulfill({ response: answer });
    });
    await button(page, "Figur speichern").tap();
    await expect(page.locator(".recorded-health")).toContainText("97 von 97");
    const data = read();
    expect(data).toEqual({
      kind: "partial",
      baseAbilities: {},
      levels: Array.from({ length: 12 }, (_, i) => ({
        id: expect.any(String),
        classId:
          i < 8 ? "paths:class:paladin:2024" : "paths:class:warlock:2024",
        ...(i
          ? { hitPointRoll: "unknown", hitPointRollAdjustment: "unknown" }
          : {}),
      })),
      health: { current: 97 },
      recordedMaximum: 97,
      training: {
        entries: [
          {
            id: expect.any(String),
            category: "language",
            target: "Gnomisch",
            rank: "trained",
            acquired: false,
          },
        ],
        grants: [],
      },
    });
    const peer = await browser.newPage({
      locale: "de-DE",
      viewport: { width: 320, height: 820 },
      hasTouch: true,
    });
    try {
      await peer.goto("/sheet");
      await login(peer, mail);
      await expect(peer.locator(".level-summary")).toContainText("Stufe 12");
      await expect(peer.locator(".recorded-health")).toContainText(
        /97 von 97.*Persönliches Maximum.*Temporäre Trefferpunkte · Unbekannt/,
      );
      await expect(peer.getByText("Gnomisch · Quelle unbekannt")).toBeVisible();
      await peer.screenshot({
        path: info.outputPath("paper-320.png"),
        fullPage: true,
      });
      await button(peer, "Ausbildung und Sprachen").tap();
      await expect(
        peer.getByRole("button", { name: /Gnomisch/ }),
      ).toBeVisible();
      await button(peer, "Entwurf verwerfen").click();
      await button(peer, "Grundwerte korrigieren").click();
      await expect(dex(peer)).toHaveValue("");
      await button(peer, "Entwurf verwerfen").click();
      expect(read()).toEqual(data);
      sql(
        "UPDATE app.characters SET data=jsonb_set(data,'{health}','{\"current\":73,\"temporary\":8}'),revision=revision+1 WHERE name='Nera'",
      );
      await peer.reload();
      await expect(peer.locator(".recorded-health")).toContainText("73 von 97");
      await change(peer);
      await correct(peer).click();
      await expect(peer.getByText("Änderung gespeichert.")).toBeVisible();
      expect(read().health).toEqual({ current: 73, temporary: 8 });
    } finally {
      await peer.close();
    }
  },
);

test(
  "preserves a 2014 spell and an explicit armor bonus through language switches and a rejection",
  { tag: "@individual" },
  async ({ page, browser }, info) => {
    const name = "Nera " + "Morgenstern".repeat(8);
    sql(`INSERT INTO app.rule_context_packages SELECT rule_context_id,'trail','A' FROM app.characters WHERE id=${owner};
 UPDATE app.characters SET name='${name}',data=jsonb_set(jsonb_set(data #- '{levels,3,selections}','{levels,1,classId}','"trail:class:pathfinder:2024"'),'{levels,1,selections}','{"spells":[{"grantKey":"guidingLight","spellId":"trail:spell:starlight:2014","prepared":true}]}') WHERE id=${owner}`);
    const saved = () =>
      sql("SELECT name,revision,data FROM app.characters WHERE id=" + owner);
    const before = saved();
    let writes = 0;
    page.on("request", (r) => {
      if (r.method() === "PATCH") writes++;
    });
    await page.setViewportSize({ width: 320, height: 820 });
    await page.goto("/sheet");
    await login(page);
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await button(page, "Grundwerte korrigieren").tap();
    const statusProof = async (label: string) => {
      const message = page
        .locator(".correction [role=alert], .correction [role=status]")
        .last();
      await expect(message).toBeVisible();
      await message.scrollIntoViewIfNeeded();
      expect(
        await message.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth &&
            el.scrollHeight <= el.clientHeight,
        ),
      ).toBe(true);
      await page.screenshot({ path: info.outputPath(label + ".png") });
    };
    await dex(page).fill("19");
    await expect(page.locator(".correction [role=alert]")).toContainText(
      "Herkunftsbonus",
    );
    await statusProof("limit-de-320");
    await button(page, "English").tap();
    await expect(page.locator(".correction [role=alert]")).toContainText(
      "origin increase",
    );
    await statusProof("limit-en-320");
    await page.getByRole("textbox", { name: "Dexterity" }).fill("11");
    await page.getByLabel("Value on the sheet").selectOption("modifier");
    const bonus = page.getByRole("textbox", { name: "Bonus or penalty" });
    await bonus.fill("2.5");
    await expect(page.getByText(/Enter a whole number/)).toBeVisible();
    await bonus.fill("");
    await bonus.tap();
    await page.keyboard.type("+2");
    const source = page.getByLabel("Source (optional)");
    await source.fill("x".repeat(121));
    await expect(page.getByText(/120 characters/)).toBeVisible();
    await expect(button(page, "Save correction")).toBeDisabled();
    await source.fill("");
    await expect(page.locator(".effect")).toContainText("Unknown source");
    await checkCorrection(page, info, "bilingual");
    await expect(page.locator(".effect")).toContainText("Quelle unbekannt");
    await expect(page.getByRole("heading", { name })).toBeVisible();
    expect(writes).toBe(0);
    expect(saved()).toBe(before);
    await page.route(
      "**/api/character",
      async (route) => {
        if (route.request().method() !== "PATCH") return route.continue();
        const post = route.request().postDataJSON();
        const response = await route.fetch({
          postData: {
            ...post,
            change: { ...post.change, baseAbilities: { dexterity: 11 } },
          },
        });
        expect(response.status()).toBe(422);
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    await correct(page).press("Enter");
    await expect(page.getByText(/Korrektur abgelehnt/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Korrektur abgelehnt/)).toBeVisible();
    await button(page, "English").tap();
    await expect(page.getByText(/Correction rejected/)).toBeVisible();
    await statusProof("rejected-en-1280");
    await page.setViewportSize({ width: 320, height: 820 });
    await statusProof("rejected-en-320");
    await expect(bonus).toHaveValue("+2");
    await expect(page.getByLabel("Source (optional)")).toHaveValue("");
    await expect(button(page, "Save correction")).toBeDisabled();
    expect(saved()).toBe(before);
    await bonus.fill("2");
    await page.route(
      "**/api/character",
      async (route) => {
        if (route.request().method() !== "PATCH") return route.continue();
        const answer = await route.fetch();
        expect(answer.status()).toBe(204);
        await expect(page.getByText(/Saving\. This preview/)).toBeVisible();
        await statusProof("saving-en-320");
        await route.fulfill({ response: answer });
      },
      { times: 1 },
    );
    await button(page, "Save correction").tap();
    await expect(page.getByText("Change saved.")).toBeVisible();
    expect(writes).toBe(2);
    const after = saved();
    const peer = await browser.newPage({ locale: "de-DE" });
    try {
      await peer.goto("/sheet");
      await login(peer);
      await expect(peer.getByRole("heading", { name })).toBeVisible();
      for (const english of [false, true]) {
        const read = peer.waitForResponse("**/api/character");
        await peer.reload();
        const { character, definitions } = await (await read).json();
        expect(character.name).toBe(name);
        expect(character.baseAbilities.dexterity).toBe(11);
        expect(character.armorAdjustment).toEqual({
          kind: "modifier",
          value: 2,
        });
        expect(character.levels[1].selections.spells).toEqual([
          {
            grantKey: "guidingLight",
            spellId: "trail:spell:starlight:2014",
            prepared: true,
          },
        ]);
        expect(definitions).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ type: "rule-set", edition: "2024" }),
            expect.objectContaining({
              id: "trail:spell:starlight:2014",
              edition: "2014",
            }),
          ]),
        );
        if (english) await button(peer, "English").click();
        await expect(peer.locator(".sheet .armor-details")).toContainText(
          english ? "Unknown source" : "Quelle unbekannt",
        );
        await peer
          .getByRole("button", { name: english ? /Spells/ : /Zauber/ })
          .click();
        await expect(
          peer.getByRole("button", {
            name: english ? /Starlight.*2014/ : /Sternenlicht.*2014/,
          }),
        ).toBeVisible();
        await button(peer, english ? "Overview" : "Übersicht").click();
      }
      expect(saved()).toBe(after);
    } finally {
      await peer.close();
    }
  },
);

const stock = () =>
  sql("SELECT to_jsonb(i),i.xmin FROM app.items i ORDER BY id");
const gift = "00000000-0000-4000-8000-000000000426";
const shield = "00000000-0000-4000-8000-000000000427";
function giveShield(id: string) {
  sql(`INSERT INTO homebrew.entries(id,rule_context_id,type,data)
 SELECT '${gift}',rule_context_id,'item','{"spells":[],"armorClassBonus":2,"translations":{"de":{"name":"Reiseschild"},"en":{"name":"Travel Shield"}}}' FROM app.characters WHERE id=${id};
 INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
 VALUES ('${shield}',${id},'${gift}',1,false,true)`);
}
test(
  "keeps a shield acquired in play through a background change",
  { tag: "@holdings" },
  async ({ page, browser }, info) => {
    giveShield(owner);
    try {
      await open(page);
      await button(page, "Grundwerte korrigieren").click();
      await page.getByLabel("Wert für den Bogen").selectOption("total");
      await page
        .getByRole("textbox", { name: "Persönlicher Gesamtwert" })
        .fill("21");
      await correct(page).click();
      const details = page.locator(".sheet .armor-details");
      await expect(details).toContainText(/=\s*16[\s\S]*Gesamtwert 21/);
      const item = page.getByRole("radio", { name: /Reiseschild/ });
      await item.check();
      await button(page, "Anlegen").click();
      await button(page, "Änderung bestätigen").click();
      await expect(page.getByText(/Ausrüstung gespeichert/)).toBeVisible();
      await expect(details).toContainText(/=\s*18[\s\S]*Gesamtwert 21/);
      const saved = stock();
      const check = () =>
        sql(
          `SELECT character_id=${owner},quantity,equipped,attuned,revision FROM app.items WHERE id='${shield}'`,
        );
      expect(check()).toBe("t|1|t|t|2");
      await button(page, "Herkunft bearbeiten").click();
      const field = (name: string) =>
        page.getByRole("combobox", { name, exact: true });
      await field("Hintergrund").selectOption("origin:background:scout:2014");
      await field("Geschicklichkeit").selectOption("2");
      await field("Weisheit").selectOption("1");
      await field("Herkunftstalent").selectOption("origin:feat:watchful:2024");
      await correct(page).click();
      await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
      expect(
        sql(
          `SELECT data#>>'{origin,background,backgroundId}' FROM app.characters WHERE id=${owner}`,
        ),
      ).toBe("origin:background:scout:2014");
      await page.reload();
      await expect(item).toHaveCount(1);
      await expect(details).toContainText(/=\s*18[\s\S]*Gesamtwert 21/);
      await page
        .locator("section.inventory")
        .screenshot({ path: info.outputPath("shield.png") });
      const peer = await browser.newPage({ locale: "de-DE" });
      try {
        await open(peer);
        await expect(
          peer.getByRole("radio", { name: /Reiseschild.*Angelegt/ }),
        ).toHaveCount(1);
        await expect(peer.locator(".sheet .armor-details")).toContainText(
          /=\s*18[\s\S]*Gesamtwert 21/,
        );
      } finally {
        await peer.close();
      }
      expect(stock()).toBe(saved);
    } finally {
      sql(
        `DELETE FROM app.items WHERE id='${shield}';DELETE FROM homebrew.entries WHERE id='${gift}'`,
      );
    }
  },
);
test(
  "opens only the confirmed partial inventory and keeps independent changes available",
  { tag: "@holdings" },
  async ({ page }, info) => {
    const email = "Holdings@example.test";
    sql(
      `INSERT INTO app.accounts(id,email,password_hash) SELECT gen_random_uuid(),'${email}',password_hash FROM app.accounts WHERE email='Jo@example.test'`,
    );
    await page.setViewportSize({ width: 320, height: 820 });
    await page.goto("/sheet");
    await login(page, email);
    await expect(button(page, "Figur erfassen")).toBeVisible();
    const noAccess = async () => {
      await expect(page.locator("section.inventory")).toHaveCount(0);
      const before = stock();
      const session = (await (await page.request.get("/api/session")).json())
        .signOutId;
      for (const equipment of [false, true]) {
        const response = await page.request.post(
          equipment ? "/api/character/equipment" : "/api/character/count",
          {
            headers: {
              origin: new URL(page.url()).origin,
              "X-Mira-Session": session,
              "X-Mira-Character": String(process.env.MIRA_TEST_NERA),
              "X-Mira-Request": equipment ? "set-equipment" : "correct-count",
            },
            data: {
              operation: crypto.randomUUID(),
              item: "00000000-0000-4000-8000-000000000104",
              basis: "a".repeat(64),
              ...(equipment ? { equipped: false } : { total: 3 }),
            },
          },
        );
        expect(response.status()).toBe(404);
      }
      expect(stock()).toBe(before);
    };
    await noAccess();
    await button(page, "Figur erfassen").click();
    await page.getByRole("checkbox", { name: /Standard 2024/ }).check();
    await page.getByLabel("Name der Figur").fill("Fen");
    await noAccess();
    await button(page, "Figur speichern").click();
    await expect(
      page.getByRole("heading", { name: "Fen", exact: true }),
    ).toBeVisible();
    const own =
      "(SELECT c.id FROM app.characters c JOIN app.accounts a ON a.id=c.owner_id WHERE a.email='Holdings@example.test')";
    expect(
      sql("SELECT data->>'kind' FROM app.characters WHERE id=" + own),
    ).toBe("partial");
    await expect(page.getByText("Das Inventar ist leer.")).toBeVisible();
    await expect(page.locator("section.inventory details")).toHaveCount(0);
    expect(
      sql("SELECT count(*) FROM app.items WHERE character_id=" + own),
    ).toBe("0");
    await page
      .locator("main:has(.derived)")
      .screenshot({ path: info.outputPath("empty-sheet.png") });
    // Only the item definition is provided for receiving a stack. The shield
    // represents an existing copy, independent of the character's background.
    giveShield(own);
    sql(
      `INSERT INTO homebrew.entries(id,rule_context_id,type,data) SELECT gen_random_uuid(),rule_context_id,'item','{"stackable":true,"spells":[],"translations":{"de":{"name":"Rationen"},"en":{"name":"Rations"}}}' FROM app.characters WHERE id=${own}`,
    );
    await page.reload();
    await page.getByRole("radio", { name: /Reiseschild/ }).check();
    await expect(
      page.getByText(/für die Rüstungsklasse benötigten Attribute/),
    ).toBeVisible();
    await expect(button(page, "Anlegen")).toHaveCount(0);
    await page.getByText("Neuen Stapel erfassen", { exact: true }).click();
    await page.getByRole("button", { name: /Rationen/ }).click();
    await page.getByLabel("Zugang", { exact: true }).fill("3");
    await button(page, "Zugang bestätigen").click();
    await expect(
      page.getByRole("radio", { name: /Rationen.*Menge 3/ }),
    ).toBeVisible();
    expect(
      sql(
        "SELECT quantity FROM app.items WHERE character_id=" +
          own +
          " AND id<>'" +
          shield +
          "'",
      ),
    ).toBe("3");
    const saved = stock();
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Fen", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("radio", { name: /Rationen.*Menge 3/ }),
    ).toHaveCount(1);
    await page.getByRole("radio", { name: /Reiseschild/ }).check();
    await page
      .locator("section.inventory")
      .screenshot({ path: info.outputPath("partial.png") });
    expect(stock()).toBe(saved);
    await button(page, "Grundwerte korrigieren").click();
    await dex(page).fill("22");
    await correct(page).click();
    await expect(page.getByText("Änderung gespeichert.")).toBeVisible();
    await page.getByRole("radio", { name: /Reiseschild/ }).check();
    await button(page, "Anlegen").click();
    await expect(page.locator("section.inventory form")).toContainText(
      "Rüstungsklasse · 16 → 18",
    );
    await button(page, "Änderung bestätigen").click();
    await expect(page.getByText(/Ausrüstung gespeichert/)).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("radio", { name: /Reiseschild.*Angelegt.*Eingestimmt/ }),
    ).toHaveCount(1);
    await expect(page.locator(".derived strong").first()).toHaveText("18");
    await page
      .locator("main:has(.derived)")
      .screenshot({ path: info.outputPath("equipped.png") });
    await button(page, "Grundwerte korrigieren").click();
    await dex(page).fill("20");
    await expect(page.locator(".effect")).toContainText("Rüstungsklasse 17");
    expect(
      sql(
        "SELECT quantity,equipped,attuned,revision FROM app.items WHERE id='" +
          shield +
          "' AND character_id=" +
          own,
      ),
    ).toBe("1|t|t|2");
  },
);
