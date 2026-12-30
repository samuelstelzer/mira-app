import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const ward = "v-lantern-ward";
const threshold = (amount: number) => ({
  comparison: "at-least",
  amount,
  currency: "GP",
});

function workspace(t: TestContext) {
  const w = propertyWorkspace(t, "requirements", ward);
  const records = w.load();
  const lens = records[0].components.materials.lens;
  const sources = w.load("sources");
  function save() {
    w.save(records);
    w.save(sources, "sources");
  }
  function review() {
    save();
    const pending = w.read();
    assert.equal(pending.status, 1);
    const basis = pending.stderr.match(
      /lens\.minimum\.comparison\.basis: .* ([a-f0-9]{64})/,
    )?.[1];
    assert.ok(basis, pending.stderr);
    lens.minimum.comparison.basis = basis;
    save();
  }
  return { ...w, lens, source: sources[0], save, review };
}

test("keeps both equally applicable amounts disputed without displacing other findings", (t) => {
  const w = dispute(t);
  w.review();
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const { components, targets } = JSON.parse(result.stdout);
  const lens = components.materials.lens;
  assert.equal(lens.status, "incomplete");
  assert.equal(lens.minimum.status, "disputed");
  assert.equal(lens.minimum.value, undefined);
  assert.match(lens.minimum.needed, /Publisher/);
  assert.match(lens.minimum.reason, /equally/);
  const [original, schedule] = lens.minimum.observations;
  assert.deepEqual(original.value, threshold(7));
  assert.equal(original.position.page, "8");
  assert.deepEqual(schedule.value, threshold(9));
  assert.equal(schedule.source.id, "lens-schedule");
  assert.equal(lens.quantity.status, "confirmed");
  assert.equal(targets.count.value.amount, 2);
  assert.equal(w.check().status, 0);
});

function dispute(t: TestContext) {
  const w = workspace(t);
  w.source.evidence = w.source.evidence.filter(
    (e: { id: string }) => e.id !== "lens-fix",
  );
  const comparison = (w.lens.minimum.comparison = {
    decision: "record-schedule",
    ref: "R18, first printing, schedule checked against paragraph",
    evidence: "lens-schedule",
    value: threshold(9),
    reason: "Two equally authoritative thresholds",
    needed: "Publisher correction for the first printing",
    basis: "pending",
  } as Record<string, unknown>);
  const schedule = w.source.evidence.find(
    (e: { id: string }) => e.id === "lens-schedule",
  );
  return { ...w, comparison, schedule };
}

test("separates indoor and outdoor thresholds instead of presenting a dispute", (t) => {
  const w = dispute(t);
  w.schedule.schedule.condition = "outdoors";
  w.comparison.originalCondition = "indoors";
  delete w.comparison.needed;
  w.review();
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const { minimum } = JSON.parse(result.stdout).components.materials.lens;
  assert.equal(minimum.value, undefined);
  assert.deepEqual(minimum.cases, [
    { condition: "indoors", value: threshold(7) },
    { condition: "outdoors", value: threshold(9) },
  ]);
});

test("a second register of the scan neither votes nor adds another fact", (t) => {
  const w = dispute(t);
  w.review();
  const before = w.read();
  assert.equal(before.status, 0, before.stderr);
  w.source.captures.push({ ...w.source.captures[1], id: "index-other" });
  w.save();
  assert.equal(w.read().stdout, before.stdout);
});

test("an erratum for a different printing cannot settle the dispute", (t) => {
  const w = dispute(t);
  w.review();
  const before = w.read();
  assert.equal(before.status, 0, before.stderr);
  w.source.evidence.push({ ...correction, revision: "Second printing" });
  w.save();
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, before.stdout);
});

const correction = {
  id: "lens-fix",
  kind: "schedule-erratum",
  appliesTo: "guide-v1-en-lantern",
  ref: "Lantern Press, notice S1a, schedule S1, row 2.1",
  contribution: "Corrects only the inserted lens threshold",
  corrects: "lens-schedule",
  revision: "First printing",
};

test("a governing correction requires rechecking only the threshold and recovers one answer", (t) => {
  const w = dispute(t);
  w.review();
  const before = JSON.parse(w.read().stdout);
  const duration = w.check("duration", ward);
  assert.equal(duration.status, 0, duration.stderr);
  w.source.evidence.push(correction);
  w.save();
  const stale = w.read();
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /lens.minimum.comparison.*correction/);
  const partial = JSON.parse(stale.stdout);
  assert.deepEqual(partial.components.materials.lens.minimum, {
    status: "unverified",
  });
  assert.deepEqual(partial.targets, before.targets);
  delete w.comparison.needed;
  w.comparison.ref = "R19, rechecked S1a and page 8";
  w.comparison.reason = "S1a replaces the insert amount for this printing only";
  w.comparison.correction = {
    evidence: "lens-fix",
    from: threshold(9),
    to: threshold(7),
  };
  w.review();
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(w.read().stdout, result.stdout);
  const { components, targets } = JSON.parse(result.stdout);
  const minimum = components.materials.lens.minimum;
  assert.equal(minimum.status, "confirmed");
  assert.deepEqual(minimum.value, threshold(7));
  assert.equal(minimum.observations.length, 2);
  assert.equal(minimum.observations[0].position.page, "8");
  assert.equal(minimum.observations[1].source.id, "lens-schedule");
  assert.deepEqual(minimum.observations[1].value, threshold(9));
  assert.equal(minimum.correction.source.ref, correction.ref);
  assert.deepEqual(minimum.correction.from, threshold(9));
  assert.deepEqual(minimum.correction.to, threshold(7));
  assert.match(minimum.reason, /S1a/);
  assert.deepEqual(targets, before.targets);
  assert.equal(w.check("duration", ward).stdout, duration.stdout);
  assert.equal(w.check().status, 0);
});

test("withholds the threshold when a separate schedule permission is withdrawn", (t) => {
  const w = workspace(t);
  w.source.decisions.push({
    id: "withdraw-schedule",
    use: "material-schedule",
    supersedes: "record-schedule",
    result: "excluded",
    reason: "PRIVATE SENTINEL",
  });
  w.save();
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /lens.minimum.comparison.decision/);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /PRIVATE SENTINEL|S1a|lens-schedule/,
  );
  const { components, targets } = JSON.parse(result.stdout);
  assert.deepEqual(components.materials.lens.minimum, { status: "unverified" });
  assert.equal(targets.count.status, "confirmed");
});

test("rejects two simultaneous confirmations instead of accepting an unrecorded conflict", (t) => {
  const w = dispute(t);
  delete w.comparison.needed;
  w.save();
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /lens.minimum.comparison.needed: incompatible/);
  assert.doesNotMatch(result.stderr, /repeat comparison/);
  assert.deepEqual(
    JSON.parse(result.stdout).components.materials.lens.minimum,
    { status: "unverified" },
  );
});

test("merges matching observations and rejects a spurious dispute", (t) => {
  const w = dispute(t);
  w.comparison.value = threshold(7);
  w.save();
  assert.match(w.read().stderr, /only disputed/);
  delete w.comparison.needed;
  w.comparison.reason = "Both locations agree";
  w.review();
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const { minimum } = JSON.parse(result.stdout).components.materials.lens;
  assert.equal(minimum.status, "confirmed");
  assert.deepEqual(minimum.value, threshold(7));
  assert.equal(minimum.observations.length, 2);
});

for (const [label, change, reason] of [
  ["missing comparison", (m) => delete m.comparison, /expected a record/],
  [
    "index as authority",
    (m) => (m.comparison.evidence = "index-current"),
    /decision/,
  ],
  [
    "predecessor",
    (_, s) => (s.schedule.occurrence = "o-ward-legacy"),
    /occurrence/,
  ],
  ["foreign printing", (_, s) => (s.schedule.revision = "Reprint"), /printing/],
  ["different material", (_, s) => (s.schedule.minimumOf = "dust"), /evidence/],
  [
    "unresolved authority",
    (_, s) => (s.question = "Is it binding?"),
    /binding/,
  ],
  [
    "overlapping conditions",
    (_, s) => (s.schedule.condition = "indoors"),
    /conditions/,
  ],
  [
    "wrong denomination",
    (m) => (m.comparison.value.currency = "SP"),
    /minimum in GP/,
  ],
  [
    "unrelated correction",
    (m) => (m.comparison.correction.evidence = "e1"),
    /correction/,
  ],
  [
    "wrong printing for the correction",
    (_, s, c) => (c.revision = "Second printing"),
    /correction/,
  ],
  ["changed notice", (_, s, c) => (c.ref = "S1b, revised notice"), /basis/],
  [
    "wrong original amount",
    (m) => (m.comparison.correction.from.amount = 8),
    /observed/,
  ],
  [
    "unresolved difference after correction",
    (m) => (m.comparison.correction.to.amount = 6),
    /incompatible/,
  ],
  [
    "missing correction unit",
    (m) => delete m.comparison.correction.to.currency,
    /currency/,
  ],
  ["detached reason", (m) => delete m.comparison.reason, /reason/],
] as [
  string,
  (minimum: any, schedule: any, correction: any) => void,
  RegExp,
][]) {
  test("rejects " + label + " without a settled threshold", (t) => {
    const w = workspace(t);
    const byId = (id: string) =>
      w.source.evidence.find((e: { id: string }) => e.id === id);
    change(w.lens.minimum, byId("lens-schedule"), byId("lens-fix"));
    w.save();
    const result = w.read();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /guide-v1-en-lantern.*lens.minimum.comparison/);
    assert.match(result.stderr, reason);
    assert.deepEqual(
      JSON.parse(result.stdout).components.materials.lens.minimum,
      { status: "unverified" },
    );
  });
}

test("preserves a reviewed gap without requiring a comparison to an unpermitted schedule row", (t) => {
  const w = workspace(t);
  const entry = w.source.evidence.find(
    (e: { id: string }) => e.id === "lens-schedule",
  );
  w.source.evidence.push({
    ...entry,
    id: "sand-schedule",
    ref: "Insert S1, supplementary star sand row",
    schedule: { ...entry.schedule, minimumOf: "star-sand" },
  });
  w.save();
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const { materials } = JSON.parse(result.stdout).components;
  assert.equal(materials["star-sand"].minimum.status, "unknown");
  assert.match(materials["star-sand"].minimum.needed, /copy 17/);
  assert.equal(materials.lens.minimum.status, "confirmed");
  const audit = w.check();
  assert.equal(audit.status, 0, audit.stderr);
  assert.doesNotMatch(
    audit.stdout,
    /sand-schedule|supplementary star sand row/,
  );
  const [report] = JSON.parse(audit.stdout);
  assert.equal(report.schedules[0].id, "lens-schedule");
  assert.equal(report.scheduleCorrections[0].id, "lens-fix");
});

test("withholds both schedule and correction from the audit after schedule permission is withdrawn", (t) => {
  const w = propertyWorkspace(t, "requirements", ward);
  const sources = w.load("sources");
  sources[0].decisions.push({
    id: "withdraw",
    use: "material-schedule",
    supersedes: "record-schedule",
    result: "excluded",
    reason: "Use no longer allowed",
  });
  w.save(sources, "sources");
  w.save(w.load().slice(1));
  const result = w.check();
  assert.equal(result.status, 0, result.stderr);
  const [report] = JSON.parse(result.stdout);
  assert.deepEqual(report.schedules, []);
  assert.deepEqual(report.scheduleCorrections, []);
  assert.doesNotMatch(result.stdout, /lens-schedule|lens-fix|S1a/);
});

test("keeps an unlisted competing schedule in the internal conflict check", (t) => {
  const w = workspace(t);
  const row = w.source.evidence.find(
    (e: { id: string }) => e.id === "lens-schedule",
  );
  w.source.evidence.push({
    ...row,
    id: "second-insert",
    ref: "PRIVATE SENTINEL",
  });
  w.save();
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /lens.minimum.comparison.evidence/);
  assert.deepEqual(
    JSON.parse(result.stdout).components.materials.lens.minimum,
    { status: "unverified" },
  );
  assert.doesNotMatch(
    result.stderr + result.stdout,
    /second-insert|PRIVATE SENTINEL/,
  );
});

test("hides an unlisted correction including references from a permitted schedule", (t) => {
  const w = propertyWorkspace(t, "requirements", ward);
  const sources = w.load("sources");
  const [original] = sources;
  original.terms.find(
    (term: { use: string }) => term.use === "material-schedule",
  ).supplements = ["lens-schedule"];
  const row = original.evidence.find(
    (e: { id: string }) => e.id === "lens-schedule",
  );
  row.conflictsWith = "lens-fix";
  row.question = "Which printing is applicable?";
  w.save(sources, "sources");
  w.save(w.load().slice(1));
  const result = w.check();
  assert.equal(result.status, 0, result.stderr);
  const [report] = JSON.parse(result.stdout);
  assert.deepEqual(report.scheduleCorrections, []);
  assert.equal(report.schedules[0].id, "lens-schedule");
  assert.doesNotMatch(result.stdout, /lens-fix/);
});
