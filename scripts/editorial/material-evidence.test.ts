import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const ward = "v-lantern-ward";
function workspace(t: TestContext) {
  return propertyWorkspace(t, "requirements", ward);
}

test("keeps the oil lamp with the 2014 predecessor even at the same minimum", (t) => {
  const w = workspace(t);
  const result = w.read("v-ward-legacy");
  assert.equal(result.status, 0, result.stderr);
  const { components, evidence } = JSON.parse(result.stdout);
  assert.equal(evidence.copy.publication, "Threshold Handbook");
  assert.equal(evidence.copy.language, "en");
  assert.equal(evidence.copy.version, "1");
  assert.deepEqual(components.material.value, ["oil-lamp"]);
  assert.equal(components.material.position.page, "16");
  assert.equal(components.materials["oil-lamp"].minimum.value.amount, 7);
  assert.equal(components.materials.lens, undefined);
});

test("rejects the predecessor's equally priced paragraph as a lens citation", (t) => {
  const w = workspace(t);
  const records = w.load();
  const lens = records[0].components.materials.lens;
  const lamp = records[2].components.materials["oil-lamp"];
  lens.minimum = lamp.minimum;
  w.save(records);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /guide-v1-en-lantern.*lens.minimum.basis/);
  const { materials } = JSON.parse(result.stdout).components;
  assert.deepEqual(materials.lens.minimum, { status: "unverified" });
  assert.equal(materials.lens.quantity.status, "confirmed");
  assert.equal(w.read("v-ward-legacy").status, 0);
});

test("reopens the unassigned lens observation separately from its sole candidate", (t) => {
  const w = workspace(t);
  const result = w.check("observation", "third-lens");
  assert.equal(result.status, 0, result.stderr);
  const { observation, question, variant } = JSON.parse(result.stdout);
  assert.equal(variant, undefined);
  assert.equal(question.id, "q-ward-third");
  assert.equal(question.status, "open");
  assert.deepEqual(question.candidates, [ward]);
  assert.equal(observation.copy.publication, "Beacon Manual");
  assert.equal(observation.copy.revision, "Third printing");
  assert.equal(observation.position.page, "40");
  assert.equal(observation.material, "lens");
  assert.equal(observation.value.amount, 7);
  assert.equal(w.check("observation", "third-lens").stdout, result.stdout);
  assert.doesNotMatch(w.read().stdout, /third-lens|beacon-v1-en-ward/);
});

test("switches the reading language without duplicating or replacing the corrected minimum", (t) => {
  const w = workspace(t);
  const read = (language: string) => {
    const result = w.check("requirements", ward, language);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  const { reading, ...german } = read("de");
  assert.deepEqual(reading, { language: "de", name: "Laternenwacht" });
  assert.equal(german.variant, ward);
  assert.equal(german.evidence.copy.language, "en");
  assert.equal(german.evidence.copy.publication, "Field Guide");
  const minimum = german.components.materials.lens.minimum;
  assert.equal(minimum.status, "confirmed");
  assert.deepEqual(minimum.value, {
    comparison: "at-least",
    amount: 7,
    currency: "GP",
  });
  assert.equal(minimum.cases, undefined);
  assert.equal(minimum.observations[0].position.page, "8");
  assert.match(minimum.correction.source.ref, /S1a.*row 2.1/);
  const { observation, occurrence, reason } = minimum.discrepancy;
  assert.equal(occurrence, "o-ward-german");
  assert.match(reason, /S1a/);
  assert.equal(observation.value.amount, 9);
  assert.equal(observation.position.page, "12");
  assert.equal(observation.position.order, 1);
  assert.equal(observation.copy.version, "1");
  assert.equal(observation.copy.language, "de");
  assert.equal(observation.copy.publication, "Field Guide");
  const { reading: englishName, ...english } = read("en");
  assert.equal(englishName.name, "Lantern Ward");
  assert.deepEqual(english, german);
  assert.deepEqual(read("de"), { reading, ...german });
  assert.deepEqual(JSON.parse(w.read().stdout), german);
  assert.equal(w.check().status, 0);
});

const file = "material-observations";
const german = "guide-v1-de-wacht";

for (const [field, id] of [
  ["occurrence", "q-ward-third"],
  ["occurrence", "o-ward-legacy"],
  ["occurrence", "o-ward-expedition"],
  ["occurrence", "o-harbour-signal"],
  ["observation", "third-lens"],
]) {
  test(
    "rejects a translation citation via " + id + " and retains the original",
    (t) => {
      const w = workspace(t);
      const records = w.load();
      records[0].components.materials.lens.minimum.comparison.translation[
        field
      ] = id;
      w.save(records);
      const result = w.read();
      assert.equal(result.status, 1);
      assert.match(
        result.stderr,
        /guide-v1-en-lantern.*lens.minimum.comparison.translation.*confirmed German/,
      );
      const minimum = JSON.parse(result.stdout).components.materials.lens
        .minimum;
      assert.equal(minimum.value.amount, 7);
      assert.equal(minimum.discrepancy, undefined);
      assert.equal(w.check().status, 1);
    },
  );
}

test("rechecks the discrepancy after a changed printing assignment without disturbing independent facts", (t) => {
  const w = workspace(t);
  const catalogue = w.load("variants");
  const local = catalogue.occurrences.find(
    (o: { scope: string }) => o.scope === german,
  );
  local.printing.reason =
    "Revised concordance reaffirms the link to the original.";
  w.save(catalogue, "variants");
  const stale = w.read();
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /localBasis: repeat comparison/);
  const { components, targets } = JSON.parse(stale.stdout);
  assert.equal(components.materials.lens.minimum.discrepancy, undefined);
  assert.equal(components.materials.lens.minimum.value.amount, 7);
  assert.equal(targets.count.value.amount, 2);
  assert.equal(w.check("observation", "german-lens").status, 0);
  assert.equal(w.read("v-ward-legacy").status, 0);
  local.printing.localBasis = stale.stderr.match(
    /localBasis: .* ([a-f0-9]{64})/,
  )?.[1];
  w.save(catalogue, "variants");
  const pending = w.read();
  assert.equal(pending.status, 1);
  assert.match(pending.stderr, /translation.basis: repeat comparison/);
  const records = w.load();
  records[0].components.materials.lens.minimum.comparison.translation.basis =
    pending.stderr.match(/translation.basis: .* ([a-f0-9]{64})/)?.[1];
  w.save(records);
  const checked = w.read();
  assert.equal(checked.status, 0, checked.stderr);
  assert.equal(
    JSON.parse(checked.stdout).components.materials.lens.minimum.discrepancy
      .observation.value.amount,
    9,
  );
  assert.equal(w.check().status, 0);
});

test("does not transfer a local observation to a newly confirmed namesake", (t) => {
  const w = workspace(t);
  const other = "v-harbour-signal";
  const original = JSON.parse(w.check("variant", other).stdout);
  const sources = w.load("sources");
  sources.find((s: { id: string }) => s.id === german).originalScope =
    "harbour-v1-en-signal";
  w.save(sources, "sources");
  const catalogue = w.load("variants");
  const local = catalogue.occurrences.find(
    (o: { scope: string }) => o.scope === german,
  );
  local.variant = other;
  const evidence = w.check("identity", german, "wacht");
  local.comparison.basis = JSON.parse(evidence.stdout).basis;
  local.printing = {
    scope: german,
    original: original.original,
    originalBasis: original.originalBasis,
    localBasis: "pending",
    fidelity: "matches",
    reason: "Simulated publisher reassignment to the harbour spell",
  };
  w.save(catalogue, "variants");
  const pending = w.check("variant", other);
  local.printing.localBasis = pending.stderr.match(
    /localBasis: .* ([a-f0-9]{64})/,
  )?.[1];
  w.save(catalogue, "variants");
  const reassigned = w.check("assignment", german, "wacht");
  assert.equal(reassigned.status, 0, reassigned.stderr);
  assert.equal(JSON.parse(reassigned.stdout).variant.id, other);
  const changed = w.check("requirements", ward, "de");
  assert.equal(changed.status, 1);
  const { reading, components } = JSON.parse(changed.stdout);
  assert.equal(reading.language, "en");
  assert.equal(components.materials.lens.minimum.discrepancy, undefined);
  assert.equal(components.materials.lens.minimum.value.amount, 7);
  const independent = w.read(other);
  assert.equal(independent.status, 0, independent.stderr);
  assert.equal(
    JSON.parse(independent.stdout).components.material.status,
    "absent",
  );
  assert.doesNotMatch(independent.stdout, /german-lens|Laternenwacht/);
});

test("withholds a duplicate observation ID from both the lookup and the dependent comparison", (t) => {
  const w = workspace(t);
  const records = w.load(file);
  records.push({ ...records[1] });
  w.save(records, file);
  const result = w.check("observation", "german-lens");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /duplicate/);
  assert.equal(result.stdout, "");
  assert.equal(w.read().status, 1);
  assert.equal(w.check("observation", "third-lens").status, 0);
});

test("withdrawing local permission blocks the German evidence alone", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  sources
    .find((s: { id: string }) => s.id === german)
    .decisions.push({
      id: "withdraw",
      use: "requirements",
      result: "excluded",
      supersedes: "record-components",
      reason: "PRIVATE SENTINEL",
    });
  w.save(sources, "sources");
  const result = w.check("requirements", ward, "de");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /guide-v1-de-wacht.*permission/);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /PRIVATE SENTINEL|german-lens|FG-1-DE-A/,
  );
  assert.equal(
    JSON.parse(result.stdout).components.materials.lens.minimum.value.amount,
    7,
  );
  assert.equal(w.check("observation", "german-lens").stdout, "");
  assert.equal(w.check("observation", "third-lens").status, 0);
  assert.equal(w.check().status, 1);
});

for (const [field, value, reason] of [
  ["order", 3, /order: expected a paragraph/],
  ["material", "oil-lamp", /basis: repeat comparison/],
  ["value", { comparison: "at-least", amount: 9 }, /currency/],
  ["variant", ward, /unexpected field/],
] as const) {
  test("rejects a local reading with an invalid " + field, (t) => {
    const w = workspace(t);
    const records = w.load(file);
    records[1][field] = value;
    w.save(records, file);
    const result = w.check();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /material-observations.yaml:observations\[1\]/);
    assert.match(result.stderr, reason);
    assert.equal(w.check("observation", "german-lens").status, 1);
    assert.equal(w.read("v-ward-legacy").status, 0);
  });
}

test("a local number that no longer matches the old schedule needs a new explanation", (t) => {
  const w = workspace(t);
  const records = w.load(file);
  records[1].value.amount = 8;
  w.save(records, file);
  const stale = w.check("observation", "german-lens");
  assert.equal(stale.status, 1);
  records[1].basis = stale.stderr.match(/basis: .* ([a-f0-9]{64})/)?.[1];
  w.save(records, file);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /pre-correction threshold/);
  const minimum = JSON.parse(result.stdout).components.materials.lens.minimum;
  assert.equal(minimum.value.amount, 7);
  assert.equal(minimum.discrepancy, undefined);
  assert.equal(
    JSON.parse(w.check("observation", "german-lens").stdout).observation.value
      .amount,
    8,
  );
});

test("reports a missing reviewed translation link while keeping both independent readings", (t) => {
  const w = workspace(t);
  const records = w.load();
  delete records[0].components.materials.lens.minimum.comparison.translation;
  w.save(records);
  const result = w.check("requirements", ward, "de");
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /lens.minimum.comparison.translation/);
  const { reading, components } = JSON.parse(result.stdout);
  assert.equal(reading.language, "de");
  assert.equal(components.materials.lens.minimum.value.amount, 7);
  assert.equal(components.materials.lens.minimum.discrepancy, undefined);
  const local = w.check("observation", "german-lens");
  assert.equal(local.status, 0, local.stderr);
  assert.equal(JSON.parse(local.stdout).observation.value.amount, 9);
  assert.equal(w.check().status, 1);
});

test("keeps a checked original while adding the first translation comparison", (t) => {
  const w = workspace(t);
  const records = w.load();
  const { comparison } = records[0].components.materials.lens.minimum;
  const translation = comparison.translation;
  delete comparison.translation;
  comparison.basis = "pending";
  w.save(records);
  const first = w.read();
  comparison.basis = first.stderr.match(
    /minimum.comparison.basis: .* ([a-f0-9]{64})/,
  )?.[1];
  assert.ok(comparison.basis, first.stderr);
  w.save(records);
  const original = w.read();
  assert.equal(original.status, 0, original.stderr);
  assert.equal(
    JSON.parse(original.stdout).components.materials.lens.minimum.discrepancy,
    undefined,
  );
  comparison.translation = { ...translation, basis: "pending" };
  w.save(records);
  const pending = w.read();
  assert.equal(pending.status, 1);
  const minimum = JSON.parse(pending.stdout).components.materials.lens.minimum;
  assert.equal(minimum.status, "confirmed");
  assert.equal(minimum.value.amount, 7);
  assert.equal(minimum.discrepancy, undefined);
  assert.match(
    pending.stderr,
    /comparison.basis: .*translation.* [a-f0-9]{64}/,
  );
});
