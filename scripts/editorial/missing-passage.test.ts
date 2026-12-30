import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const pointer = {
  issuer: "Lantern Press",
  publication: "Field Guide",
  version: "1",
  language: "en",
  revision: "First printing",
  page: "6",
  locator: "Fourth definition in left column",
};

const scope = "guide-v1-en-shade";
type Workspace = ReturnType<typeof propertyWorkspace>;

function openQuestion(w: Workspace) {
  const refs = w.load();
  delete refs.mentions[7].resolution;
  w.save(refs);
}

test("keeps the fixed pointer and a documented gap without a destination", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  openQuestion(w);
  const sources = w.load("sources");
  const refs = w.load();
  w.save(
    sources.filter((s: { id: string }) => s.id !== scope),
    "sources",
  );
  refs.permissions = refs.permissions.filter(
    (p: { scope: string }) => p.scope !== scope,
  );
  w.save(refs);
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const gap = JSON.parse(result.stdout)[3];
  assert.ok(gap, "missing citation after the maintenance instructions");
  assert.equal(gap.id, "ward-shade");
  assert.equal(gap.position.occurrence, 4);
  assert.equal(gap.binding, "passage");
  assert.deepEqual(gap.pointer, pointer);
  assert.equal(gap.question.kind, "missing");
  assert.match(gap.question.reason, /inventory/);
  assert.match(gap.question.needed, /copy 17/);
  assert.equal(gap.target, undefined);
  assert.equal(w.check().status, 0);
});

test("requires a separate comparison after inventory and reopens one link with its history twice", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const reviewed = w.load();
  openQuestion(w);
  const sources = w.load("sources");
  const before = structuredClone(sources);
  delete before.find((s: { id: string }) => s.id === scope).inventory;
  w.save(before, "sources");
  const original = w.read();
  assert.equal(original.status, 0, original.stderr);
  w.save(sources, "sources");
  const added = w.read();
  assert.equal(added.status, 0, added.stderr);
  assert.equal(added.stdout, original.stdout);
  const open = JSON.parse(original.stdout);
  assert.equal(open[3].target, undefined);
  w.save(reviewed);
  const confirmed = w.read();
  assert.equal(confirmed.status, 0, confirmed.stderr);
  const results = JSON.parse(confirmed.stdout);
  assert.equal(results.length, 5);
  assert.deepEqual(results[4], open[4]);
  assert.deepEqual(results.slice(0, 3), open.slice(0, 3));
  const section = results[3];
  assert.equal(section.id, open[3].id);
  assert.deepEqual(section.review, open[3].review);
  assert.deepEqual(section.pointer, pointer);
  assert.deepEqual(section.previous, open[3].question);
  assert.equal(section.question, undefined);
  assert.equal(section.target?.id, "shade-entry");
  assert.equal(section.target.scope, scope);
  assert.equal(section.target.binding, "passage");
  assert.equal(section.target.copy.revision, "First printing");
  assert.equal(section.target.locator, pointer.locator);
  assert.equal(section.resolution.ref, "FG-R9");
  assert.match(section.resolution.reason, /column and ordinal/);
  assert.deepEqual(w.read().stdout, confirmed.stdout);
});

test("rejects a claim without an inventory and preserves the original pointer", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const sources = w.load("sources");
  delete sources.find((s: { id: string }) => s.id === scope).inventory;
  w.save(sources, "sources");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /mentions\[7\].*p\. 8, occurrence 4.*original inventory/,
  );
  const gap = JSON.parse(result.stdout)[3];
  assert.deepEqual(gap.pointer, pointer);
  assert.equal(gap.target, undefined);
});

function expectWithheld(w: Workspace, reason: RegExp) {
  const result = w.read();
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /mentions\[7\].*p\. 8, occurrence 4.*resolution/);
  assert.match(result.stderr, reason);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /PRIVATE SENTINEL|FG-R9|shade-entry/,
  );
  const claims = JSON.parse(result.stdout);
  assert.equal(claims.length, 5);
  assert.equal(claims[4].id, "ward-margin");
  assert.equal(claims[0].target.id, "sense-01");
  const section = claims[3];
  assert.equal(section.status, "withheld");
  assert.deepEqual(section.pointer, pointer);
  assert.equal(section.target, undefined);
  assert.equal(section.resolution, undefined);
}

test("refuses even the only identically located definition in a later printing", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const refs = w.load();
  const sources = w.load("sources");
  const source = sources.find((s: { id: string }) => s.id === scope);
  const permission = refs.permissions.find(
    (p: { scope: string }) => p.scope === scope,
  );
  for (const record of [
    source,
    source.inventory,
    source.inventory.comparison,
    ...source.terms,
    ...permission.terms,
  ]) {
    record.revision = "Second printing";
  }
  source.copyRef = source.inventory.comparison.copyRef =
    "Lantern Press archive, FG-1-EN-B, print copy 22";
  source.inventory.entries[1].label = "Shade exception (revised)";
  w.save(sources, "sources");
  w.save(refs);
  openQuestion(w);
  const open = w.read();
  assert.equal(open.status, 0, open.stderr);
  assert.equal(JSON.parse(open.stdout)[3].question.kind, "missing");
  refs.mentions[7].resolution.basis = "pending";
  w.save(refs);
  expectWithheld(w, /differs from the fixed printing/);
});

test("rejects the adjacent definition on the same page even on a fresh comparison", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const refs = w.load();
  Object.assign(refs.mentions[7].resolution, {
    scope: "guide-v1-en-units",
    item: "unit-entry",
    basis: "pending",
  });
  w.save(refs);
  expectWithheld(w, /differs from the fixed printing or location/);
});

for (const [field, value, reason] of [
  ["reason", " ", /reason: expected/],
  ["ref", " FG-R8 ", /fresh comparison/],
  ["ref", undefined, /ref: expected/],
  ["basis", undefined, /basis: expected/],
] as const) {
  test(
    "requires an independent resolution " + field + " instead of " + value,
    (t) => {
      const w = propertyWorkspace(t, "term-references", "ward");
      const refs = w.load();
      refs.mentions[7].resolution[field] = value;
      w.save(refs);
      expectWithheld(w, reason);
    },
  );
}

test("withholds the resolution on withdrawal and requires rechecking after renewal", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const refs = w.load();
  const { decisions } = refs.permissions.find(
    (p: { scope: string }) => p.scope === scope,
  );
  decisions.push({
    id: "withdraw",
    supersedes: "allow-record",
    use: "record",
    result: "excluded",
    reason: "PRIVATE SENTINEL",
  });
  w.save(refs);
  expectWithheld(w, /record permission excluded/);
  assert.equal(w.check().status, 1);
  decisions.push({ ...decisions[2], id: "renew", supersedes: "withdraw" });
  w.save(refs);
  expectWithheld(w, /repeat comparison/);
});

test("cannot reuse a retired resolution even after renewing its basis", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const refs = w.load();
  const section = JSON.parse(w.read().stdout)[3];
  const citation = refs.mentions[7];
  citation.retired = [section.resolution.logId];
  citation.resolution.ref = " FG-R9 ";
  citation.resolution.basis = "pending";
  w.save(refs);
  expectWithheld(w, /fresh comparison/);
});

test("requires a checked inventory range before comparing the section", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const sources = w.load("sources");
  delete sources.find((s: { id: string }) => s.id === scope).inventory
    .comparison;
  w.save(sources, "sources");
  expectWithheld(w, /unverified definition/);
});

test("rechecks the resolution when the inventory comparison changes", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const sources = w.load("sources");
  sources.find((s: { id: string }) => s.id === scope).inventory.comparison.ref =
    "Log S9";
  w.save(sources, "sources");
  expectWithheld(w, /repeat comparison/);
});

for (const kind of ["conflict", "restricted"] as const) {
  test("records a distinct open question for " + kind, (t) => {
    const w = propertyWorkspace(t, "term-references", "ward");
    const refs = w.load();
    const mention = refs.mentions[7];
    delete mention.resolution;
    mention.review.question =
      kind === "conflict"
        ? {
            kind,
            reason: "The register and page disagree.",
            needed: "Compare the corrected register.",
          }
        : {
            kind,
            reason: "Recording the relationship is excluded.",
            needed: "Obtain permission before comparing.",
          };
    mention.basis = "pending";
    w.save(refs);
    const pending = w.read();
    const basis = pending.stderr.match(/mentions\[7\].* ([a-f0-9]{64})/);
    assert.ok(basis, pending.stderr);
    mention.basis = basis[1];
    w.save(refs);
    const result = w.read();
    assert.equal(result.status, 0, result.stderr);
    const section = JSON.parse(result.stdout)[3];
    assert.deepEqual(section.question, mention.review.question);
    assert.equal(section.target, undefined);
  });
}

for (const [field, value, reason] of [
  ["page", "0", /positive page/],
  ["locator", "", /locator: expected/],
  ["kind", "uncertain", /expected missing, conflict or restricted/],
  ["needed", " ", /needed: expected/],
] as const) {
  test("rejects an invalid open citation " + field, (t) => {
    const w = propertyWorkspace(t, "term-references", "ward");
    const refs = w.load();
    const mention = refs.mentions[7];
    delete mention.resolution;
    const record =
      field in mention.review.pointer
        ? mention.review.pointer
        : mention.review.question;
    record[field] = value;
    mention.basis = "pending";
    w.save(refs);
    const result = w.read();
    assert.equal(result.status, 1);
    assert.match(result.stderr, reason);
    assert.doesNotMatch(result.stdout, /ward-shade/);
  });
}
