import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

function workspace(t: TestContext) {
  const w = propertyWorkspace(t, "term-references", "ward");
  return { ...w, review: () => w.check("reference-review", "ward-pointers") };
}
const proof = /[a-f0-9]{64}/;
function ids(output: string) {
  return JSON.parse(output).map((m: { id: string }) => m.id);
}
function states(output: string) {
  return JSON.parse(output).entries.map((m: { status: string }) => m.status);
}

test("a withheld inventory comparison still reserves its log without disclosing it", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const source = sources.find(
    (s: { id: string }) => s.id === "guide-v1-de-units",
  );
  source.decisions.push({
    id: "withdraw",
    supersedes: "locate-unit",
    use: "inventory",
    result: "excluded",
    reason: "Withdrawn",
  });
  source.inventory.comparison.ref = "WITHHELD INVENTORY SENTINEL";
  w.save(sources, "sources");
  const old = w.review();
  assert.equal(old.status, 0, old.stderr);
  const ref = "  WITHHELD  INVENTORY\nSENTINEL ";
  const savedReferences = w.load();
  const refs = structuredClone(savedReferences);
  refs.mentions[5].review.ref = ref;
  refs.mentions[5].basis = "pending";
  w.save(refs);
  const citation = w.read("beacon");
  assert.match(citation.stderr, /fresh comparison/);
  assert.doesNotMatch(citation.stderr, proof);
  assert.doesNotMatch(citation.stdout + citation.stderr, /SENTINEL/);
  // The bounded review must reject the inventory log even without another
  // mention claiming it.
  w.save(savedReferences);
  assert.equal(w.review().status, 0);
  const saved = w.load("reference-review");
  for (const part of ["scaling", "table", "closure"]) {
    const changed = structuredClone(saved);
    Object.assign(changed[part], { ref, basis: "pending" });
    w.save(changed, "reference-review");
    const denied = w.review();
    assert.match(denied.stderr, /independent review/);
    assert.doesNotMatch(denied.stderr, proof);
    assert.doesNotMatch(denied.stdout + denied.stderr, /SENTINEL/);
    assert.equal(JSON.parse(denied.stdout).status, "open");
  }
  const audit = w.check();
  assert.equal(audit.status, 1);
  assert.doesNotMatch(audit.stderr + audit.stdout, /SENTINEL/);
  assert.doesNotMatch(audit.stderr, proof);
});

for (const stage of [
  "correction",
  "corrected",
  "comparison",
  "recheck",
  "resolution",
]) {
  test(
    "an unrelated footnote cannot displace the existing " + stage + " log",
    (t) => {
      const w = workspace(t);
      const refs = w.load();
      const owner = refs.mentions.find(
        (m: Record<string, unknown>) => m[stage],
      );
      const marker = refs.mentions[5];
      marker.review.ref = "  " + owner[stage].ref.replaceAll(" ", "   ") + " ";
      marker.basis = "pending";
      refs.mentions.reverse();
      w.save(refs);
      const result = w.read("beacon");
      assert.equal(result.status, 1);
      assert.match(result.stderr, /fresh comparison/);
      assert.doesNotMatch(result.stderr, proof);
      assert.deepEqual(ids(result.stdout), ["beacon-first", "beacon-reminder"]);
      const en = w.read();
      const de = w.read("wacht");
      assert.equal(en.status, 0, en.stderr);
      assert.equal(de.status, 0, de.stderr);
      assert.equal(JSON.parse(en.stdout)[4].target.id, "lantern-care");
      assert.equal(JSON.parse(de.stdout)[0].comparison.result, "divergent");
      const audit = w.check();
      assert.equal(audit.status, 1);
      assert.match(audit.stderr, /fresh comparison/);
      assert.doesNotMatch(audit.stderr, proof);
    },
  );
}
test("a stale reading cannot displace a verified correction in either order", (t) => {
  const w = workspace(t);
  const refs = w.load();
  refs.mentions[5].review.ref = refs.mentions[8].correction.ref;
  for (const mentions of [refs.mentions, refs.mentions.toReversed()]) {
    w.save({ ...refs, mentions });
    const beacon = w.read("beacon");
    assert.match(beacon.stderr, /fresh comparison/);
    assert.doesNotMatch(beacon.stderr, proof);
    const ward = w.read();
    assert.equal(ward.status, 0, ward.stderr);
    assert.equal(JSON.parse(ward.stdout)[4].target.id, "lantern-care");
  }
});

test("two pending log claims in different roles cannot issue either proof", (t) => {
  const w = workspace(t);
  const refs = w.load();
  Object.assign(refs.mentions[7].resolution, {
    ref: "Shared inspection",
    basis: "pending",
  });
  refs.mentions[5].review.ref = "Shared inspection";
  refs.mentions[5].basis = "pending";
  w.save(refs);
  const audit = w.check();
  assert.equal(audit.status, 1);
  assert.doesNotMatch(audit.stderr, proof);
  assert.match(audit.stderr, /mentions\[5\].*fresh comparison/);
  assert.match(audit.stderr, /mentions\[7\].*fresh comparison/);
});

test("a broken local citation blocks only its own record", (t) => {
  const w = workspace(t);
  const old = w.read("old-ward"),
    ward = w.read(),
    closed = w.review();
  const refs = w.load();
  delete refs.mentions[9].printed;
  w.save(refs);
  for (const [result, original] of [
    [w.read("old-ward"), old],
    [w.read(), ward],
    [w.review(), closed],
  ]) {
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, original.stdout);
  }
  for (const failure of [w.read("wacht"), w.check()]) {
    assert.equal(failure.status, 1);
    assert.match(failure.stderr, /mentions\[9\].*definition citation/);
  }
});

test("an invalid original blocks the dependent comparison but retains the German pointer", (t) => {
  const w = workspace(t);
  const refs = w.load();
  refs.mentions[8].occurrence = 0;
  w.save(refs);
  const result = w.read("wacht");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /mentions\[8\].*occurrence/);
  const [local] = JSON.parse(result.stdout);
  assert.equal(local.target.id, "einheit");
  assert.equal(local.comparison, undefined);
  assert.equal(w.review().status, 0);
  assert.equal(ids(w.read().stdout).length, 4);
});

test("an option colliding with a sense blocks both claims and dependent readings only", (t) => {
  const w = workspace(t);
  const refs = w.load();
  refs.mentions[4].assertions[0].id = refs.senses[0].id;
  w.save(refs);
  const beacon = w.read("beacon");
  assert.equal(beacon.status, 1);
  assert.deepEqual(ids(beacon.stdout), ["beacon-marker", "beacon-reminder"]);
  assert.match(beacon.stderr, /assertions\[0\].*senses\[0\]/);
  const ward = w.read();
  assert.match(ward.stderr, /duplicate assertion/);
  const links = JSON.parse(ward.stdout);
  assert.equal(links.length, 4);
  assert.deepEqual(
    links[1].assertions.map((a: { id: string }) => a.id),
    ["ward-duty"],
  );
  assert.deepEqual(states(w.review().stdout), [
    "recheck",
    "absent",
    "disputed",
    "deferred",
  ]);
  assert.equal(w.read("old-ward").status, 0);
  assert.equal(w.check().status, 1);
});

for (const id of ["ward-first", "sense-01", "ward-lamp"]) {
  test(
    "a table mention cannot claim " + id + " in a single lookup or the audit",
    (t) => {
      const w = workspace(t);
      const saved = w.load("reference-review");
      saved.table.mention = id;
      w.save(saved, "reference-review");
      const ward = w.read();
      assert.equal(ward.status, 1);
      assert.match(ward.stderr, /review\.table\.mention/);
      const affected = id !== "ward-lamp";
      const links = JSON.parse(ward.stdout);
      if (affected) assert.equal(links[0].id, "ward-second");
      else
        assert.deepEqual(
          links[2].assertions.map((a: { id: string }) => a.id),
          ["ward-duty"],
        );
      const result = w.review();
      assert.equal(result.status, 1);
      assert.deepEqual(states(result.stdout), [
        affected ? "recheck" : "confirmed",
        "absent",
        "recheck",
        "deferred",
      ]);
      assert.match(result.stderr, /table.*distinct mention/);
      assert.equal(w.read("old-ward").status, 0);
      assert.equal(w.check().status, 1);
    },
  );
}

for (const part of ["footnote", "row", "page"]) {
  test(
    "the identity and citation checks reject the same incorrect correction " +
      part,
    (t) => {
      const w = workspace(t);
      const sources = w.load("sources");
      const spell = sources[0];
      delete spell.excerptParts[2].correction;
      const note = spell.excerptParts[3];
      note.correction = "e1";
      if (part === "footnote") note.entry.qualifies = "r9c9";
      if (part === "row")
        note.entry = {
          kind: "row",
          parent: "progression",
          order: 4,
          locator: "First data row",
          cell: "r9c9",
        };
      if (part === "page") {
        note.page = "8";
        spell.excerptApproval.parts[3].page = "8";
      }
      w.save(sources, "sources");
      const refs = w.load();
      refs.mentions[5].basis = "pending";
      w.save(refs);
      const identity = w.check("identity", spell.id, "ward");
      assert.match(identity.stderr, /correction outside inventory position/);
      const beacon = w.read("beacon");
      assert.match(beacon.stderr, /correction outside inventory position/);
      assert.doesNotMatch(beacon.stderr, proof);
      assert.deepEqual(ids(beacon.stdout), ["beacon-first"]);
      assert.equal(w.read("old-ward").status, 0);
      assert.equal(w.check().status, 1);
    },
  );
}
