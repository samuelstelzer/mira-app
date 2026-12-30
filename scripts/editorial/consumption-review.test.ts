import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const review = "consumption-review";
const id = "ward-lens";

test("rejects both deductions without deciding lens expenditure or losing its minimum", (t) => {
  const w = propertyWorkspace(t, review, id);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  const { price, silence, open, minimum, evidence } = JSON.parse(first.stdout);
  assert.equal(price.verdict, "defect");
  assert.match(price.premise.ref, /^R9,/);
  assert.equal(price.generatedAnswers, 2);
  assert.match(price.missing, /rule/i);
  assert.match(price.affected, /replace/i);
  assert.equal(silence.verdict, "defect");
  assert.match(silence.premise.ref, /^R10,/);
  assert.match(silence.affected, /reuse/i);
  assert.equal(open.status, "open");
  assert.deepEqual(open.alternatives, ["consumed", "not-consumed"]);
  assert.match(open.needed, /lens/);
  assert.equal(minimum.scope, "spell-paragraph");
  assert.deepEqual(minimum.value, {
    comparison: "at-least",
    amount: 7,
    currency: "GP",
  });
  assert.equal(evidence.copy.language, "en");
  assert.equal(w.read().stdout, first.stdout);
});

test("supports star sand only and locates the misattributed citation", (t) => {
  const w = propertyWorkspace(t, review, id);
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const { control, misattribution } = JSON.parse(result.stdout);
  assert.equal(control.verdict, "supported");
  assert.equal(control.material, "star-sand");
  assert.equal(control.premise.value, "consumed");
  assert.equal(control.premise.position.page, "8");
  assert.equal(misattribution.verdict, "defect");
  assert.equal(misattribution.material, "lens");
  assert.match(misattribution.ref, /^R15,/);
});

for (const [field, value, reason] of [
  ["price", "R15", /review.price/],
  ["silence", "R11", /review.silence/],
  ["control", "R10", /review.control/],
  ["occurrence", "o-ward-german", /review.occurrence/],
  ["revision", "ward-notes-v2", /review.basis/],
  ["verdict", "supported", /unexpected field/],
] as const)
  test("rejects a mismatched or stale review field: " + field, (t) => {
    const w = propertyWorkspace(t, review, id);
    w.save({ ...w.load(), [field]: value });
    for (const result of [w.read(), w.check()]) {
      assert.equal(result.status, 1);
      assert.match(result.stderr, reason);
      assert.equal(result.stdout, "");
    }
  });

test("repeats the spell comparison without the clarification or prior editorial judgment", (t) => {
  const w = propertyWorkspace(t, review, id);
  const records = w.load("requirements");
  const lens = records[0].components.materials.lens;
  delete lens.clarification;
  delete lens.conclusion;
  w.save(records, "requirements");
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).open.status, "open");
  assert.deepEqual(w.load("requirements"), records);
});

test("rejects missing evidence for the positive control", (t) => {
  const w = propertyWorkspace(t, review, id);
  const records = w.load("requirements");
  delete records[0].components.materials["star-sand"].consumption;
  w.save(records, "requirements");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /star-sand.consumption/);
  assert.equal(result.stdout, "");
});

test("withholds the review when material facts are withdrawn", (t) => {
  const w = propertyWorkspace(t, review, id);
  const sources = w.load("sources");
  sources[0].decisions.push({
    id: "withdraw",
    supersedes: "record-requirements",
    use: "requirements",
    result: "excluded",
    reason: "PRIVATE SENTINEL",
  });
  w.save(sources, "sources");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /permission excluded/);
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL|lens|star-sand/);
  assert.equal(result.stdout, "");
});
