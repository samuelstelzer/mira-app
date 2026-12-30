import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

test("reopens the marked footnote twice from distinct positions without a variant catalogue", (t) => {
  const w = propertyWorkspace(t, "term-references", "beacon");
  w.removeVariantCatalogue();
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const [term, first, second] = JSON.parse(result.stdout);
  assert.equal(term.target.id, "sense-01");
  assert.ok(first, "missing citation from the second spell");
  assert.equal(first.position.item, "beacon");
  assert.equal(first.position.occurrence, 2);
  assert.equal(second.position.occurrence, 3);
  assert.notEqual(first.id, second.id);
  assert.notEqual(first.review.ref, second.review.ref);
  assert.deepEqual(first.target, second.target);
  assert.equal(first.target.kind, "footnote");
  assert.equal(first.target.binding, "passage");
  assert.equal(first.target.id, "progression-note");
  assert.equal(first.target.scope, "guide-v1-en-lantern");
  assert.equal(first.target.copy.publication, "Field Guide");
  assert.equal(first.target.copy.version, "1");
  assert.equal(first.target.copy.language, "en");
  assert.equal(first.target.copy.revision, "First printing");
  assert.equal(first.target.page, "9");
  assert.equal(first.target.locator, "First marker below table");
  assert.equal(first.target.table, "progression");
  assert.equal(first.target.cell, "r1c2");
  assert.equal(first.target.variant, undefined);
  assert.equal(w.read().stdout, result.stdout);
});

type Workspace = ReturnType<typeof propertyWorkspace>;

function expectRejected(w: Workspace, reason: RegExp, both = false) {
  const result = w.read();
  assert.equal(result.status, 1, result.stderr);
  assert.match(
    result.stderr,
    /term-references.yaml:mentions\[5\].*p\. 9, occurrence 2/,
  );
  assert.match(result.stderr, reason);
  assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE SENTINEL/);
  const remaining = JSON.parse(result.stdout);
  assert.deepEqual(
    remaining.map((m: { id: string }) => m.id),
    both ? ["beacon-first"] : ["beacon-first", "beacon-reminder"],
  );
  assert.equal(remaining[0].target.id, "sense-01");
  if (both) assert.match(result.stderr, /mentions\[6\].*occurrence 3/);
}

for (const [what, change, reason] of [
  [
    "neighboring spell",
    { scope: "guide-v1-en-chapter-two", item: "beacon" },
    /expected the assessed footnote/,
  ],
  ["wrong page", { page: "8" }, /footnote page/],
  ["wrong table", { table: "gear" }, /cited table/],
  ["wrong cell", { cell: "r1c1" }, /does not qualify the cited cell/],
] as const) {
  test("rejects a substitute for one citation: " + what, (t) => {
    const w = propertyWorkspace(t, "term-references", "beacon");
    const refs = w.load();
    const review = refs.mentions[5].review;
    Object.assign(review.passage, change);
    w.save(refs);
    expectRejected(w, reason);
  });
}

for (const scope of ["guide-v1-de-wacht", "beacon-v1-en-guard"]) {
  test(
    "rejects a parallel table with the same marker and independent permissions in " +
      scope,
    (t) => {
      const w = propertyWorkspace(t, "term-references", "beacon");
      const sources = w.load("sources");
      const copy = sources.find((s: { id: string }) => s.id === scope);
      const {
        inventory,
        inventoryScope: { item, page },
      } = copy;
      const table = structuredClone(sources[0].inventory.entries).filter(
        (e: { id: string; parent: string }) =>
          e.id === "progression" || e.parent === "progression",
      );
      for (const part of table) {
        part.page = page;
        if (part.kind === "table") part.parent = item;
      }
      inventory.entries.push(...table);
      inventory.comparison.examined.push(...table);
      w.save(sources, "sources");
      // Recheck the expanded local inventory so the variant really is available.
      const catalogue = w.load("variants");
      const local = catalogue.occurrences.find(
        (o: { scope: string }) => o.scope === scope,
      );
      const identity = w.check("identity", scope, item);
      assert.equal(identity.status, 0, identity.stderr);
      local.comparison.basis = JSON.parse(identity.stdout).basis;
      local.comparison.ref += " including the parallel table";
      local.printing.localBasis = "pending";
      w.save(catalogue, "variants");
      const audit = w.check();
      const basis = audit.stderr.match(
        /printing\.localBasis: .*?([a-f0-9]{64})/,
      );
      assert.ok(basis, audit.stderr);
      local.printing.localBasis = basis[1];
      w.save(catalogue, "variants");
      const assignment = w.check("assignment", scope, item);
      assert.equal(assignment.status, 0, assignment.stderr);
      assert.equal(JSON.parse(assignment.stdout).variant.id, "v-lantern-ward");
      const refs = w.load();
      const permission = structuredClone(
        refs.permissions.find(
          (p: { item: string }) => p.item === "progression-note",
        ),
      );
      permission.scope = scope;
      for (const term of permission.terms) {
        term.appliesTo = scope;
        term.language = copy.language;
        term.revision = copy.revision;
        term.ref = "Simulated parallel notice " + term.use;
        term.material = "Parallel table note on page " + page;
      }
      refs.permissions.push(permission);
      Object.assign(refs.mentions[5].review.passage, { scope, page });
      w.save(refs);
      expectRejected(w, /expected an available original inventory/);
    },
  );
}

test("rechecks both comparisons independently when the note moves to another inventoried cell", (t) => {
  const w = propertyWorkspace(t, "term-references", "beacon");
  const sources = w.load("sources");
  const { inventory } = sources[0];
  for (const entries of [inventory.entries, inventory.comparison.examined]) {
    entries.at(-1).qualifies = "r2c2";
    entries.push({
      kind: "row",
      parent: "progression",
      order: 6,
      page: "9",
      locator: "Second data row",
      cell: "r2c2",
    });
  }
  w.save(sources, "sources");
  expectRejected(w, /does not qualify the cited cell/, true);
  const refs = w.load();
  const first = refs.mentions[5];
  const second = refs.mentions[6];
  first.review.passage.cell = second.review.passage.cell = "r2c2";
  w.save(refs);
  expectRejected(w, /repeat comparison/, true);
  first.review.ref = "FG-R6b";
  first.review.reason =
    "Rechecked the exception against the marker in the second row.";
  first.basis = "pending";
  w.save(refs);
  const basis = w.read().stderr.match(/mentions\[5\].* ([a-f0-9]{64})/);
  assert.ok(basis);
  first.basis = basis[1];
  w.save(refs);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /mentions\[6\].*repeat comparison/);
  const restored = JSON.parse(result.stdout);
  assert.equal(restored.length, 2);
  assert.equal(restored[1].target.id, "progression-note");
  assert.equal(restored[1].target.cell, "r2c2");
});

test("withholds both citations when the footnote lacks its own recording permission", (t) => {
  const w = propertyWorkspace(t, "term-references", "beacon");
  const refs = w.load();
  const permission = refs.permissions.find(
    (p: { item: string }) => p.item === "progression-note",
  );
  permission.decisions = permission.decisions.filter(
    (d: { use: string }) => d.use !== "record",
  );
  refs.mentions[5].review.reason = "PRIVATE SENTINEL";
  w.save(refs);
  expectRejected(w, /record permission open/, true);
  assert.doesNotMatch(w.read().stdout, /progression-note|FG-R6|FG-R7/);
});

test("keeps the spell assignment when only the citation ID is lost and withholds both broken links", (t) => {
  const w = propertyWorkspace(t, "term-references", "beacon");
  const sources = w.load("sources");
  const { inventory } = sources[0];
  delete inventory.entries.at(-1).id;
  delete inventory.comparison.examined.at(-1).id;
  w.save(sources, "sources");
  expectRejected(w, /expected the assessed footnote/, true);
  const assignment = w.check("assignment", "guide-v1-en-lantern", "ward");
  assert.equal(assignment.status, 0, assignment.stderr);
  assert.equal(JSON.parse(assignment.stdout).variant.id, "v-lantern-ward");
});
