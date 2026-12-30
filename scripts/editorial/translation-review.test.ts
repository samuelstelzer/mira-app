import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const review = "translation-review";
const id = "ward-meaning";

test("one willing target exposes a new obligation in the same revision", (t) => {
  const w = propertyWorkspace(t, review, id);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  const { original, translation, targets } = JSON.parse(first.stdout);
  assert.equal(original.copy.language, "en");
  assert.equal(translation.copy.language, "de");
  assert.equal(translation.origin, "guide-v1-de-wacht");
  assert.match(translation.publisherRef, /concordance/);
  assert.equal(targets.assignment.revision, "first-printing");
  assert.equal(targets.original.count.position.page, "8");
  assert.equal(targets.original.count.qualification.position.page, "9");
  assert.equal(targets.original.restriction.value, "willing");
  assert.deepEqual(targets.original.count.value, {
    comparison: "up-to",
    amount: 2,
  });
  assert.equal(targets.translation.position.page, "12");
  assert.equal(targets.translation.restriction, "willing");
  assert.equal(targets.translation.comparison, "exactly");
  assert.equal(targets.translation.amount, 2);
  assert.equal(targets.verdict, "defect");
  assert.match(targets.affected, /one willing/i);
  assert.deepEqual(targets.crossCheck, [
    { willing: 1, original: true, translation: false },
    { willing: 2, original: true, translation: true },
  ]);
  assert.equal(w.read().stdout, first.stdout);
});

test("compares the German minimum with its own insert revision before applying S1a", (t) => {
  const w = propertyWorkspace(t, review, id);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  const { minimum } = JSON.parse(first.stdout);
  assert.equal(minimum.verdict, "supported");
  assert.equal(minimum.assignment.revision, "before-s1a");
  assert.match(minimum.insert.source.ref, /S1, p. 1, row 2.1/);
  assert.equal(minimum.insert.value.amount, 9);
  assert.equal(minimum.translation.position.page, "12");
  assert.deepEqual(minimum.translation.value, minimum.insert.value);
  assert.match(minimum.correction.source.ref, /S1a/);
  assert.deepEqual(minimum.governing, {
    comparison: "at-least",
    amount: 7,
    currency: "GP",
  });
  assert.deepEqual(minimum.crossCheck, {
    gp: 8,
    translation: false,
    insert: false,
    corrected: true,
  });
  assert.equal(w.check().status, 0);
});

test("supports a paraphrase and leaves a matching name or date open", (t) => {
  const w = propertyWorkspace(t, review, id);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  const { paraphrase, open } = JSON.parse(first.stdout);
  assert.equal(paraphrase.verdict, "supported");
  assert.equal(paraphrase.translation.comparison, "up-to");
  assert.deepEqual(paraphrase.crossCheck[0], {
    willing: 1,
    original: true,
    translation: true,
  });
  assert.match(open.nameOnly.needed, /concordance/);
  assert.match(open.dateOnly.needed, /revision/);
  for (const question of Object.values<any>(open)) {
    assert.equal(question.status, "open");
    assert.equal(question.verdict, undefined);
    assert.equal(question.alternatives.length, 2);
  }
});

test("withholds both comparisons when the publisher origin changes under the same ID", (t) => {
  const w = propertyWorkspace(t, review, id);
  const sources = w.load("sources");
  sources[0].evidence.find((e: { id: string }) => e.id === "german").ref =
    "PRIVATE SENTINEL";
  w.save(sources, "sources");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /review.basis/);
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL/);
  assert.equal(result.stdout, "");
});

test("rejects a component decision presented as permission for German recipients", (t) => {
  const w = propertyWorkspace(t, review, id);
  const record = w.load();
  record.permission.id = record.targets.decision = "record-components";
  record.basis = "pending";
  w.save(record);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /review.permission/);
  assert.doesNotMatch(result.stderr, /before recording/);
});

for (const [label, change, reason] of [
  ["missing correspondence", (r) => delete r.targets.ref, /targets.ref/],
  ["missing origin", (r) => delete r.origin, /review.origin/],
  [
    "different printing",
    (r) => (r.translation = "o-ward-first"),
    /review.translation/,
  ],
  [
    "unsettled target revision",
    (r) => (r.targets.revision = "unknown"),
    /translated revisions/,
  ],
  [
    "reused assignment",
    (r) => (r.minimum.ref = r.targets.ref),
    /separate publisher/,
  ],
  [
    "later revision",
    (r) => (r.minimum.revision = "after-s1a"),
    /translated revisions/,
  ],
  [
    "different insert",
    (r) => (r.minimum.source = "hook-schedule"),
    /review.minimum/,
  ],
  [
    "unassigned observation",
    (r) => (r.minimum.observation = "third-lens"),
    /review.minimum/,
  ],
  ["wrong correction", (r) => (r.minimum.correction = "e1"), /review.minimum/],
  ["different scaling", (r) => (r.targets.slotLevelFrom = 2), /review.targets/],
  [
    "missing negative control",
    (r) => delete r.targets.paraphrase,
    /targets.paraphrase/,
  ],
  [
    "withdrawn permission",
    (r) => (r.permission.result = "excluded"),
    /review.permission/,
  ],
  ["foreign paragraph", (r) => (r.permission.order = 2), /review.permission/],
  [
    "wording claim",
    (r) => (r.permission.wording = "usable"),
    /review.permission/,
  ],
  [
    "stale assignment",
    (r) => (r.minimum.ref = "PRIVATE SENTINEL"),
    /review.basis/,
  ],
  ["stale revision", (r) => (r.revision = "later"), /review.basis/],
  ["invented verdict", (r) => (r.open.verdict = "supported"), /review.open/],
] as [string, (r: any) => void, RegExp][]) {
  test("withholds the translation finding for " + label, (t) => {
    const w = propertyWorkspace(t, review, id);
    const record = w.load();
    change(record);
    w.save(record);
    for (const result of [w.read(), w.check()]) {
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /translation-review.yaml/);
      assert.match(result.stderr, reason);
      assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL|GP|S1a/);
    }
  });
}

for (const [scope, use, supersedes] of [
  ["guide-v1-en-lantern", "requirements", "record-requirements"],
  ["guide-v1-en-lantern", "material-schedule", "record-schedule"],
  ["guide-v1-de-wacht", "requirements", "record-components"],
]) {
  test("withholds the comparison after withdrawal of " + supersedes, (t) => {
    const w = propertyWorkspace(t, review, id);
    const sources = w.load("sources");
    sources
      .find((s: { id: string }) => s.id === scope)
      .decisions.push({
        id: "withdraw",
        use,
        supersedes,
        result: "excluded",
        reason: "PRIVATE SENTINEL",
      });
    w.save(sources, "sources");
    const result = w.read();
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /permission/);
    assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL|GP|S1a|willing/);
  });
}
