import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { parse, stringify } from "yaml";
import { originalCatalogue } from "./original-catalogue.fixture.ts";

const variant = "v-lantern-ward";

function workspace(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-duration-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const directory = join(cwd, "editorial");
  for (const name of ["durations", "sources.yaml"])
    cpSync(
      new URL("../../editorial/" + name, import.meta.url),
      join(directory, name),
      { recursive: true },
    );
  writeFileSync(
    join(directory, "variants.yaml"),
    stringify(originalCatalogue()),
  );
  const path = join(directory, "durations", variant + ".json");
  const sourceFile = join(directory, "sources.yaml");
  const [source] = parse(readFileSync(sourceFile, "utf8"));
  const run = (script: string, args: string[], input?: unknown) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(import.meta.dirname, script + ".ts"), ...args],
      { cwd, encoding: "utf8", input: JSON.stringify(input) },
    );
    return { status, stdout, stderr };
  };
  return {
    directory,
    source,
    save: () => writeFileSync(sourceFile, stringify([source])),
    saved: () => JSON.parse(readFileSync(path, "utf8")),
    replace: (value: unknown) => writeFileSync(path, JSON.stringify(value)),
    check: (...args: string[]) => run("check", args),
    read: (...args: string[]) => run("check", ["duration", variant, ...args]),
    review: (input: unknown) => run("review-duration", [variant], input),
    reopen: () => run("review-duration", [variant, "--reopen"]),
  };
}

test("reopens the corrected duration with its column, row and note in fresh processes", (t) => {
  const w = workspace(t);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(w.read(), first);
  const { status, fact, evidence, review } = JSON.parse(first.stdout);
  assert.equal(status, "confirmed");
  assert.deepEqual(fact, {
    amount: 3,
    unit: "round",
    signal: "steady-light",
    environment: "indoors",
  });
  assert.equal(review.occurrence, "o-ward-first");
  assert.equal(review.revision, "First printing");
  assert.equal(evidence.copy.publication, "Field Guide");
  assert.equal(evidence.copy.version, "1");
  assert.equal(evidence.copy.language, "en");
  assert.equal(evidence.permission.id, "record-duration");
  assert.equal(evidence.table.id, "progression");
  assert.equal(evidence.row.page, "9");
  assert.equal(evidence.row.cell, "r1c2");
  assert.equal(evidence.unit.locator, "Right column header");
  assert.equal(evidence.condition.locator, "First cell of first data row");
  assert.equal(evidence.footnote.locator, "First marker below table");
  for (const part of ["unit", "condition", "footnote"])
    assert.equal(evidence[part].qualifies, "r1c2");
  assert.equal(evidence.correction.id, "e1");
  assert.doesNotMatch(first.stdout, /3\*|Indoors only|Steady light/);
});

for (const missing of [false, true]) {
  test(
    "locates a " +
      (missing ? "missing" : "stale") +
      " duration behind the separate quality review",
    (t) => {
      const w = workspace(t);
      for (const name of ["duration-claim.yaml", "duration-review.yaml"])
        cpSync(
          new URL("../../editorial/" + name, import.meta.url),
          join(w.directory, name),
        );
      const read = () => w.check("duration-review", "indoor-timing");
      const initial = read();
      assert.equal(initial.status, 0, initial.stderr);
      const saved = w.saved();
      saved.fact.amount = 7139;
      if (missing) rmSync(join(w.directory, "durations", variant + ".json"));
      else w.replace(saved);
      for (const result of [read(), w.check()]) {
        assert.equal(result.status, 1);
        assert.equal(result.stdout, "");
        assert.match(
          result.stderr,
          /duration-review\.yaml: .*durations\/v-lantern-ward\.json: /,
        );
        assert.match(
          result.stderr,
          missing ? /missing duration evidence/ : /duration\.basis/,
        );
        assert.doesNotMatch(result.stderr, /7139/);
      }
    },
  );
}

test("rejects a translation as the governing occurrence before checking its table", (t) => {
  const w = workspace(t);
  cpSync(
    new URL("../../editorial/variants.yaml", import.meta.url),
    join(w.directory, "variants.yaml"),
  );
  const { fact, review } = w.saved();
  const result = w.review({
    fact,
    review: { ...review, occurrence: "o-ward-german", ref: "D3" },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /review.occurrence/);
  assert.equal(w.saved().review.occurrence, "o-ward-first");
});

test("withholds the value outside the reviewed circumstances", (t) => {
  const w = workspace(t);
  for (const args of [
    ["steady-light", "outdoors"],
    ["steady-light"],
    ["unknown", "indoors"],
  ]) {
    const result = w.read(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /circumstances/);
  }
  assert.equal(w.read("steady-light", "indoors").status, 0);
});

for (const [label, change, reason] of [
  ["missing unit", (d) => delete d.fact.unit, /fact.unit/],
  ["detached note", (d) => delete d.fact.environment, /fact.environment/],
  ["missing row condition", (d) => delete d.fact.signal, /fact.signal/],
  ["missing comparison", (d) => delete d.review.ref, /review.ref/],
  [
    "different revision",
    (d) => (d.review.revision = "Later printing"),
    /review.revision/,
  ],
  [
    "different occurrence",
    (d) => (d.review.occurrence = "other"),
    /review.occurrence/,
  ],
  [
    "wrong correction",
    (d) => (d.review.correction = "faq"),
    /review.correction/,
  ],
  ["different value", (d) => (d.fact.amount = 7139), /basis/],
  ["changed note", (d) => (d.fact.environment = "outdoors"), /basis/],
  [
    "unverified transcription",
    (d) => (d.review.wordingRef = "unverified"),
    /verified wording/,
  ],
] as const satisfies readonly [
  string,
  (d: ReturnType<typeof parse>) => unknown,
  RegExp,
][]) {
  test(
    "locates the problem with " + label + " without printing the fact",
    (t) => {
      const w = workspace(t);
      const saved = w.saved();
      change(saved);
      w.replace(saved);
      const result = w.read();
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /durations\/v-lantern-ward.json/);
      assert.match(result.stderr, reason);
      assert.doesNotMatch(result.stderr, /7139|indoors|outdoors/);
    },
  );
}

test("blocks both capture and disclosure with inventory and identity alone", (t) => {
  const w = workspace(t);
  const { fact, review } = w.saved();
  w.source.decisions = w.source.decisions.filter(
    (d: { use: string }) => d.use !== "duration",
  );
  w.save();
  assert.equal(w.check("variant", variant).status, 0);
  for (const result of [
    w.read(),
    w.check(),
    w.review({ fact: { ...fact, amount: 7139 }, review }),
  ]) {
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(
      result.stderr,
      /guide-v1-en-lantern.*p. 9.*progression\/r1c2.*duration permission open/,
    );
    assert.doesNotMatch(result.stderr, /7139|round|indoors/);
  }
  assert.equal(w.saved().fact.amount, 3);
});

test("withdraws the stored value and requires a fresh comparison after permission returns", (t) => {
  const w = workspace(t);
  const { fact, review } = w.saved();
  w.source.decisions.push({
    id: "withdrawn",
    use: "duration",
    supersedes: "record-duration",
    result: "excluded",
    reason: "PRIVATE SENTINEL",
  });
  w.save();
  assert.match(w.read().stderr, /duration permission excluded/);
  const reopened = w.reopen();
  assert.equal(reopened.status, 0, reopened.stderr);
  const gap = w.saved();
  assert.doesNotMatch(JSON.stringify(gap), /amount|round|indoors|steady-light/);
  assert.equal(w.check().status, 0);
  for (const result of [w.read(), w.review({ fact, review })]) {
    assert.equal(result.status, 1);
    assert.match(result.stderr, /p. 9.*duration permission excluded/);
    assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL|round|indoors/);
    assert.equal(result.stdout, "");
  }
  assert.deepEqual(w.saved(), gap);
  w.source.decisions.push({
    id: "restored",
    use: "duration",
    supersedes: "withdrawn",
    termsRef: "duration-notice",
    result: "usable",
    reason: "Restored",
  });
  w.save();
  assert.match(w.read().stderr, /repeat comparison/);
  assert.match(w.review({ fact, review }).stderr, /review.decision/);
  review.decision = "restored";
  assert.match(w.review({ fact, review }).stderr, /fresh/);
  review.ref = "D3";
  const renewed = w.review({ fact, review });
  assert.equal(renewed.status, 0, renewed.stderr);
  assert.deepEqual(JSON.parse(w.read().stdout).fact, fact);
  assert.equal(w.check().status, 0);
});

test("rejects a permission for a different cell", (t) => {
  const w = workspace(t);
  w.source.terms.find((term: { use: string }) => term.use === "duration").cell =
    "r1c1";
  w.save();
  assert.match(w.read().stderr, /outside the assessed cell/);
});

for (const kind of ["unit", "footnote"]) {
  test(
    "rejects a missing inventory " + kind + " even after assignment renewal",
    (t) => {
      const w = workspace(t);
      const { inventory } = w.source;
      for (const list of [inventory.entries, inventory.comparison.examined]) {
        list.splice(
          list.findIndex((e: { kind: string }) => e.kind === kind),
          1,
        );
      }
      w.save();
      const identity = w.check("identity", "guide-v1-en-lantern", "ward");
      assert.equal(identity.status, 0, identity.stderr);
      const path = join(w.directory, "variants.yaml");
      const catalogue = parse(readFileSync(path, "utf8"));
      catalogue.occurrences[0].comparison.basis = JSON.parse(
        identity.stdout,
      ).basis;
      writeFileSync(path, stringify(catalogue));
      const result = w.read();
      assert.equal(result.stdout, "");
      assert.match(result.stderr, new RegExp("r1c2.*attached " + kind));
    },
  );
}

test("rechecks a changed value without duplicating the claim or changing the assignment", (t) => {
  const w = workspace(t);
  const original = w.check("variant", variant);
  const saved = w.saved();
  saved.fact.amount = 4;
  w.replace(saved);
  assert.match(w.check().stderr, /basis/);
  assert.deepEqual(w.check("variant", variant), original);
  const { fact, review } = saved;
  assert.match(w.review({ fact, review }).stderr, /fresh/);
  const renewed = w.review({
    fact,
    review: { ...review, ref: "D4, simulated revised observation" },
  });
  assert.equal(renewed.status, 0, renewed.stderr);
  assert.equal(JSON.parse(w.read().stdout).fact.amount, 4);
  assert.deepEqual(w.read(), w.read());
});

test("rejects a padded comparison reference after reopening", (t) => {
  const w = workspace(t);
  const { fact, review } = w.saved();
  assert.equal(w.reopen().status, 0);
  assert.match(
    w.review({ fact, review: { ...review, ref: " " + review.ref + " " } })
      .stderr,
    /fresh/,
  );
});

test("rejects a past comparison even after an intervening review and withdrawal", (t) => {
  const w = workspace(t);
  const { fact, review } = w.saved();
  assert.equal(
    w.review({ fact: { ...fact, amount: 4 }, review: { ...review, ref: "D3" } })
      .status,
    0,
  );
  assert.equal(w.reopen().status, 0);
  assert.match(w.review({ fact, review }).stderr, /fresh/);
  assert.match(w.read().stderr, /repeat comparison/);
});

test("checks withdrawal during input before saving a comparison", (t) => {
  const w = workspace(t);
  const { fact, review } = w.saved();
  assert.equal(w.reopen().status, 0);
  const gap = w.saved();
  w.source.decisions.push({
    id: "withdrawn",
    use: "duration",
    supersedes: "record-duration",
    result: "excluded",
    reason: "Withdrawn",
  });
  const script = new URL("./review-duration.ts", import.meta.url);
  // Change the real notice exactly as the last input arrives, without a timer.
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import {recordDuration} from "${script.href}";
    import {readFileSync,writeFileSync} from "node:fs";
    const {source,input}=JSON.parse(readFileSync(0,"utf8"));
    const error=recordDuration(["v-lantern-ward"],()=>{
      writeFileSync("editorial/sources.yaml",source);
      return JSON.stringify(input);
    });
    if(error)console.error(error);
  `,
    ],
    {
      cwd: join(w.directory, ".."),
      encoding: "utf8",
      input: JSON.stringify({
        source: stringify([w.source]),
        input: { fact, review: { ...review, ref: "D3" } },
      }),
    },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /duration permission excluded/);
  assert.deepEqual(w.saved(), gap);
});
