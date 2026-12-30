import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";
import { assess } from "./assessment.ts";
import { checkVariants } from "./variants.ts";
import { checkTermReferences } from "./term-references.ts";

test("reopens the predecessor's general reference with its 2014 definition as evidence only", (t) => {
  const w = propertyWorkspace(t, "term-references", "old-ward");
  const saved = w.read();
  assert.equal(saved.status, 0, saved.stderr);
  const links = JSON.parse(saved.stdout);
  assert.equal(links.length, 1);
  const [link] = links;
  assert.equal(link.position.scope, "threshold-v1-en-ward");
  assert.equal(link.position.rulesEdition, "2014");
  assert.equal(link.position.page, "16");
  assert.equal(link.position.paragraph, 1);
  assert.equal(link.position.occurrence, 1);
  assert.deepEqual(link.target, {
    id: "c-maintaining-light",
    kind: "rule",
    binding: "general",
  });
  assert.equal(link.definition.copy.publication, "Threshold Handbook");
  assert.equal(link.definition.rulesEdition, "2014");
  assert.equal(link.definition.item, "lamp-care");
  assert.equal(link.definition.page, "4");
  assert.equal(link.definition.locator, "Second rule below chapter marker");
  assert.match(link.review.reason, /procedure/);
  assert.equal(w.read().stdout, saved.stdout);
});

test("requires a checked boundary before identifying a rule", (t) => {
  const w = propertyWorkspace(t, "variant", "v-light-2014");
  const identify = () =>
    w.check("identity", "threshold-v1-en-light", "lamp-care");
  const sources = w.load("sources");
  const source = sources.find(
    (s: { id: string }) => s.id === "threshold-v1-en-light",
  );
  delete source.inventory.comparison;
  w.save(sources, "sources");
  const missing = identify();
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /inventory comparison/);
  assert.equal(w.read().status, 1);
  assert.equal(w.read("v-lantern-ward").status, 0);
  assert.equal(w.read("v-signal-rods").status, 0);
});

test("keeps the same editorial result with the 2024 option in play", (t) => {
  const w = propertyWorkspace(t, "term-references", "old-ward");
  const { reports } = assess(w.load("sources"));
  const drafts = () => assert.fail("direct comparison opened drafts");
  const { variants } = checkVariants(w.load("variants"), reports, drafts);
  const inPlay = variants.find((v) => v.variant.id === "v-light-2024");
  assert.equal(inPlay?.variant.rulesEdition, "2024");
  const context = { reports, drafts, variants, inPlay };
  const before = structuredClone({ variants, inPlay });
  const { issues, results } = checkTermReferences(
    w.load(),
    context,
    "old-ward",
  );
  assert.deepEqual(issues, []);
  assert.deepEqual(
    JSON.parse(JSON.stringify(results)),
    JSON.parse(w.read().stdout),
  );
  assert.doesNotMatch(
    JSON.stringify(results),
    /variant|inPlay|interaction|v-light-/,
  );
  assert.deepEqual({ variants, inPlay: context.inPlay }, before);
});

for (const [edition, scope, item, page] of [
  ["2014", "threshold-v1-en-light", "lamp-care", "4"],
  ["2024", "guide-v1-en-light", "lantern-care", "7"],
]) {
  test("traces the " + edition + " option to its own checked original", (t) => {
    const w = propertyWorkspace(t, "variant", "v-light-" + edition);
    const result = w.check("assignment", scope, item);
    assert.equal(result.status, 0, result.stderr);
    const selection = JSON.parse(result.stdout);
    assert.equal(selection.concept.id, "c-maintaining-light");
    assert.equal(selection.variant.rulesEdition, edition);
    assert.equal(selection.variant.id, "v-light-" + edition);
    assert.equal(selection.occurrences.length, 1);
    const [original] = selection.occurrences;
    assert.equal(original.id, selection.original);
    assert.equal(original.evidence.item.kind, "rule");
    assert.equal(original.evidence.item.page, page);
    assert.equal(original.evidence.copy.copyRef, original.comparison.copyRef);
    assert.ok(original.evidence.inventoryRef);
    assert.equal(selection.comparisons[0].result, "alternative");
    assert.deepEqual(
      selection.alternatives.map((a: { id: string }) => a.id),
      [edition === "2014" ? "v-light-2024" : "v-light-2014"],
    );
  });
}

for (const [id, reason] of [
  ["progression", /table cannot/],
  ["unknown-id", /unknown/],
  ["c-lantern-ward", /incompatible/],
] as const) {
  test(
    "rejects a general link to " + id + " at its mention without quoting text",
    (t) => {
      const w = propertyWorkspace(t, "term-references", "old-ward");
      const refs = w.load();
      refs.mentions[3].review.concept = id;
      w.save(refs);
      const result = w.check();
      assert.equal(result.status, 1);
      assert.match(result.stderr, /mentions\[3\].*p\. 16.*review.concept/);
      assert.match(result.stderr, reason);
      assert.doesNotMatch(
        result.stderr + result.stdout,
        /Oil lamp|maintenance procedure|Threshold Handbook/,
      );
    },
  );
}

test("rejects a spell presented as a general rule", (t) => {
  const w = propertyWorkspace(t, "variant", "v-coastal-flare");
  const catalogue = w.load("variants");
  catalogue.concepts.find(
    (c: { id: string }) => c.id === "c-coastal-flare",
  ).kind = "rule";
  catalogue.variants.find(
    (v: { id: string }) => v.id === "v-coastal-flare",
  ).kind = "rule";
  w.save(catalogue, "variants");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /optics-v1-en-flare.*incompatible rule kind/);
  assert.equal(result.stdout, "");
  assert.equal(w.check().status, 1);
  assert.equal(w.read("v-lantern-ward").status, 0);
  assert.equal(w.read("v-signal-rods").status, 0);
  assert.equal(w.check("term-references", "old-ward").status, 0);
});

test("withholds the dependent reading until the revised membership and mention are both reviewed", (t) => {
  const w = propertyWorkspace(t, "term-references", "old-ward");
  const catalogue = w.load("variants");
  const relationship = catalogue.relationships.find(
    (r: { id: string }) => r.id === "r-light-legacy",
  );
  relationship.ref = "Simulated second comparison of both originals";
  w.save(catalogue, "variants");
  const unsupported = w.read();
  assert.equal(unsupported.status, 1);
  assert.match(unsupported.stderr, /mentions\[3\].*assignment/);
  assert.equal(unsupported.stdout, "");
  assert.equal(w.read("ward").status, 0);
  assert.equal(w.check("variant", "v-signal-rods").status, 0);
  const audit = w.check();
  relationship.basis = audit.stderr.match(
    /repeat option comparison ([a-f0-9]{64})/,
  )?.[1];
  assert.ok(relationship.basis, audit.stderr);
  w.save(catalogue, "variants");
  const stale = w.read();
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /mentions\[3\].*repeat comparison/);
  const refs = w.load();
  const link = refs.mentions[3];
  link.review.ref = "TH-R2";
  link.basis = "pending";
  w.save(refs);
  link.basis = w.read().stderr.match(/[a-f0-9]{64}/)?.[0];
  assert.ok(link.basis);
  w.save(refs);
  assert.equal(w.check().status, 0);
  assert.equal(JSON.parse(w.read().stdout)[0].review.ref, "TH-R2");
});

test("cannot substitute the checked 2024 definition even with separate permissions", (t) => {
  const w = propertyWorkspace(t, "term-references", "old-ward");
  const refs = w.load();
  const definition = { scope: "guide-v1-en-light", item: "lantern-care" };
  refs.mentions[3].review.definition = definition;
  const assessment = refs.permissions.find(
    (p: { item: string }) => p.item === "lamp-care",
  );
  Object.assign(assessment, definition);
  for (const term of assessment.terms) {
    term.appliesTo = definition.scope;
    term.ref = "Simulated substitute notice for the 2024 definition";
    term.material = "2024 rule on page 7";
  }
  w.save(refs);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /mentions\[3\].*definition: different rules edition/,
  );
  assert.equal(result.stdout, "");
});

for (const item of ["old-ward", "lamp-care"]) {
  test("requires permission to record the relationship for " + item, (t) => {
    const w = propertyWorkspace(t, "term-references", "old-ward");
    const refs = w.load();
    const permission = refs.permissions.find(
      (p: { item: string }) => p.item === item,
    );
    permission.decisions = permission.decisions.filter(
      (d: { use: string }) => d.use !== "record",
    );
    w.save(refs);
    const result = w.read();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /mentions\[3\].*record permission open/);
    assert.equal(result.stdout, "");
  });
}
