import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { parse, stringify } from "yaml";

const ward = "v-lantern-ward";

function workspace(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-requirements-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const directory = join(cwd, "editorial");
  cpSync(new URL("../../editorial/", import.meta.url), directory, {
    recursive: true,
  });
  const check = (...args: string[]) =>
    spawnSync(
      process.execPath,
      [join(import.meta.dirname, "check.ts"), ...args],
      { cwd, encoding: "utf8" },
    );
  return {
    check,
    read: (id = ward) => check("requirements", id),
    load: (name = "requirements") =>
      parse(readFileSync(join(directory, name + ".yaml"), "utf8")),
    save: (value: unknown, name = "requirements") =>
      writeFileSync(
        join(directory, name + ".yaml"),
        stringify(value, { aliasDuplicateObjects: false }),
      ),
  };
}

test("reopens the separate count, willingness and distance against the corrected original", (t) => {
  const w = workspace(t);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(w.read().stdout, first.stdout);
  const { targets, evidence } = JSON.parse(first.stdout);
  assert.deepEqual(targets.count.value, { comparison: "up-to", amount: 2 });
  assert.deepEqual(targets.restriction.value, "willing");
  assert.deepEqual(targets.distance.value, {
    comparison: "up-to",
    amount: 30,
    unit: "ft",
  });
  assert.equal(targets.count.position.page, "8");
  assert.equal(targets.count.qualification.position.page, "9");
  assert.equal(targets.count.qualification.slotLevelFrom, 3);
  assert.equal(targets.restriction.qualification, undefined);
  assert.equal(targets.distance.qualification, undefined);
  assert.equal(evidence.origin, "guide-v1-en-lantern");
  assert.equal(evidence.permission.id, "record-requirements");
  assert.equal(evidence.copy.revision, "First printing");
  assert.deepEqual(evidence.corrections, ["e1"]);
});

test("keeps the threshold with the lens and distinguishes silence from two independent sources", (t) => {
  const w = workspace(t);
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const { components } = JSON.parse(result.stdout);
  assert.equal(components.verbal.value, "required");
  assert.equal(components.somatic.value, "explicitly-absent");
  const lens = components.materials.lens;
  assert.deepEqual(lens.quantity.value, {
    comparison: "exactly",
    amount: 1,
    unit: "piece",
  });
  assert.deepEqual(lens.minimum.value, {
    comparison: "at-least",
    amount: 7,
    currency: "GP",
  });
  assert.equal(lens.consumption.status, "silent");
  assert.equal(lens.consumption.value, undefined);
  assert.equal(lens.clarification.source.kind, "official-clarification");
  assert.equal(lens.conclusion.source.kind, "editorial-conclusion");
  assert.notEqual(lens.conclusion.source.ref, lens.clarification.source.ref);
  assert.equal(lens.clarification.value, "not-consumed");
  assert.equal(lens.conclusion.value, "not-consumed");
});

test("keeps consumed star sand visible with a documented gap in its minimum", (t) => {
  const w = workspace(t);
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const { components, status } = JSON.parse(result.stdout);
  assert.equal(status, "incomplete");
  const sand = components.materials["star-sand"];
  assert.equal(sand.status, "incomplete");
  assert.equal(sand.consumption.value, "consumed");
  assert.equal(sand.minimum.status, "unknown");
  assert.match(sand.minimum.reason, /illegible/);
  assert.match(sand.minimum.needed, /copy 17/);
  assert.equal(sand.minimum.value, undefined);
  assert.equal(sand.quantity.value.unit, "pinch");
});

test("rechecks an explicit absence of a minimum without introducing a price or waiving consumption", (t) => {
  const w = workspace(t);
  const saved = w.load();
  const sand = saved[0].components.materials["star-sand"];
  sand.minimum = {
    ref: "R16, clear original explicitly rules out a minimum",
    order: 1,
    statement: "no-minimum",
    basis: "pending",
  };
  w.save(saved);
  const changed = w.read();
  assert.equal(changed.status, 1);
  assert.match(changed.stderr, /star-sand.minimum.basis/);
  sand.minimum.basis = changed.stderr.match(
    /minimum\.basis: .* ([a-f0-9]{64})/,
  )?.[1];
  w.save(saved);
  const reviewed = w.read();
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const result = JSON.parse(reviewed.stdout).components.materials["star-sand"];
  assert.equal(result.status, "complete");
  assert.equal(result.minimum.status, "absent");
  assert.equal(result.minimum.value, undefined);
  assert.equal(result.consumption.value, "consumed");
});

test("reopens a different spell with explicitly no material and inapplicable expenditure and minimum", (t) => {
  const w = workspace(t);
  const other = w.read("v-harbour-signal");
  assert.equal(other.status, 0, other.stderr);
  const { components, status, evidence } = JSON.parse(other.stdout);
  assert.equal(evidence.origin, "harbour-v1-en-signal");
  assert.equal(status, "complete");
  assert.equal(components.material.status, "absent");
  assert.deepEqual(components.minimum, { status: "inapplicable" });
  assert.deepEqual(components.consumption, { status: "inapplicable" });
  assert.equal(components.materials, undefined);
});

test("withholds just the changed clarification until it is compared again", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const faq = sources[0].evidence.find(
    (e: { id: string }) => e.id === "lens-faq",
  );
  faq.ref = "Revised publisher FAQ item 14";
  w.save(sources, "sources");
  const changed = w.read();
  assert.equal(changed.status, 1);
  assert.match(changed.stderr, /guide-v1-en-lantern.*lens.clarification.basis/);
  const { components, targets } = JSON.parse(changed.stdout);
  assert.deepEqual(components.materials.lens.clarification, {
    status: "unverified",
  });
  assert.equal(components.materials.lens.conclusion.status, "confirmed");
  assert.equal(targets.count.value.amount, 2);
  assert.equal(components.materials.lens.minimum.value.amount, 7);
  const records = w.load();
  const note = records[0].components.materials.lens.clarification;
  note.ref = "R17, revised clarification compared with original";
  w.save(records);
  const digest = w
    .read()
    .stderr.match(/clarification\.basis: .* ([a-f0-9]{64})/)?.[1];
  assert.ok(digest);
  note.basis = digest;
  w.save(records);
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    JSON.parse(result.stdout).components.materials.lens.clarification.source
      .ref,
    faq.ref,
  );
  assert.equal(w.check().status, 0);
});

test("keeps explicit expenditure when a foreign clarification cannot apply", (t) => {
  const w = workspace(t);
  const saved = w.load();
  const materials = saved[0].components.materials;
  materials["star-sand"].clarification = materials.lens.clarification;
  w.save(saved);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /guide-v1-en-lantern.*star-sand.clarification.evidence/,
  );
  assert.doesNotMatch(result.stderr, /incompatible consumption/);
  const sand = JSON.parse(result.stdout).components.materials["star-sand"];
  assert.equal(sand.consumption.value, "consumed");
  assert.deepEqual(sand.clarification, { status: "unverified" });
  assert.equal(sand.minimum.status, "unknown");
});

test("reports a non-text comparison at its location without coercion", (t) => {
  const w = workspace(t);
  const saved = w.load();
  saved[0].targets.count.value.comparison = { toString: "PRIVATE SENTINEL" };
  w.save(saved);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /guide-v1-en-lantern.*count.value.comparison/);
  assert.doesNotMatch(result.stderr, /TypeError|PRIVATE SENTINEL/);
  assert.equal(JSON.parse(result.stdout).targets.distance.value.amount, 30);
});

test("rejects contradictory consumption reports even before issuing a comparison digest", (t) => {
  const w = workspace(t);
  const records = w.load();
  const lens = records[0].components.materials.lens;
  lens.conclusion.value = "consumed";
  lens.conclusion.basis = "pending";
  w.save(records);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /lens.*incompatible consumption/);
  assert.doesNotMatch(result.stderr, /repeat comparison/);
});

test("withdraws requirements independently of identity, inventory and duration", (t) => {
  const w = workspace(t);
  const records = w.load("sources");
  records[0].decisions.push({
    id: "withdraw",
    supersedes: "record-requirements",
    use: "requirements",
    result: "excluded",
    reason: "PRIVATE SENTINEL",
  });
  w.save(records, "sources");
  for (const result of [w.read(), w.check()]) {
    assert.equal(result.status, 1);
    assert.match(result.stderr, /guide-v1-en-lantern.*permission excluded/);
    assert.equal(result.stdout, "");
    assert.doesNotMatch(
      result.stderr,
      /PRIVATE SENTINEL|lens|star-sand|willing/,
    );
  }
  assert.equal(w.check("duration", ward).status, 0);
  assert.equal(w.read("v-harbour-signal").status, 0);
});

for (const [label, change, reason] of [
  [
    "detached qualification",
    (r) => delete r.targets.count.qualification,
    /count.basis/,
  ],
  [
    "changed limit",
    (r) => (r.targets.count.value.comparison = "at-least"),
    /count.basis/,
  ],
  ["wrong location", (r) => (r.targets.distance.order = 3), /distance.order/],
  [
    "missing distance unit",
    (r) => delete r.targets.distance.value.unit,
    /distance.value.unit/,
  ],
  [
    "spell range as target distance",
    (r) => (r.targets.range = r.targets.distance),
    /targets: unexpected/,
  ],
  [
    "missing review",
    (r) => delete r.components.materials.lens.minimum.ref,
    /lens.minimum.ref/,
  ],
  ["foreign occurrence", (r) => (r.occurrence = "o-ward-legacy"), /occurrence/],
  [
    "unresolved candidate",
    (r) => (r.occurrence = "q-ward-third"),
    /occurrence/,
  ],
  [
    "unverified transcription",
    (r) => (r.wordingRef = "uncertain"),
    /wordingRef/,
  ],
  [
    "unsupported absence",
    (r) =>
      (r.components.materials["star-sand"].minimum.statement = "no-figure"),
    /star-sand.minimum/,
  ],
  [
    "missing observation",
    (r) => delete r.components.materials["star-sand"].minimum,
    /star-sand.minimum/,
  ],
  [
    "missing reason",
    (r) => delete r.components.materials["star-sand"].minimum.reason,
    /minimum.reason/,
  ],
  [
    "missing next evidence",
    (r) => delete r.components.materials["star-sand"].minimum.needed,
    /minimum.needed/,
  ],
  [
    "borrowed minimum",
    (r) =>
      (r.components.materials["star-sand"].minimum =
        r.components.materials.lens.minimum),
    /star-sand.minimum.basis/,
  ],
  [
    "zero price",
    (r) => (r.components.materials.lens.minimum.value.amount = 0),
    /minimum.value.amount/,
  ],
  [
    "missing currency",
    (r) => delete r.components.materials.lens.minimum.value.currency,
    /minimum.value.currency/,
  ],
  [
    "quantity as price",
    (r) =>
      (r.components.materials.lens.minimum =
        r.components.materials.lens.quantity),
    /minimum.value/,
  ],
  [
    "implicit consumption",
    (r) => (r.components.materials.lens.consumption.value = "consumed"),
    /incompatible/,
  ],
  [
    "explicit exclusion inferred from silence",
    (r) => (r.components.materials.lens.consumption.value = "not-consumed"),
    /incompatible/,
  ],
  [
    "wrong clarification",
    (r) => (r.components.materials.lens.clarification.evidence = "faq"),
    /clarification.evidence/,
  ],
  [
    "renamed conclusion",
    (r) =>
      (r.components.materials.lens.clarification =
        r.components.materials.lens.conclusion),
    /clarification.evidence/,
  ],
  [
    "altered required item",
    (r) => r.components.material.value.pop(),
    /material.basis/,
  ],
] as [string, (record: any) => void, RegExp][]) {
  test("rejects " + label, (t) => {
    const w = workspace(t);
    const records = w.load();
    change(records[0]);
    w.save(records);
    const result = w.check();
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, reason);
  });
}

test("does not extend component-only permission to target observations", (t) => {
  const w = workspace(t);
  const saved = w.load();
  saved[1].targets = saved[0].targets;
  w.save(saved);
  const other = w.read("v-harbour-signal");
  assert.equal(other.status, 1);
  assert.match(other.stderr, /targets.*outside/);
  assert.equal(JSON.parse(other.stdout).targets, undefined);
  assert.equal(JSON.parse(other.stdout).components.material.status, "absent");
});
