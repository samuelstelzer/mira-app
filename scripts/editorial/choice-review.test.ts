import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const review = "choice-review";
const id = "ward-offers";

test("traces one duplicate to two offers for the same corrected English option", (t) => {
  const w = propertyWorkspace(t, review, id);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  const result = JSON.parse(first.stdout);
  assert.equal(result.id, id);
  assert.match(result.question, /same choice/);
  assert.equal(result.revision, "spell-menu-1");
  assert.equal(result.verdict, "defect");
  assert.deepEqual(result.affected, ["door-ward", "beacon-guard"]);
  assert.equal(result.expected, 1);
  assert.equal(result.actual, 2);
  const [original, reprint] = result.subjects;
  assert.equal(original.occurrence, "o-ward-first");
  assert.equal(original.variant, "v-lantern-ward");
  assert.equal(original.copy.publication, "Field Guide");
  assert.equal(original.item.page, "8");
  assert.equal(original.item.pageTo, "9");
  assert.deepEqual(original.comparison.corrections, ["e1"]);
  assert.equal(reprint.occurrence, "o-ward-reprint");
  assert.equal(reprint.name, "Beacon Guard");
  assert.equal(reprint.variant, original.variant);
  assert.equal(reprint.printing.original, original.occurrence);
  assert.equal(reprint.copy.publication, "Beacon Manual");
  assert.equal(reprint.copy.revision, "Second printing");
  assert.equal(reprint.item.page, "40");
  assert.equal(w.read().stdout, first.stdout);
});

test("rechecks the same two printings on a single choice without rewriting the menu or assignments", (t) => {
  const w = propertyWorkspace(t, review, id);
  const variants = w.load("variants");
  const menu = w.load("spell-menu");
  menu.revision = "single-choice";
  menu.offers[1].choice = menu.offers[0].choice;
  w.save(menu, "spell-menu");
  const saved = {
    ...w.load(),
    revision: menu.revision,
    verdict: "supported",
    ref: "Simulated single choice comparison",
    basis: "pending",
  };
  w.save(saved);
  const pending = w.read();
  assert.equal(pending.status, 1);
  const match = pending.stderr.match(/review.basis.*([a-f0-9]{64})/);
  assert.ok(match, pending.stderr);
  saved.basis = match[1];
  w.save(saved);
  const read = w.read();
  assert.equal(read.status, 0, read.stderr);
  const result = JSON.parse(read.stdout);
  assert.equal(result.verdict, "supported");
  assert.equal(result.actual, 1);
  assert.equal(result.affected, undefined);
  assert.equal(result.subjects.length, 2);
  assert.equal(w.check().status, 0);
  assert.deepEqual(w.load("spell-menu"), menu);
  assert.deepEqual(w.load("variants"), variants);
});

for (const [field, value] of [
  ["original", "o-ward-reprint"],
  ["reprint", "o-ward-german"],
  ["alternative", "o-harbour-signal"],
  ["namesake", "o-ward-expedition"],
  ["unresolved", "unknown"],
  ["crossCheck", ""],
  ["basis", "stale"],
  ["verdict", "supported"],
] as const) {
  test("rejects mismatched review." + field, (t) => {
    const w = propertyWorkspace(t, review, id);
    w.save({ ...w.load(), [field]: value });
    const result = w.read();
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(
      result.stderr,
      new RegExp("choice-review.yaml: .*review[.]" + field),
    );
  });
}

test("locates a missing offer without guessing a replacement", (t) => {
  const w = propertyWorkspace(t, review, id);
  const menu = w.load("spell-menu");
  menu.offers.splice(1, 1);
  w.save(menu, "spell-menu");
  const result = w.check();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /spell-menu.yaml.offers.*review.reprint/);
});

test("rejects a stale comparison even when the changed offer still duplicates the original", (t) => {
  const w = propertyWorkspace(t, review, id);
  const menu = w.load("spell-menu");
  menu.offers[1].choice = "another-id";
  w.save(menu, "spell-menu");
  const result = w.check();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(
    result.stderr,
    /choice-review.yaml: .*beacon-v1-en-guard .*40.*review.basis/,
  );
});

for (const scope of ["beacon-v1-en-guard", "beacon-v1-en-ward"]) {
  test("withholds the review after identity withdrawal for " + scope, (t) => {
    const w = propertyWorkspace(t, review, id);
    const sources = w.load("sources");
    const source = sources.find((s: { id: string }) => s.id === scope);
    source.decisions.push({
      id: "withdrawn",
      use: "identity",
      supersedes: "record-identity",
      result: "excluded",
      reason: "PRIVATE SENTINEL",
    });
    w.save(sources, "sources");
    const result = w.read();
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(
      result.stderr,
      new RegExp(scope + ".*identity permission excluded"),
    );
    assert.doesNotMatch(
      result.stderr,
      /PRIVATE SENTINEL|Beacon Guard|Lantern Ward/,
    );
  });
}

test("counts offers, leaving the mention, correction and two indexes as evidence only", (t) => {
  const w = propertyWorkspace(t, review, id);
  const result = JSON.parse(w.read().stdout);
  assert.deepEqual(result.crossCheck, {
    choices: ["door-ward"],
    occurrences: ["o-ward-first", "o-ward-reprint"],
    verdict: "supported",
  });
  const [original, reprint] = result.subjects;
  assert.match(original.comparison.role, /reference to Light/);
  assert.deepEqual(
    reprint.captures.map(({ id, from }: { id: string; from: string }) => [
      id,
      from,
    ]),
    [
      ["printed-index", "beacon-v1-en-guard"],
      ["digital-index", "beacon-v1-en-guard"],
    ],
  );
});

test("distinguishes alternatives and namesakes and leaves the third printing unresolved", (t) => {
  const w = propertyWorkspace(t, review, id);
  const result = JSON.parse(w.read().stdout);
  const [expedition, harbour] = result.distinct;
  assert.equal(expedition.variant, "v-ward-expedition");
  assert.equal(expedition.relationship.result, "alternative");
  assert.equal(expedition.concept, result.subjects[0].concept);
  assert.equal(harbour.name, result.subjects[0].name);
  assert.equal(harbour.variant, "v-harbour-signal");
  assert.equal(harbour.relationship.result, "separate");
  assert.notEqual(harbour.concept, result.subjects[0].concept);
  assert.equal(result.open.status, "open");
  assert.equal(result.open.scope, "beacon-v1-en-ward");
  assert.equal(result.open.copy.revision, "Third printing");
  assert.deepEqual(result.open.candidates, ["v-lantern-ward"]);
  assert.match(result.open.reason, /correction or a separate alternative/);
  assert.match(result.open.needed, /publisher notice/);
});
