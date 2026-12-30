import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

function workspace(t: TestContext) {
  return propertyWorkspace(t, "reference-review", "ward-pointers");
}

test("reopens the four selected positions with one confirmed mention and two open questions", (t) => {
  const w = workspace(t);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  const result = JSON.parse(first.stdout);
  assert.equal(result.status, "closed");
  assert.equal(result.scope, "guide-v1-en-lantern");
  assert.equal(result.item, "ward");
  assert.deepEqual(result.counts, {
    confirmed: 1,
    absent: 1,
    disputed: 1,
    deferred: 1,
    unexamined: 0,
    recheck: 0,
  });
  assert.equal(result.entries.length, 4);
  const [opening, scaling, table, note] = result.entries;
  assert.equal(opening.status, "confirmed");
  assert.equal(opening.mention.id, "ward-first");
  assert.equal(opening.mention.target.id, "sense-01");
  assert.equal(opening.mention.position.page, "8");
  assert.equal(scaling.status, "absent");
  assert.equal(scaling.position.page, "9");
  assert.match(scaling.reason, /recipient/);
  assert.equal(table.status, "disputed");
  assert.equal(table.position.table, "progression");
  assert.equal(table.position.cell, "r1c2");
  assert.equal(table.mention, "ward-measure");
  assert.equal(table.target, undefined);
  assert.deepEqual(
    table.candidates.map(
      (c: { definition: { item: string } }) => c.definition.item,
    ),
    ["unit-entry", "lantern-care"],
  );
  assert.match(table.reason, /equal/);
  assert.match(table.needed, /publisher/);
  assert.equal(note.status, "deferred");
  assert.equal(note.position.item, "progression-note");
  assert.equal(note.position.cell, "r1c2");
  assert.match(note.reason, /marker/);
  assert.equal(w.read().stdout, first.stdout);
});

type Workspace = ReturnType<typeof workspace>;

test("keeps the same evidence when display labels and file order change", (t) => {
  const w = workspace(t);
  const original = w.read();
  const sources = w.load("sources");
  const entries = sources[0].inventory.entries;
  entries.find((e: { kind: string }) => e.kind === "row").label =
    "New row label";
  entries.reverse();
  w.save(sources, "sources");
  const refs = w.load("term-references");
  refs.mentions.reverse();
  refs.permissions.reverse();
  w.save(refs, "term-references");
  const reopened = w.read();
  assert.equal(reopened.status, 0, reopened.stderr);
  assert.equal(reopened.stdout, original.stdout);
});

test("withholds the negative finding if its review log is really an option comparison", (t) => {
  const w = workspace(t);
  const saved = w.load();
  const refs = w.load("term-references");
  saved.scaling.ref = refs.mentions[4].assertions[0].ref;
  saved.scaling.basis = "pending";
  w.save(saved);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /scaling.*independent review/);
  assert.doesNotMatch(result.stderr, /[a-f0-9]{64}/);
});
function reopen(w: Workspace, expected = 0) {
  const read = w.read();
  assert.equal(read.status, expected, read.stderr);
  return JSON.parse(read.stdout);
}

for (const part of ["scaling", "footnote"]) {
  test(
    "keeps an unexamined " +
      part +
      " distinct from checked absence and deferral",
    (t) => {
      const w = workspace(t);
      const review = w.load();
      delete review[part];
      w.save(review);
      const rejected = w.read();
      assert.equal(rejected.status, 1);
      assert.match(rejected.stderr, /closure.*unexamined/);
      const incomplete = JSON.parse(rejected.stdout);
      assert.equal(incomplete.status, "open");
      assert.equal(incomplete.counts.unexamined, 1);
      assert.equal(
        incomplete.entries.find((e: { part: string }) => e.part === part)
          .status,
        "unexamined",
      );
      delete review.closure;
      w.save(review);
      assert.deepEqual(reopen(w), incomplete);
    },
  );
}

test("rechecks just the negative finding and closes the same four positions once after renewal", (t) => {
  const w = workspace(t);
  const old = reopen(w);
  const refs = w.load("term-references");
  const permission = refs.permissions.find(
    (p: { paragraph: number }) => p.paragraph === 2,
  );
  const record = permission.decisions[2];
  permission.decisions.push({
    id: "withdraw",
    supersedes: record.id,
    use: "record",
    result: "excluded",
    reason: "PRIVATE SENTINEL",
  });
  w.save(refs, "term-references");
  const denied = w.read();
  assert.equal(denied.status, 1);
  assert.match(denied.stderr, /scaling.*p\. 9.*record permission excluded/);
  assert.doesNotMatch(
    denied.stderr + denied.stdout,
    /PRIVATE SENTINEL|recipient increment|FG-R15/,
  );
  const blocked = JSON.parse(denied.stdout);
  assert.equal(blocked.status, "open");
  assert.equal(blocked.counts.recheck, 1);
  assert.equal(blocked.entries[1].status, "recheck");
  assert.deepEqual(blocked.entries[0], old.entries[0]);
  assert.deepEqual(blocked.entries.slice(2), old.entries.slice(2));
  permission.decisions.push({ ...record, id: "renew", supersedes: "withdraw" });
  w.save(refs, "term-references");
  assert.deepEqual(reopen(w, 1), blocked);
  const saved = w.load();
  saved.scaling.ref = "FG-R18";
  saved.scaling.basis = "pending";
  w.save(saved);
  saved.checks.push(pending(w, "scaling"));
  delete saved.scaling.basis;
  w.save(saved);
  const checked = reopen(w, 1);
  assert.equal(checked.status, "open");
  assert.equal(checked.entries[1].status, "absent");
  saved.closure.basis = "pending";
  w.save(saved);
  const reused = w.read();
  assert.match(reused.stderr, /closure.*fresh review/);
  assert.doesNotMatch(reused.stderr, /[a-f0-9]{64}/);
  assert.equal(JSON.parse(reused.stdout).status, "open");
  saved.closure = { ref: "FG-R19", basis: "pending" };
  w.save(saved);
  saved.checks.push(pending(w, "closure"));
  delete saved.closure.basis;
  w.save(saved);
  const closed = reopen(w);
  assert.equal(closed.status, "closed");
  assert.equal(closed.entries.length, 4);
  assert.deepEqual(closed.counts, old.counts);
  assert.deepEqual(reopen(w), closed);
  assert.equal(w.check().status, 0);

  // Completed checks keep their log references after renewal. A later
  // footnote comparison cannot displace the current or a previous check.
  const marker = refs.mentions[5];
  for (const ref of [
    old.entries[1].ref,
    old.closure,
    closed.entries[1].ref,
    closed.closure,
  ]) {
    marker.review.ref = "  " + ref + " ";
    marker.basis = "pending";
    w.save(refs, "term-references");
    const citation = w.check("term-references", "beacon");
    assert.match(citation.stderr, /mentions\[5\].*fresh comparison/);
    assert.doesNotMatch(citation.stderr, /[a-f0-9]{64}/);
    assert.equal(JSON.parse(citation.stdout).length, 2);
    const audit = w.check();
    assert.equal(audit.status, 1);
    assert.match(audit.stderr, /mentions\[5\].*fresh comparison/);
    assert.doesNotMatch(audit.stderr, /[a-f0-9]{64}/);
    assert.deepEqual(reopen(w), closed);
  }
});

function pending(w: Workspace, part: string) {
  const result = w.read();
  const match = result.stderr.match(
    new RegExp(
      "review\\." + part + ".*record log ([a-f0-9]{64}) basis ([a-f0-9]{64})",
    ),
  );
  assert.ok(match, result.stderr);
  return { logId: match[1], basis: match[2] };
}

test("reopens only the disputed reading after a table correction changes", (t) => {
  const w = workspace(t);
  const before = reopen(w);
  const sources = w.load("sources");
  sources[0].evidence[0].contribution = "Revised simulated table correction";
  w.save(sources, "sources");
  const changed = reopen(w, 1);
  assert.equal(changed.status, "open");
  assert.equal(changed.entries[2].status, "recheck");
  assert.deepEqual(changed.entries.slice(0, 2), before.entries.slice(0, 2));
  assert.deepEqual(changed.entries[3], before.entries[3]);
});

test("reopens the opening when only its separate supporting example loses permission", (t) => {
  const w = workspace(t);
  const before = reopen(w);
  const refs = w.load("term-references");
  refs.permissions.find(
    (p: { item: string }) => p.item === "example-c",
  ).decisions = [];
  w.save(refs, "term-references");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /opening.*p\. 8.*confirmed defined term/);
  assert.doesNotMatch(result.stdout, /FG-R1"|worked example/);
  assert.deepEqual(
    JSON.parse(result.stdout).entries.slice(1),
    before.entries.slice(1),
  );
});

test("does not promote a sole permitted candidate or expose the restricted one", (t) => {
  const w = workspace(t);
  const refs = w.load("term-references");
  refs.permissions.find(
    (p: { item: string }) => p.item === "lantern-care",
  ).decisions = [];
  w.save(refs, "term-references");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /table.*p\. 9.*candidates\[1\].*permission open/);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /Maintenance interval|lantern-care/,
  );
  const answer = JSON.parse(result.stdout);
  assert.equal(answer.entries[0].status, "confirmed");
  assert.equal(answer.entries[2].status, "recheck");
  assert.equal(answer.entries[2].target, undefined);
});

test("ignores an editor's independently checked citation for a material conclusion", (t) => {
  const w = workspace(t);
  const before = reopen(w);
  const mentions = w.check("term-references", "ward");
  const requirements = w.load("requirements");
  const conclusion = requirements[0].components.materials.lens.conclusion;
  conclusion.ref =
    "Editor M2, comparison with maintenance on page 7 for the lens conclusion";
  conclusion.basis = "pending";
  w.save(requirements, "requirements");
  const check = () => w.check("requirements", "v-lantern-ward");
  const fresh = check();
  const match = fresh.stderr.match(
    /conclusion\.basis: repeat comparison.* ([a-f0-9]{64})/,
  );
  assert.ok(match, fresh.stderr);
  conclusion.basis = match[1];
  w.save(requirements, "requirements");
  const evidence = check();
  assert.equal(evidence.status, 0, evidence.stderr);
  assert.match(evidence.stdout, /Editor M2/);
  assert.equal(w.check("term-references", "ward").stdout, mentions.stdout);
  assert.deepEqual(reopen(w), before);
});

for (const [label, change, reason] of [
  ["unsupported absence", (r) => delete r.scaling.ref, /scaling.*p\. 9.*ref/],
  [
    "negative finding without a reason",
    (r) => (r.scaling.reason = " "),
    /scaling.*reason/,
  ],
  [
    "opening from another spell",
    (r) => (r.opening.mention = "beacon-first"),
    /opening.*confirmed defined term/,
  ],
  [
    "ordinary use",
    (r) => (r.opening.mention = "ward-second"),
    /opening.*confirmed defined term/,
  ],
  [
    "duplicate mention",
    (r) => (r.table.mention = "ward-first"),
    /table.*distinct mention/,
  ],
  [
    "duplicate reading",
    (r) => (r.table.candidates[1] = r.table.candidates[0]),
    /table.*distinct meaning/,
  ],
  [
    "unsupported target",
    (r) => (r.table.target = "sense-01"),
    /table.*unexpected field/,
  ],
  ["unexplained deferral", (r) => delete r.footnote.reason, /footnote.*reason/],
  ["unexplained dispute", (r) => delete r.table.needed, /table.*needed/],
  ["wrong cell", (r) => (r.range.cell = "r2c2"), /range.*cell/],
  [
    "wrong scope",
    (r) => (r.scope = "guide-v1-de-wacht"),
    /scope.*original spell/,
  ],
  [
    "duplicate closure record",
    (r) => (r.closure = [r.closure, r.closure]),
    /closure.*record/,
  ],
  [
    "reused opening log for absence",
    (r) => Object.assign(r.scaling, { ref: " FG-R1 ", basis: "pending" }),
    /scaling.*independent review/,
  ],
  [
    "reused inspection as closure",
    (r) => Object.assign(r.closure, { ref: r.table.ref, basis: "pending" }),
    /closure.*independent review/,
  ],
] as [string, (r: ReturnType<Workspace["load"]>) => unknown, RegExp][]) {
  test("rejects " + label, (t) => {
    const w = workspace(t);
    const review = w.load();
    change(review);
    w.save(review);
    const result = w.read();
    assert.equal(result.status, 1);
    assert.match(result.stderr, reason);
    assert.doesNotMatch(result.stdout, /"status": "closed"/);
  });
}
