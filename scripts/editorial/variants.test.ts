import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { parse, stringify } from "yaml";
import { assess } from "./assessment.ts";
import { checkVariants } from "./variants.ts";

const scope = "guide-v1-en-lantern";
const variant = "v-lantern-ward";
const assignment = ["assignment", scope, "ward"];

function fixture(name: string) {
  return readFileSync(
    new URL("../../editorial/" + name + ".yaml", import.meta.url),
    "utf8",
  );
}

function workspace(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-variant-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, "editorial"));
  const save = (name: string, input: string) =>
    writeFileSync(join(cwd, "editorial", name + ".yaml"), input);
  save("sources", fixture("sources"));
  const run = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(import.meta.dirname, "check.ts"), ...args],
      { cwd, encoding: "utf8" },
    );
    return { status, stdout, stderr };
  };
  return { save, run, directory: join(cwd, "editorial") };
}

test("reopens one corrected original from its inventory item and variant", (t) => {
  const { save, run } = workspace(t);
  save("variants", fixture("variants"));
  const first = run(...assignment);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(run("variant", variant), first);
  const result = JSON.parse(first.stdout);
  assert.equal(result.concept.id, "c-lantern-ward");
  assert.equal(result.variant.id, variant);
  assert.equal(result.variant.rulesEdition, "2024");
  assert.equal(result.occurrences.length, 1);
  const [{ id, evidence, comparison }] = result.occurrences;
  assert.equal(id, "o-ward-first");
  assert.equal(evidence.origin, scope);
  assert.equal(evidence.chapter.locator, "Chapter 2");
  assert.equal(evidence.item.id, "ward");
  assert.equal(evidence.item.page, "8");
  assert.equal(evidence.item.pageTo, "9");
  assert.equal(evidence.item.endBefore, "Next spell on page 9");
  assert.equal(evidence.copy.revision, "First printing");
  assert.equal(evidence.source.published, "2025-03-14");
  assert.deepEqual(comparison.corrections, ["e1"]);
  assert.equal(evidence.correctionLocations[0].entry.kind, "table");
  assert.equal(evidence.correctionLocations[0].page, "9");
  assert.match(comparison.reason, /same spell/);
  assert.match(comparison.meaning, /rain/i);
  assert.equal(run().status, 0);
  assert.deepEqual(run(...assignment), first);
});

test("preserves identities and locations across renamed labels and reordered records", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  const sources = parse(fixture("sources"));
  const spell = sources[0];
  records.variants[0].label = "Ward, Lantern";
  spell.inventory.entries[1].label = "First option";
  spell.inventory.entries.reverse();
  spell.evidence.reverse();
  spell.excerptParts.reverse();
  save("sources", stringify(sources.reverse()));
  save("variants", stringify(records));
  const result = run("variant", variant);
  assert.equal(result.status, 0, result.stderr);
  const reopened = JSON.parse(result.stdout);
  assert.equal(reopened.variant.label, "Ward, Lantern");
  assert.equal(reopened.occurrences.length, 1);
  assert.equal(
    reopened.occurrences[0].evidence.item.locator,
    "First spell in left column",
  );
  assert.deepEqual(run(...assignment), result);
  for (const item of ["scaling", "light", "beacon"]) {
    const failure = run("assignment", scope, item);
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, "");
  }
});

test("locates conflicting variants even with a second occurrence ID and reopens after repair", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  records.variants.push({ ...records.variants[0], id: "second" });
  records.occurrences.push({
    ...structuredClone(records.occurrences[0]),
    id: "duplicate",
    variant: "second",
  });
  save("variants", stringify(records));
  const failure = run();
  assert.equal(failure.status, 1);
  assert.equal(failure.stdout, "");
  assert.match(failure.stderr, /occurrences\[1\].*conflict.*occurrences\[0\]/);
  assert.deepEqual(run(...assignment), failure);
  save("variants", fixture("variants"));
  assert.equal(JSON.parse(run(...assignment).stdout).occurrences.length, 1);
});

test("withholds the saved link after a changed correction and locates the comparison without exposing text", (t) => {
  const { save, run } = workspace(t);
  const sources = parse(fixture("sources"));
  sources[0].evidence[0].contribution = "PRIVATE SENTINEL";
  save("variants", fixture("variants"));
  save("sources", stringify(sources));
  const failure = run("variant", variant);
  assert.equal(failure.status, 1);
  assert.equal(failure.stdout, "");
  assert.match(
    failure.stderr,
    /variants.yaml:occurrences\[0\].*guide-v1-en-lantern.*comparison.basis/,
  );
  assert.doesNotMatch(failure.stderr, /PRIVATE SENTINEL/);
  assert.deepEqual(run(), failure);
  save("sources", fixture("sources"));
  assert.equal(run("variant", variant).status, 0);
});

for (const [label, mutate, reason] of [
  ["missing identity", (v) => delete v.concepts[0].id, /concepts\[0\].id/],
  [
    "duplicate identity",
    (v) => v.variants.push({ ...v.variants[0] }),
    /variants\[1\].id: duplicate/,
  ],
  [
    "broken concept",
    (v) => (v.variants[0].concept = "missing"),
    /variants\[0\].concept/,
  ],
  [
    "broken variant",
    (v) => (v.occurrences[0].variant = "missing"),
    /occurrences\[0\].variant/,
  ],
  [
    "incompatible kind",
    (v) => (v.variants[0].kind = "item"),
    /variants\[0\].kind/,
  ],
  [
    "different edition",
    (v) => (v.variants[0].rulesEdition = "2014"),
    /occurrences\[0\].*different rules edition/,
  ],
  [
    "foreign scope",
    (v) => (v.occurrences[0].scope = "guide-v1-de-lantern"),
    /occurrences\[0\].scope/,
  ],
  [
    "dependent part",
    (v) => (v.occurrences[0].item = "scaling"),
    /expected the bounded spell/,
  ],
  [
    "missing comparison",
    (v) => delete v.occurrences[0].comparison,
    /comparison: expected a record/,
  ],
  [
    "missing finding",
    (v) => delete v.occurrences[0].comparison.meaning,
    /comparison.meaning/,
  ],
  [
    "missing explanation",
    (v) => delete v.occurrences[0].comparison.reason,
    /comparison.reason/,
  ],
  [
    "uncorrected original",
    (v) => (v.occurrences[0].comparison.corrections = []),
    /comparison.corrections/,
  ],
  [
    "different printing",
    (v) => (v.occurrences[0].comparison.copyRef = "copy 18"),
    /comparison.copyRef/,
  ],
  [
    "unverified text",
    (v) => (v.occurrences[0].comparison.wordingRef = "draft"),
    /verified wording/,
  ],
  [
    "inventory alone",
    (v) => (v.occurrences[0].comparison.decision = "record-structure"),
    /comparison.decision/,
  ],
] as const satisfies readonly [
  string,
  (data: ReturnType<typeof parse>) => unknown,
  RegExp,
][]) {
  test("locates " + label + " and accepts the repaired assignment", () => {
    const { reports } = assess(parse(fixture("sources")));
    const saved = () => ({ drafts: [], reviews: new Map(), findings: [] });
    const input = parse(fixture("variants"));
    const broken = structuredClone(input);
    mutate(broken);
    const invalid = checkVariants(broken, reports, saved);
    assert.deepEqual(invalid.variants, []);
    assert.match(invalid.findings.join("\n"), reason);
    const repaired = checkVariants(input, reports, saved);
    assert.deepEqual(repaired.findings, []);
    assert.equal(repaired.variants.length, 1);
    assert.equal(repaired.variants[0].occurrences.length, 1);
  });
}

test("requires a current identity permission independently of inventory and storage", (t) => {
  const { run, save } = workspace(t);
  save("variants", fixture("variants"));
  const [source] = parse(fixture("sources"));
  const decision = source.decisions.pop();
  assert.equal(decision.id, "identify-spell");
  save("sources", stringify([source]));
  assert.match(run(...assignment).stderr, /identity permission open/);
  source.decisions.push(decision, {
    id: "withdrawn",
    use: "identity",
    supersedes: decision.id,
    result: "excluded",
    reason: "Withdrawn",
  });
  save("sources", stringify([source]));
  assert.equal(run("inventory", scope).status, 0);
  const withheld = run("variant", variant);
  assert.match(withheld.stderr, /identity permission excluded/);
  assert.equal(withheld.stdout, "");
  source.decisions.push({
    ...decision,
    id: "renewed",
    supersedes: "withdrawn",
  });
  save("sources", stringify([source]));
  assert.match(run(...assignment).stderr, /comparison.decision/);
});

for (const part of ["start", "ward", "position", "end"]) {
  test(
    "withholds the previous assignment for an ambiguous boundary at " + part,
    () => {
      const [source] = parse(fixture("sources"));
      const review = source.inventory.comparison;
      review.result = "open";
      if (part === "position") review.examined.splice(1, 1);
      review.gaps = [
        {
          part,
          status: "ambiguous",
          locator: "p. 8–9",
          reason: "Uncertain boundary",
        },
      ];
      const { reports, findings } = assess([source]);
      assert.deepEqual(findings, []);
      const result = checkVariants(parse(fixture("variants")), reports, () =>
        assert.fail(),
      );
      assert.match(result.findings.join("\n"), /unresolved inventory/);
      assert.deepEqual(result.variants, []);
    },
  );
}

for (const kind of ["row", "footnote"]) {
  test("rejects a correction with a mismatched " + kind + " cell", (t) => {
    const { run, save } = workspace(t);
    const [source] = parse(fixture("sources"));
    const { page, ...entry } = source.inventory.entries.find(
      (part: { kind: string }) => part.kind === kind,
    );
    delete source.excerptParts[2].correction;
    const part = source.excerptParts[3];
    part.correction = "e1";
    part.entry = entry;
    part.page = page;
    save("sources", stringify([source]));
    assert.equal(run("identity", scope, "ward").status, 0);
    entry[kind === "row" ? "cell" : "qualifies"] = "r9c9";
    save("sources", stringify([source]));
    const result = run("identity", scope, "ward");
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /correction outside inventory position/);
  });
}

for (const part of ["progression", "position", "scaling"]) {
  test(
    "checks the correction against an open inventory gap at " + part,
    (t) => {
      const { run, save } = workspace(t);
      const [source] = parse(fixture("sources"));
      const review = source.inventory.comparison;
      review.result = "open";
      review.gaps = [
        {
          part,
          status: "ambiguous",
          locator: "p. 9",
          reason: "Check location",
        },
      ];
      if (part === "position") review.examined.splice(4, 1);
      if (part === "scaling") review.examined.splice(3, 1);
      save("sources", stringify([source]));
      const result = run("identity", scope, "ward");
      if (part === "scaling") assert.equal(result.status, 0, result.stderr);
      else {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /unresolved inventory correction/);
      }
    },
  );
}

test("rejects a correction target outside the inventory even before assigning a variant", (t) => {
  const { run, save } = workspace(t);
  const [source] = parse(fixture("sources"));
  source.excerptParts[2].entry.locator = "PRIVATE SENTINEL";
  save("sources", stringify([source]));
  const result = run("identity", scope, "ward");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /correction outside inventory position/);
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL/);
});

test("requires a fresh comparison after moving an erratum to another position", () => {
  const [source] = parse(fixture("sources"));
  delete source.excerptParts[2].correction;
  source.excerptParts[0].correction = "e1";
  const { reports, findings } = assess([source]);
  assert.deepEqual(findings, []);
  const result = checkVariants(parse(fixture("variants")), reports, () =>
    assert.fail(),
  );
  assert.match(result.findings.join("\n"), /comparison.basis/);
  assert.deepEqual(result.variants, []);
});

test("locates unreadable draft files when a comparison cites wording", (t) => {
  const { save, run, directory } = workspace(t);
  const records = parse(fixture("variants"));
  records.occurrences[0].comparison.wordingRef = "W1";
  save("variants", stringify(records));
  mkdirSync(join(directory, "drafts"));
  writeFileSync(
    join(directory, "drafts", scope + ".opening.json"),
    "PRIVATE SENTINEL",
  );
  for (const failure of [run(), run(...assignment)]) {
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, "");
    assert.match(
      failure.stderr,
      /editorial\/drafts.*guide-v1-en-lantern.opening.json: cannot read draft JSON/,
    );
    assert.doesNotMatch(failure.stderr, /PRIVATE SENTINEL/);
  }
});
