import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const review = "minimum-review";
const id = "ward-minimum";
const threshold = (amount: number) => ({
  comparison: "at-least",
  amount,
  currency: "GP",
});

test("reopens the dispute before S1a without changing the corrected minimum", (t) => {
  const w = propertyWorkspace(t, review, id);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  const { dispute, summary, evidence, quantity } = JSON.parse(first.stdout);
  assert.equal(dispute.status, "disputed");
  assert.equal(dispute.value, undefined);
  assert.match(dispute.needed, /publisher/i);
  assert.deepEqual(quantity.value, {
    comparison: "exactly",
    amount: 1,
    unit: "piece",
  });
  assert.deepEqual(evidence.corrections, ["e1"]);
  const [spell, insert] = dispute.observations;
  assert.equal(spell.position.page, "8");
  assert.equal(spell.condition, "any");
  assert.deepEqual(spell.value, threshold(7));
  assert.equal(insert.condition, "any");
  assert.match(insert.source.ref, /S1, p. 1, row 2.1/);
  assert.deepEqual(insert.value, threshold(9));
  assert.equal(summary.verdict, "defect");
  assert.deepEqual(summary.claim, threshold(7));
  assert.match(summary.reason, /equally/i);
  assert.equal(w.read().stdout, first.stdout);
  const current = w.check("requirements", "v-lantern-ward");
  assert.deepEqual(
    JSON.parse(current.stdout).components.materials.lens.minimum.value,
    threshold(7),
  );
  assert.equal(w.check().status, 0);
});

test("reports separate supported limits with their own locations", (t) => {
  const w = propertyWorkspace(t, review, id);
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const { crossCheck } = JSON.parse(result.stdout);
  assert.equal(crossCheck.status, "confirmed");
  assert.equal(crossCheck.value, undefined);
  assert.deepEqual(crossCheck.cases, [
    { condition: "indoors", value: threshold(7) },
    { condition: "outdoors", value: threshold(9) },
  ]);
  assert.equal(crossCheck.observations[0].position.page, "8");
  assert.equal(
    crossCheck.observations[1].source.schedule.condition,
    "outdoors",
  );
});

test("retains only the dispute when the summary is absent", (t) => {
  const w = propertyWorkspace(t, review, id);
  const { summary, ...expected } = JSON.parse(w.read().stdout);
  const saved = w.load();
  delete saved.summary;
  w.save(saved);
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), expected);
  assert.equal(w.check().status, 0);
});

test("does not count another index of the scan as a deciding vote", (t) => {
  const w = propertyWorkspace(t, review, id);
  const before = w.read();
  const sources = w.load("sources");
  sources[0].captures.push({ ...sources[0].captures[1], id: "another-index" });
  w.save(sources, "sources");
  const after = w.read();
  assert.equal(after.status, 0, after.stderr);
  assert.equal(after.stdout, before.stdout);
});

for (const [label, change, reason] of [
  ["missing comparison", (r) => delete r.crossCheck, /review.crossCheck/],
  ["missing location note", (r) => delete r.crossCheck.ref, /crossCheck.ref/],
  [
    "overlapping locations",
    (r) => (r.crossCheck.scheduleCondition = "indoors"),
    /review.crossCheck/,
  ],
  [
    "changed comparison",
    (r) => (r.crossCheck.ref = "another note"),
    /crossCheck.*basis/,
  ],
  ["stale revision", (r) => (r.revision = "later"), /review.basis/],
  [
    "foreign occurrence",
    (r) => (r.occurrence = "o-ward-german"),
    /review.occurrence/,
  ],
  ["claimed success", (r) => (r.verdict = "supported"), /unexpected field/],
] as [string, (r: any) => void, RegExp][]) {
  test("withholds the finding for " + label, (t) => {
    const w = propertyWorkspace(t, review, id);
    const record = w.load();
    change(record);
    w.save(record);
    for (const result of [w.read(), w.check()]) {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /minimum-review.yaml/);
      assert.match(result.stderr, reason);
      assert.equal(result.stdout, "");
    }
  });
}

for (const [label, change, reason] of [
  ["missing quantity", (l) => delete l.quantity, /lens.quantity/],
  [
    "wrong limit",
    (l) => (l.minimum.comparison.value.comparison = "exactly"),
    /minimum in GP/,
  ],
  [
    "changed paragraph scope",
    (l) => (l.minimum.comparison.originalCondition = "indoors"),
    /conditions/,
  ],
  [
    "changed insert observation",
    (l) => (l.minimum.comparison.value.amount = 8),
    /comparison.basis/,
  ],
] as [string, (l: any) => void, RegExp][]) {
  test("rejects " + label + " in the underlying observations", (t) => {
    const w = propertyWorkspace(t, review, id);
    const records = w.load("requirements");
    change(records[0].components.materials.lens);
    w.save(records, "requirements");
    const result = w.read();
    assert.equal(result.status, 1);
    assert.match(result.stderr, reason);
    assert.equal(result.stdout, "");
  });
}

for (const [use, supersedes] of [
  ["requirements", "record-requirements"],
  ["material-schedule", "record-schedule"],
]) {
  test("withholds both comparisons without permission for " + use, (t) => {
    const w = propertyWorkspace(t, review, id);
    const sources = w.load("sources");
    sources[0].decisions.push({
      id: "withdraw",
      use,
      supersedes,
      result: "excluded",
      reason: "PRIVATE SENTINEL",
    });
    w.save(sources, "sources");
    const result = w.read();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /permission/);
    assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL|S1|GP|lens-schedule/);
    assert.equal(result.stdout, "");
  });
}

test("keeps a malformed summary diagnostic free of restricted amounts", (t) => {
  const w = propertyWorkspace(t, review, id);
  const sources = w.load("sources");
  sources[0].decisions.push({
    id: "withdraw",
    use: "requirements",
    supersedes: "record-requirements",
    result: "excluded",
    reason: "PRIVATE SENTINEL",
  });
  w.save(sources, "sources");
  w.save({ ...w.load(), summary: null });
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /review.summary/);
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL|GP|settled-7-gp/);
  assert.equal(result.stdout, "");
});
