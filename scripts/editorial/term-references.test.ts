import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";
import { assess } from "./assessment.ts";
import { checkTermReferences } from "./term-references.ts";
import { digest } from "./evidence-digest.ts";
import { parse } from "yaml";
import { readFileSync } from "node:fs";

function fixture(name = "term-references") {
  const data = parse(
    readFileSync(
      new URL("../../editorial/" + name + ".yaml", import.meta.url),
      "utf8",
    ),
  );
  // Isolate direct readings from option and cross-printing reviews.
  if (name === "term-references")
    data.mentions = data.mentions.filter(
      (m: { assertions?: unknown; printed?: unknown }) =>
        !m.assertions && !m.printed,
    );
  return data;
}

test("traces only the unit in the opening to a shared sense without copying wording", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const [unit, timber] = JSON.parse(result.stdout);
  assert.equal(unit.id, "ward-first");
  assert.equal(unit.position.page, "8");
  assert.equal(unit.position.paragraph, 1);
  assert.equal(unit.position.occurrence, 1);
  assert.equal(unit.position.rulesEdition, "2024");
  assert.equal(unit.position.copy.revision, "First printing");
  assert.equal(unit.position.copy.language, "en");
  assert.equal(unit.position.copy.publication, "Field Guide");
  assert.equal(unit.position.copy.version, "1");
  assert.equal(unit.target.id, "sense-01");
  assert.equal(unit.target.binding, "general");
  assert.equal(unit.target.definition.page, "6");
  assert.match(unit.target.meaning, /light/);
  assert.match(unit.review.reason, /count/);
  assert.equal(timber.id, "ward-second");
  assert.equal(timber.position.occurrence, 2);
  assert.equal(timber.review.reading, "ordinary");
  assert.match(timber.review.reason, /support/);
  assert.equal(timber.target, undefined);
  assert.doesNotMatch(result.stdout, /wording|excerpt/i);
});

test("preserves unique positions and the shared target through renaming and reordering", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const refs = w.load();
  const sources = w.load("sources");
  sources[0].inventory.entries[1].label = "Revised display name";
  sources[0].inventory.entries.reverse();
  sources.find(
    (s: { id: string }) => s.id === "guide-v1-en-units",
  ).inventory.entries[1].label = "Alternative label";
  w.save(sources, "sources");
  refs.mentions.reverse();
  refs.permissions.reverse();
  w.save(refs);
  const ward = w.read();
  const beacon = w.read("beacon");
  assert.equal(ward.status, 0, ward.stderr);
  assert.equal(beacon.status, 0, beacon.stderr);
  const found = JSON.parse(ward.stdout);
  assert.deepEqual(
    found.map((r: { id: string }) => r.id),
    ["ward-first", "ward-second", "ward-options", "ward-shade", "ward-margin"],
  );
  const second = JSON.parse(beacon.stdout);
  assert.deepEqual(
    second.map((r: { id: string }) => r.id),
    ["beacon-first", "beacon-marker", "beacon-reminder"],
  );
  assert.equal(second[0].id, "beacon-first");
  assert.deepEqual(second[0].target, found[0].target);
  assert.equal(second[0].position.page, "9");
  assert.equal(w.read().stdout, ward.stdout);
});

for (const [what, change, reason] of [
  [
    "missing comparison",
    (r) => delete r.mentions[0].review,
    /mentions\[0\].*review/,
  ],
  [
    "duplicate identity",
    (r) => (r.mentions[1].id = r.mentions[0].id),
    /mentions\[1\].*duplicate/,
  ],
  [
    "duplicate position",
    (r) => (r.mentions[1].occurrence = 1),
    /mentions\[1\].*duplicate position/,
  ],
  [
    "foreign paragraph",
    (r) => (r.permissions[0].paragraph = 2),
    /mentions\[0\].*citation.*scope/,
  ],
  [
    "foreign definition scope",
    (r) => (r.senses[0].scope = "guide-v1-en-chapter-three"),
    /mentions\[0\].*definition.*scope/,
  ],
  [
    "foreign support",
    (r) => (r.mentions[0].review.support.scope = r.mentions[0].scope),
    /mentions\[0\].*support.*scope/,
  ],
  [
    "word match",
    (r) => (r.mentions[0].review.reading = "match"),
    /mentions\[0\].*contextual/,
  ],
  [
    "index hit",
    (r) => (r.mentions[0].review.reading = "index"),
    /mentions\[0\].*contextual/,
  ],
  [
    "foreign transcript",
    (r) => (r.mentions[0].review.wording = { scope: "other", ref: "log" }),
    /mentions\[0\].*wording scope/,
  ],
  [
    "unverified transcript",
    (r) =>
      (r.mentions[0].review.wording = {
        scope: r.mentions[0].scope,
        ref: "old",
      }),
    /mentions\[0\].*wording review/,
  ],
  [
    "changed definition",
    (r) => (r.senses[0].meaning = "PRIVATE SENTINEL"),
    /mentions\[0\].*repeat comparison/,
  ],
  [
    "misplaced definition",
    (r) => (r.senses[0].item = "progression"),
    /mentions\[0\].*definition/,
  ],
] as [string, (data: ReturnType<typeof fixture>) => unknown, RegExp][]) {
  test("rejects " + what + " without quoting it", (t) => {
    const w = propertyWorkspace(t, "term-references", "ward");
    const refs = w.load();
    change(refs);
    w.save(refs);
    const failure = w.check();
    assert.equal(failure.status, 1);
    assert.match(failure.stderr, reason);
    assert.doesNotMatch(
      failure.stderr + failure.stdout,
      /PRIVATE SENTINEL|countable unit|counts illumination/,
    );
  });
}

const { reports } = assess(fixture("sources"));
function direct(refs: ReturnType<typeof fixture>) {
  return checkTermReferences(
    refs,
    {
      reports,
      variants: [],
      drafts: () => assert.fail("direct comparison opened drafts"),
    },
    "ward",
  );
}

for (const [index, role] of [
  [0, "citation"],
  [2, "definition"],
  [3, "support"],
] as const) {
  for (const use of ["inventory only", "identify", "compare", "record"]) {
    test(
      "withholds the " + role + " with " + use + " missing or insufficient",
      () => {
        const refs = fixture();
        const grants = refs.permissions[index];
        grants.decisions = grants.decisions.filter(
          (d: { use: string }) => use !== "inventory only" && d.use !== use,
        );
        const { issues, results } = direct(refs);
        assert.match(issues.join(" "), new RegExp(role + ".*permission open"));
        assert.deepEqual(
          results.map((r) => r.id),
          index === 0 ? [] : ["ward-second", "ward-shade"],
        );
      },
    );
  }
}

test("isolates an unreviewed restriction on the definition from the ordinary use", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const refs = w.load();
  const target = refs.permissions[2];
  target.terms.push({
    ...target.terms[2],
    id: "prohibition",
    effect: "prohibits",
    ref: "PRIVATE SENTINEL",
  });
  w.save(refs);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unreviewed restriction/);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /PRIVATE SENTINEL|countable unit|sense-01/,
  );
  assert.match(result.stdout, /ward-second/);
  assert.equal(w.check().status, 1);
});

test("withdraws both links, retains the independent finding and requires new comparisons after renewal", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const refs = w.load();
  // Only the two general links share this sense. Fixed pointers have their own reviews.
  refs.mentions = refs.mentions.filter(
    (m: { printed?: unknown }) => !m.printed,
  );
  const target = refs.permissions[2];
  target.decisions.push({
    id: "withdraw",
    supersedes: "allow-record",
    use: "record",
    result: "excluded",
    reason: "PRIVATE SENTINEL",
  });
  w.save(refs);
  const denied = w.read();
  assert.equal(denied.status, 1);
  assert.match(
    denied.stderr,
    /mentions\[0\].*definition.*record permission excluded/,
  );
  assert.doesNotMatch(
    denied.stderr + denied.stdout,
    /PRIVATE SENTINEL|countable unit|counts illumination|sense-01/,
  );
  assert.equal(JSON.parse(denied.stdout)[0].id, "ward-second");
  const other = w.read("beacon");
  assert.equal(other.status, 1);
  assert.deepEqual(
    JSON.parse(other.stdout).map((r: { id: string }) => r.id),
    ["beacon-marker", "beacon-reminder"],
  );
  assert.doesNotMatch(other.stdout, /sense-01|counts light/);
  const original = structuredClone(refs);
  refs.senses = [];
  const affected = [0, 2];
  for (const i of affected) {
    const m = refs.mentions[i];
    m.retired = [digest(m.review.ref)];
    m.withdrawn = "definition";
    delete m.review;
    delete m.basis;
  }
  w.save(refs);
  const restricted = w.read();
  assert.equal(restricted.status, 0, restricted.stderr);
  assert.equal(JSON.parse(restricted.stdout)[0].status, "withheld");
  // The same unit also supports two positions in the separate bounded review.
  const affectedReview = w.check("reference-review", "ward-pointers");
  assert.equal(affectedReview.status, 1);
  assert.deepEqual(
    JSON.parse(affectedReview.stdout).entries.map(
      (e: { status: string }) => e.status,
    ),
    ["recheck", "absent", "recheck", "deferred"],
  );
  assert.doesNotMatch(
    affectedReview.stdout + affectedReview.stderr,
    /PRIVATE SENTINEL|countable unit|sense-01/,
  );
  assert.equal(w.check().status, 1);
  w.removeReferenceReview();
  assert.equal(w.check().status, 0);
  target.decisions.push({
    ...target.decisions[2],
    id: "renew",
    supersedes: "withdraw",
  });
  w.save(refs);
  assert.equal(JSON.parse(w.read().stdout)[0].status, "withheld");
  refs.senses = original.senses;
  for (const i of affected) {
    const m = refs.mentions[i];
    delete m.withdrawn;
    m.review = original.mentions[i].review;
    m.basis = "pending";
  }
  w.save(refs);
  assert.match(w.read().stderr, /fresh comparison/);
  for (const i of affected) refs.mentions[i].review.ref = "new-" + i;
  w.save(refs);
  const pending = w.check();
  for (const i of affected) {
    const line = pending.stderr
      .split("\n")
      .find((s) => s.includes("mentions[" + i + "]"));
    const basis = line?.match(/[a-f0-9]{64}/)?.[0];
    assert.ok(basis, pending.stderr);
    refs.mentions[i].basis = basis;
  }
  w.save(refs);
  assert.equal(w.check().status, 0);
  for (const spell of ["ward", "beacon"])
    assert.equal(JSON.parse(w.read(spell).stdout)[0].target.id, "sense-01");
});

for (const change of ["table", "opening", "unlocated"]) {
  test(
    "checks the scope of a correction on direct comparison: " + change,
    () => {
      const sources = fixture("sources");
      const spell = sources[0];
      if (change === "table")
        spell.evidence.find((e: { id: string }) => e.id === "e1").contribution =
          "Revised table correction";
      if (change === "opening") spell.excerptParts[0].correction = "e1";
      if (change === "unlocated") delete spell.excerptParts[2].correction;
      const updated = assess(sources);
      assert.deepEqual(updated.findings, []);
      const check = (item: string) =>
        checkTermReferences(
          fixture(),
          {
            reports: updated.reports,
            variants: [],
            drafts: () => assert.fail("direct comparison opened drafts"),
          },
          item,
        );
      const ward = check("ward");
      if (change === "table") {
        assert.deepEqual(ward.issues, []);
        assert.equal(ward.results.length, 3);
      } else {
        assert.equal(ward.results.length, 0);
        assert.equal(ward.issues.length, 3);
        assert.match(ward.issues[0], /repeat comparison/);
      }
      const beacon = check("beacon");
      assert.equal(beacon.results.length, change === "opening" ? 3 : 1);
      assert.equal(beacon.results[0].id, "beacon-first");
    },
  );
}
