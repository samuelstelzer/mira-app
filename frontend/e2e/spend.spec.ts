import { resourceChecks, waitForBoth } from "./resourceChecks";
import { test, expect, type Page } from "@playwright/test";
import { sql, at, start, hour } from "./sessionFixture";
test.setTimeout(75000);
const slots = (page: Page) =>
  page.getByRole("region", { name: /Zauberplätze|Spell slots/ });
const counts = (page: Page) => slots(page).locator("dd");
const choose = (page: Page, index = 0) =>
  slots(page)
    .locator("dl > div")
    .nth(index)
    .getByRole("button", { name: "Platz ausgeben", exact: true });
const confirm = (page: Page) =>
  slots(page).getByRole("button", { name: "1 Platz bestätigen" });
const { open, spent } = resourceChecks({
  panel: slots,
  counts,
  choose,
  confirm,
  kind: "slot",
  initial: ["4 von 4", "2 von 2", "1 von 1"],
  after: ["4 von 4", "1 von 2", "1 von 1"],
  independent: ["3 von 4", "2 von 2", "0 von 1"],
});
const combined = (page: Page, resume: boolean) =>
  slots(page).getByRole("button", {
    name: resume
      ? "Fortsetzen und 1 Platz ausgeben"
      : "Starten und 1 Platz ausgeben",
  });
const timeline = () =>
  sql(`SELECT
  (SELECT count(*) FROM app.play_sessions),
  (SELECT count(*) FROM app.play_transitions),
  (SELECT count(*) FROM app.slot_spends WHERE balance_index IS NOT NULL),
  data #>> '{slotBalances,0,remaining}' FROM app.characters`);

async function prepare(page: Page, resume: boolean, amount = 3) {
  sql(
    `UPDATE app.characters SET data=jsonb_set(data,'{slotBalances,0,remaining}','${amount}'); UPDATE app.original_slots SET revision=(SELECT revision FROM app.characters)`,
  );
  await open(page, resume);
  if (resume) {
    at(1);
    await page.getByRole("button", { name: "Pausieren" }).click();
    await expect(
      page.getByRole("button", { name: "Fortsetzen", exact: true }),
    ).toBeEnabled();
    at(1.25);
  }
  await choose(page).tap();
  await expect(combined(page, resume)).toBeFocused();
}

for (const resume of [false, true]) {
  const name = resume ? "resume" : "start";
  test(
    "cancels then reconciles a lost reply to a combined " + name,
    async ({ page }, info) => {
      await page.setViewportSize({ width: 320, height: 820 });
      await prepare(page, resume);
      await expect(slots(page)).toContainText(
        resume ? "Spielabend 1 fortsetzen" : "Spielabend 1 starten",
      );
      await expect(slots(page)).toContainText("Danach übrig: 2");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(320);
      await slots(page).screenshot({ path: info.outputPath(name + "-de.png") });
      await slots(page).getByText("Verwerfen").tap();
      await expect(choose(page)).toBeFocused();
      expect(timeline()).toBe(resume ? "1|1|0|3" : "0|0|0|3");
      await expect(counts(page).first()).toHaveText("3 von 4");
      const operation = sql("SELECT operation FROM app.play_sessions");
      await choose(page).press("Enter");
      await expect(combined(page, resume)).toBeFocused();
      await page.getByRole("button", { name: "English" }).tap();
      await page.getByRole("switch").tap();
      await page.setViewportSize({ width: 1280, height: 840 });
      await expect(
        slots(page).getByText(
          resume ? "Resume and spend 1 slot" : "Start and spend 1 slot",
        ),
      ).toBeVisible();
      await slots(page).screenshot({ path: info.outputPath(name + "-en.png") });
      await page.getByRole("button", { name: "Deutsch" }).click();
      let original = "";
      await page.route(
        "**/api/play",
        async (route) => {
          original = route.request().postData() ?? "";
          expect((await route.fetch()).status()).toBe(204);
          await route.abort();
        },
        { times: 1 },
      );
      const check = page.waitForRequest(
        (r) => r.headers()["x-mira-request"] === "check-slot",
      );
      await combined(page, resume).press("Enter");
      await expect(slots(page)).toContainText("Noch unbestätigt");
      await expect(choose(page, 1)).toBeDisabled();
      await slots(page).screenshot({
        path: info.outputPath(name + "-pending.png"),
      });
      expect((await check).postData()).toBe(original);
      await expect(choose(page)).toBeEnabled();
      await page.reload();
      await expect(counts(page)).toHaveText(["2 von 4", "2 von 2", "1 von 1"]);
      await expect(page.locator(".play")).toContainText("Aktiv");
      await expect(page.locator(".duration")).toHaveText(
        resume ? "1 Std. 00 Min." : "0 Std. 00 Min.",
      );
      await expect(page.locator(".play time").last()).toHaveAttribute(
        "datetime",
        new Date(start + (resume ? 1.25 : 0) * hour).toISOString(),
      );
      if (resume)
        expect(sql("SELECT operation FROM app.play_sessions")).toBe(operation);
      expect(timeline()).toBe(resume ? "1|2|1|2" : "1|0|1|2");
      expect(
        sql(`SELECT starting_state #>> '{character,slotBalances,0,remaining}',c.revision-o.revision
      FROM app.play_sessions p JOIN app.characters c ON c.id=p.character_id JOIN app.original_slots o ON o.id=c.id`),
      ).toBe("3|1");
    },
  );
  test(
    "rejects a stale last slot without a " + name,
    async ({ page }, info) => {
      await prepare(page, resume, 1);
      sql(
        "UPDATE app.characters SET data=jsonb_set(data,'{slotBalances,0,remaining}','0'), revision=revision+1",
      );
      const result = page.waitForResponse("**/api/play");
      await combined(page, resume).click();
      expect((await result).status()).toBe(409);
      await expect(counts(page).first()).toHaveText("0 von 4");
      await expect(slots(page)).toContainText("Kein Platz mehr übrig");
      await expect(slots(page)).toContainText("1 → 0");
      await expect(slots(page).getByText("Verwerfen")).toBeVisible();
      await slots(page).screenshot({
        path: info.outputPath(name + "-rejected.png"),
      });
      expect(timeline()).toBe(resume ? "1|1|0|0" : "0|0|0|0");
      await page.reload();
      await expect(slots(page)).toContainText("1 → 0");
      await expect(
        page.getByRole("button", {
          name: resume ? "Fortsetzen" : "Spielabend starten",
          exact: true,
        }),
      ).toBeEnabled();
      if (resume) {
        const session = (await (await page.request.get("/api/session")).json())
          .signOutId;
        const read = await page.request.get("/api/character", {
          headers: { "X-Mira-Session": session },
        });
        expect(read.headers()["x-mira-last-activity"]).toBe(
          new Date(start).toISOString(),
        );
      }
    },
  );
  test(
    "rolls back a combined " + name + " before retrying the same action",
    async ({ page }) => {
      await prepare(page, resume);
      sql(`CREATE FUNCTION app.spend_probe() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'rollback'; END $$;
      CREATE TRIGGER spend_probe AFTER INSERT ON app.slot_spends FOR EACH ROW EXECUTE FUNCTION app.spend_probe()`);
      const result = page.waitForResponse("**/api/play");
      await combined(page, resume).click();
      const failure = await result;
      expect(failure.status()).toBe(503);
      expect(timeline()).toBe(resume ? "1|1|0|3" : "0|0|0|3");
      sql("DROP TRIGGER spend_probe ON app.slot_spends");
      const retry = await page.waitForResponse(
        (r) =>
          r.request().headers()["x-mira-request"] === "spend-slot" &&
          r.status() === 204,
      );
      expect(retry.request().postData()).toBe(failure.request().postData());
      expect(timeline()).toBe(resume ? "1|2|1|2" : "1|0|1|2");
    },
  );
}

test("spends shared and pact ranks independently and records activity", async ({
  page,
  browser,
}, info) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await open(page);
  at(1);
  await choose(page, 1).focus();
  await page.keyboard.down("Enter");
  await expect(confirm(page)).toBeFocused();
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(confirm(page)).toBeFocused();
  expect(spent()).toBe("0");
  await slots(page).getByRole("button", { name: "Verwerfen" }).tap();
  await choose(page, 1).tap();
  await expect(confirm(page)).toBeFocused();
  await expect(slots(page)).toContainText("Danach übrig: 1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await slots(page).screenshot({ path: info.outputPath("spend-de.png") });
  await confirm(page).press("Enter");
  await expect(counts(page)).toHaveText(["4 von 4", "1 von 2", "1 von 1"]);
  await expect(page.locator(".play time").last()).toHaveAttribute(
    "datetime",
    new Date(start + hour).toISOString(),
  );
  const other = await browser.newPage({ locale: "de-DE" });
  await open(other, false);
  await expect(counts(other)).toHaveText(["4 von 4", "1 von 2", "1 von 1"]);
  await choose(other, 2).click();
  await confirm(other).click();
  await expect(counts(other)).toHaveText(["4 von 4", "1 von 2", "0 von 1"]);
  await page.reload();
  await expect(counts(page)).toHaveText(["4 von 4", "1 von 2", "0 von 1"]);
  await page.getByRole("button", { name: "English" }).tap();
  await page.getByRole("switch").tap();
  await page.setViewportSize({ width: 1280, height: 840 });
  await slots(page).screenshot({ path: info.outputPath("spend-en.png") });
  expect(
    sql(
      "SELECT c.revision-o.revision,c.data-'slotBalances'=o.data-'slotBalances' FROM app.characters c JOIN app.original_slots o USING(id)",
    ),
  ).toBe("2|t");
  expect(spent()).toBe("2");
  await other.close();
});

test("does not turn a competing resume into a second active spend", async ({
  page,
  browser,
}) => {
  await prepare(page, true);
  const peer = await browser.newPage({ locale: "de-DE" });
  await open(peer, false);
  await choose(peer, 2).click();
  waitForBoth("play_transitions");
  const both = [page, peer];
  const replies = Promise.all(
    both.map((p) => p.waitForResponse("**/api/play")),
  );
  await Promise.all(both.map((p) => combined(p, true).click()));
  const codes = (await replies).map((r) => r.status());
  expect(codes.slice().sort()).toEqual([204, 409]);
  const loser = codes[0] === 409 ? page : peer;
  await expect(slots(loser)).toContainText("Stand geändert");
  await expect(counts(loser)).toHaveText(
    codes[0] === 204
      ? ["2 von 4", "2 von 2", "1 von 1"]
      : ["3 von 4", "2 von 2", "0 von 1"],
  );
  expect(timeline()).toBe(codes[0] === 204 ? "1|2|1|2" : "1|2|1|3");
  await peer.close();
});

test("arbitrates two last-slot claims with no substitution", async ({
  page,
  browser,
}, info) => {
  sql(
    "UPDATE app.characters SET data=jsonb_set(data,'{slotBalances,0,remaining}','1')",
  );
  await open(page);
  const other = await browser.newPage({ locale: "de-DE" });
  await open(other, false);
  const both = [page, other];
  await Promise.all(both.map((p) => choose(p).click()));
  waitForBoth("slot_spends");
  const replies = Promise.all(
    both.map((p) => p.waitForResponse("**/api/play")),
  );
  await Promise.all(both.map((p) => confirm(p).click()));
  const codes = (await replies).map((r) => r.status());
  expect(codes.slice().sort()).toEqual([204, 409]);
  for (const p of both)
    await expect(counts(p)).toHaveText(["0 von 4", "2 von 2", "1 von 1"]);
  const loser = codes[0] === 409 ? page : other;
  await expect(slots(loser)).toContainText("Stand geändert");
  await expect(slots(loser)).toContainText("Kein Platz mehr übrig");
  await slots(loser).screenshot({ path: info.outputPath("conflict.png") });
  expect(spent()).toBe("1");
  await other.close();
});
test("rejects foreign pools, unknown amounts and spending outside the active interval", async ({
  page,
}) => {
  sql("UPDATE app.characters SET data=data #- '{slotBalances,1}'");
  await open(page);
  await expect(counts(page).nth(1)).toHaveText("Unbekannt von 2");
  await expect(choose(page, 1)).toHaveCount(0);
  const session = (await (await page.request.get("/api/session")).json())
    .signOutId;
  const read = (
    await page.request.get("/api/character", {
      headers: { "X-Mira-Session": session },
    })
  ).headers();
  const post = (
    rank: number,
    pactSourceId?: string,
    target = read["x-mira-character"] ?? "",
  ) =>
    page.request.post("/api/play", {
      headers: {
        "X-Mira-Request": "spend-slot",
        "X-Mira-Start": read["x-mira-start"] ?? "",
        "X-Mira-Session": session,
        "X-Mira-Character": target,
        Origin: new URL(page.url()).origin,
      },
      data: {
        rank,
        pactSourceId,
        version: read["x-mira-slot-version"],
        remaining: rank === 1 ? 4 : 1,
        id: crypto.randomUUID(),
      },
    });
  expect((await post(2)).status()).toBe(409);
  expect((await post(2, "other")).status()).toBe(409);
  expect((await post(1, undefined, "a".repeat(64))).status()).toBe(404);
  await page.getByRole("button", { name: "Pausieren" }).click();
  await expect(page.getByRole("button", { name: "Fortsetzen" })).toBeEnabled();
  expect((await post(1)).status()).toBe(409);
  await page.getByRole("button", { name: "Fortsetzen" }).click();
  await expect(choose(page)).toBeEnabled();
  expect((await post(1)).status()).toBe(409);
  expect(spent()).toBe("0");
});

test("keeps a confirmed spend across a concurrent language correction and its retry", async ({
  page,
  browser,
}) => {
  const other = await browser.newPage({ locale: "de-DE" });
  await open(page);
  await open(other, false);
  const button = (name: string) =>
    other.getByRole("button", { name, exact: true });
  await button("Ausbildung und Sprachen").click();
  await button("Bestehendes nachtragen").click();
  await other
    .getByRole("combobox", { name: "Art", exact: true })
    .selectOption("language");
  await other.getByLabel("Bezeichnung").fill("Gnomisch");
  const save = button("Korrektur speichern");
  const pending = other.waitForEvent("request", (r) => r.method() === "PATCH");
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await other.route("**/api/character", async (route) => {
    if (route.request().method() === "PATCH") await wait;
    await route.continue();
  });
  const reply = other.waitForResponse((r) => r.request().method() === "PATCH");
  await save.click();
  await pending;
  try {
    await choose(page).click();
    await confirm(page).click();
    await expect(counts(page).first()).toHaveText("3 von 4");
  } finally {
    release();
  }
  expect((await reply).status()).toBe(409);
  expect(spent()).toBe("1");
  const version = () =>
    sql("SELECT revision,data-'training' FROM app.characters");
  const before = version();
  const session = (await (await other.request.get("/api/session")).json())
    .signOutId;
  const headers = (
    await other.request.get("/api/character", {
      headers: { "X-Mira-Session": session },
    })
  ).headers();
  const request = await pending;
  const data = {
    ...request.postDataJSON(),
    operation: crypto.randomUUID(),
    basis: headers["x-mira-basis"],
  };
  const retry = () =>
    other.request.patch("/api/character", {
      headers: {
        "X-Mira-Session": session,
        "X-Mira-Character": headers["x-mira-character"] ?? "",
        "X-Mira-Request": "correct-character",
        Origin: new URL(other.url()).origin,
      },
      data,
    });
  expect((await retry()).ok()).toBe(true);
  expect((await retry()).ok()).toBe(true);
  const [revision, stored] = before.split("|");
  expect(version()).toBe(String(Number(revision) + 1) + "|" + stored);
  expect(
    sql("SELECT data#>>'{training,entries,0,target}' FROM app.characters"),
  ).toBe("Gnomisch");
  await other.close();
});

test.describe("Midnight boundary", () => {
  test.use({ timezoneId: "UTC" });
  test("reconciles an unconfirmed action and finish with the original evening after restart", async ({
    page,
  }) => {
    at(6);
    await open(page);
    at(6.5);
    await page.getByRole("button", { name: "Pausieren" }).click();
    await expect(
      page.getByRole("button", { name: "Fortsetzen" }),
    ).toBeEnabled();
    at(7.25);
    await page.getByRole("button", { name: "Fortsetzen" }).click();
    await expect(choose(page)).toBeEnabled();
    at(7.5);
    const lose = async () => {
      await page.route(
        "**/api/play",
        async (route) => {
          expect((await route.fetch()).status()).toBe(204);
          await route.abort();
        },
        { times: 1 },
      );
    };
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await choose(page).click();
    await lose();
    const action = page.waitForRequest("**/api/play");
    await confirm(page).click();
    await expect(slots(page)).toContainText("Noch unbestätigt");
    await expect(button("Spielabend beenden")).toBeDisabled();
    await expect(counts(page).first()).toHaveText("3 von 4");
    await expect(button("Spielabend beenden")).toBeEnabled();
    at(8);
    await button("Spielabend beenden").click();
    const end = page.getByLabel("Ende ändern", { exact: true });
    await end.fill("2026-12-30T00:29");
    await expect(button("Ende bestätigen")).toBeDisabled();
    await end.fill("2026-12-30T01:00");
    await expect(page.getByText("1 Std. 15 Min.")).toBeVisible();
    await lose();
    const finish = page.waitForRequest("**/api/play");
    await button("Ende bestätigen").click();
    await expect(page.getByText(/Änderung unbestätigt/)).toBeVisible();
    await expect(page.getByText("Beendet · Gespeichert")).toBeVisible();
    await button("Spielabend starten").click();
    await expect(button("Pausieren")).toBeEnabled();
    const original = await action,
      headers = original.headers(),
      data = original.postDataJSON();
    const replay = (body: unknown, request = "spend-slot") =>
      page.request.post("/api/play", {
        headers: { ...headers, "x-mira-request": request },
        data: body,
      });
    expect((await replay(data, "check-slot")).status()).toBe(204);
    expect((await replay(data)).status()).toBe(204);
    expect((await replay({ ...data, remaining: 2 })).status()).toBe(409);
    expect(
      (
        await page.request.post("/api/play", {
          headers: (await finish).headers(),
        })
      ).status(),
    ).toBe(204);
    expect(timeline()).toBe("2|3|1|3");
    expect(
      sql(
        "SELECT ending_state#>>'{character,slotBalances,0,remaining}',played_ms FROM app.play_sessions WHERE number=1",
      ),
    ).toBe("3|4500000");
  });
});

for (const spendFirst of [true, false])
  test(
    "settles competing proposals at the same instant, spend first=" +
      spendFirst,
    async ({ page, browser }) => {
      await open(page);
      at(1);
      const peer = await browser.newPage({
        locale: "de-DE",
        timezoneId: "UTC",
      });
      await open(peer, false);
      const button = (name: string) =>
        peer.getByRole("button", { name, exact: true });
      await choose(page).click();
      await button("Spielabend beenden").click();
      await expect(peer.getByLabel("Ende ändern", { exact: true })).toHaveValue(
        "2026-12-29T18:00",
      );
      async function submit(target: Page, action: ReturnType<typeof confirm>) {
        const response = target.waitForResponse("**/api/play");
        await action.click();
        return (await response).status();
      }
      const spend = () => submit(page, confirm(page));
      const finish = () => submit(peer, button("Ende bestätigen"));
      if (spendFirst) {
        expect(await spend()).toBe(204);
        expect(await finish()).toBe(409);
        expect(timeline()).toBe("1|0|1|3");
        expect(await submit(peer, button("Abschluss wiederholen"))).toBe(204);
      } else {
        expect(await finish()).toBe(204);
        expect(await spend()).toBe(409);
      }
      await expect(peer.getByText("Beendet · Gespeichert")).toBeVisible();
      expect(timeline()).toBe(spendFirst ? "1|1|1|3" : "1|1|0|4");
      expect(
        sql(
          "SELECT ending_state#>>'{character,slotBalances,0,remaining}',played_ms FROM app.play_sessions",
        ),
      ).toBe(spendFirst ? "3|3600000" : "4|3600000");
      await peer.close();
    },
  );
