import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const rods = "v-signal-rods";
const scope = "guide-v1-en-rods";

function workspace(t: TestContext) {
  return propertyWorkspace(t, "weight", rods);
}

test("identifies the equipment rule through its bounded original", (t) => {
  const result = workspace(t).check("assignment", scope, "rods");
  assert.equal(result.status, 0, result.stderr);
  const { variant, original } = JSON.parse(result.stdout);
  assert.equal(variant.kind, "equipment");
  assert.equal(variant.id, rods);
  assert.equal(original, "o-rods");
});

test("reopens the weight of four rods with and without their case in fresh processes", (t) => {
  const w = workspace(t);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(w.read().stdout, first.stdout);
  const { variant, occurrence, evidence, withoutCase, withCase } = JSON.parse(
    first.stdout,
  );
  assert.equal(variant, rods);
  assert.equal(occurrence, "o-rods");
  assert.equal(evidence.origin, scope);
  assert.equal(evidence.copy.revision, "First printing");
  assert.equal(evidence.permission.id, "record-weight");
  assert.equal(evidence.table.id, "gear");
  assert.equal(evidence.row.page, "16");
  assert.equal(evidence.row.cell, "r1c2");
  assert.equal(evidence.heading.kind, "caption");
  assert.equal(evidence.unit.kind, "unit");
  assert.equal(evidence.quantity.qualifies, "r1c2");
  for (const [finding, amount] of [
    [withoutCase, 2],
    [withCase, 3],
  ]) {
    assert.equal(finding.status, "confirmed");
    assert.equal(finding.amount, amount);
    assert.deepEqual(finding.quantity, { kind: "set", count: 4 });
    assert.equal(finding.unit, "lb");
    assert.ok(finding.ref);
  }
  assert.equal(withoutCase.note, undefined);
  assert.equal(withCase.note.qualifies, "r1c2");
});

test("reports the illegible heading only with a current weight comparison", (t) => {
  const w = workspace(t);
  const saved = w.load();
  const unit = {
    status: "unknown",
    reason: "Illegible heading",
    needed: "A clearer copy of the heading on page 16.",
  };
  saved[0].unit = unit;
  w.save(saved);
  const stale = w.read();
  assert.equal(stale.status, 1);
  assert.equal(JSON.parse(stale.stdout).unitGap, undefined);
  assert.doesNotMatch(stale.stdout + stale.stderr, /Illegible heading/);
  saved[0].withoutCase.basis = stale.stderr.match(
    /withoutCase\.basis: repeat comparison ([a-f0-9]{64})/,
  )?.[1];
  w.save(saved);
  const partial = w.read();
  assert.equal(partial.status, 1);
  const finding = JSON.parse(partial.stdout);
  assert.deepEqual(finding.unitGap, { part: "unit", ...unit });
  assert.equal(finding.withoutCase.status, "unknown");
  assert.equal(finding.withCase.status, "unverified");
  saved[0].withCase.basis = partial.stderr.match(
    /withCase\.basis: repeat comparison ([a-f0-9]{64})/,
  )?.[1];
  w.save(saved);
  const checked = w.read();
  assert.equal(checked.status, 0, checked.stderr);
  assert.deepEqual(JSON.parse(checked.stdout).unitGap, finding.unitGap);
});

test("keeps the neighboring blank unresolved without a weight or a case", (t) => {
  const result = workspace(t).read();
  assert.equal(result.status, 0, result.stderr);
  const { adjacent } = JSON.parse(result.stdout);
  assert.equal(adjacent.status, "unknown");
  assert.equal(adjacent.row.cell, "r2c2");
  assert.match(adjacent.reason, /empty/);
  assert.match(adjacent.needed, /explicit weight/);
  assert.equal(adjacent.amount, undefined);
  assert.equal(adjacent.note, undefined);
});

for (const [label, change, error] of [
  [
    "a weight of 2 lb per rod",
    (r) => (r.quantity = { kind: "item" }),
    /withoutCase.basis/,
  ],
  [
    "a loose quantity instead of a set",
    (r) => (r.quantity.kind = "quantity"),
    /withoutCase.basis/,
  ],
  ["a different set size", (r) => (r.quantity.count = 3), /withCase.basis/],
  ["a missing count", (r) => delete r.quantity.count, /quantity/],
  ["a missing unit", (r) => delete r.unit, /unit/],
  [
    "an undocumented unknown unit",
    (r) => (r.unit = { status: "unknown", reason: "Illegible heading" }),
    /unit.needed/,
  ],
  [
    "an unsupported unit finding",
    (r) =>
      (r.unit = { status: "absent", reason: "Blank", needed: "Check heading" }),
    /unit: expected/,
  ],
  [
    "a weight of zero with an unreadable unit",
    (r) => {
      r.unit = {
        status: "unknown",
        reason: "Illegible",
        needed: "Check heading",
      };
      r.withCase.amount = 0;
    },
    /withCase.amount/,
  ],
  ["a missing comparison", (r) => delete r.withCase.ref, /withCase.ref/],
  [
    "a weight for the neighboring blank",
    (r) => (r.adjacent.amount = 0),
    /adjacent.*unexpected/,
  ],
  [
    "an exception on the neighboring row",
    (r) => (r.adjacent.noteOrder = 6),
    /adjacent.*unexpected/,
  ],
  [
    "the same cell as its own neighbor",
    (r) => (r.adjacent.cell = "r1c2"),
    /adjacent.cell/,
  ],
  ["a swapped cell", (r) => (r.cell = "r2c2"), /cell/],
  [
    "a detached exception",
    (r) => (r.withCase.noteOrder = 4),
    /withCase.noteOrder/,
  ],
  [
    "a note on the uncased weight",
    (r) => (r.withoutCase.noteOrder = 6),
    /withoutCase.*unexpected/,
  ],
  ["a spell occurrence", (r) => (r.occurrence = "o-ward-first"), /occurrence/],
] as [string, (record: any) => void, RegExp][]) {
  test("rejects " + label, (t) => {
    const w = workspace(t);
    const saved = w.load();
    change(saved[0]);
    w.save(saved);
    const result = w.check();
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, error);
  });
}

function changePosition(
  w: ReturnType<typeof workspace>,
  kind: string,
  change: (entry: any) => void,
) {
  const sources = w.load("sources");
  const { inventory } = sources.find((s: { id: string }) => s.id === scope);
  for (const entries of [inventory.entries, inventory.comparison.examined])
    change(entries.find((e: { kind: string }) => e.kind === kind));
  w.save(sources, "sources");
}

test("rechecks just the cased weight when its reviewed note changes", (t) => {
  const w = workspace(t);
  const first = JSON.parse(w.read().stdout);
  changePosition(
    w,
    "footnote",
    (note) => (note.locator = "Revised asterisk for the carrying case"),
  );
  const stale = w.read();
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /gear\/r1c2.*withCase.basis/);
  const after = JSON.parse(stale.stdout);
  assert.deepEqual(after.withoutCase, first.withoutCase);
  assert.deepEqual(after.adjacent, first.adjacent);
  assert.deepEqual(after.withCase, { status: "unverified" });
  const records = w.load();
  const claim = records[0].withCase;
  claim.ref = "Simulated G4, rechecked revised case note against first weight";
  w.save(records);
  claim.basis = w
    .read()
    .stderr.match(/withCase\.basis: repeat comparison ([a-f0-9]{64})/)![1];
  w.save(records);
  const renewed = w.read();
  assert.equal(renewed.status, 0, renewed.stderr);
  const result = JSON.parse(renewed.stdout);
  assert.equal(result.withCase.amount, 3);
  assert.match(result.withCase.note.locator, /Revised/);
  assert.deepEqual(result.withoutCase, first.withoutCase);
  assert.deepEqual(result.adjacent, first.adjacent);
});

test("withholds the exception and stale neighboring observation after a moved asterisk", (t) => {
  const w = workspace(t);
  changePosition(w, "footnote", (note) => (note.qualifies = "r2c2"));
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /withCase.noteOrder/);
  const { withoutCase, withCase, adjacent } = JSON.parse(result.stdout);
  assert.equal(withoutCase.amount, 2);
  assert.deepEqual(withCase, { status: "unverified" });
  assert.deepEqual(adjacent, { status: "unverified" });
});

for (const kind of ["condition", "unit", "caption"]) {
  test(
    "requires the applicable " + kind + " before confirming a weight",
    (t) => {
      const w = workspace(t);
      changePosition(w, kind, (entry) => (entry.qualifies = "r2c2"));
      const result = w.read();
      assert.equal(result.status, 1);
      assert.match(result.stderr, /gear\/r1c2.*headings/);
      assert.doesNotMatch(result.stdout, /"amount"/);
    },
  );
}

test("withholds the weights without current permission even with inventory and identity", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const source = sources.find((s: { id: string }) => s.id === scope);
  source.decisions.push({
    id: "withdrawn",
    use: "weight",
    result: "excluded",
    supersedes: "record-weight",
    reason: "PRIVATE SENTINEL",
  });
  w.save(sources, "sources");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /weight permission excluded/);
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL|amount/);
  assert.equal(w.check("variant", rods).status, 0);
  assert.equal(w.check("requirements", "v-lantern-ward").status, 0);
});

test("rejects duplicate reviews for the same equipment variant", (t) => {
  const w = workspace(t);
  const records = w.load();
  w.save([...records, ...records]);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /unique variant/);
});

test("keeps a spell question separate from the equipment candidate", (t) => {
  const w = workspace(t);
  const catalogue = w.load("variants");
  catalogue.questions[0].candidates.push(rods);
  w.save(catalogue, "variants");
  const result = w.check();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /candidates.*incompatible rule kind/);
});

test("keeps both weight reviews independent of a relocated neighboring observation", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const { inventory } = sources.find((s: { id: string }) => s.id === scope);
  for (const entries of [inventory.entries, inventory.comparison.examined])
    entries.find((e: { cell: string }) => e.cell === "r2c2").locator =
      "Revised whistle position";
  w.save(sources, "sources");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /adjacent.basis/);
  const { withoutCase, withCase, adjacent } = JSON.parse(result.stdout);
  assert.equal(withoutCase.amount, 2);
  assert.equal(withCase.amount, 3);
  assert.deepEqual(adjacent, { status: "unverified" });
});

test("ignores display labels when comparing weight evidence", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const { inventory } = sources.find((s: { id: string }) => s.id === scope);
  for (const entry of inventory.entries) entry.label = "Updated display name";
  w.save(sources, "sources");
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).withCase.amount, 3);
});
