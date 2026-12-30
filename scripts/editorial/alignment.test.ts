import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const en = "guide-v1-en-lantern";
const de = "guide-v1-de-wacht";

function workspace(t: TestContext) {
  const w = propertyWorkspace(t, "alignment", de);
  return { ...w, pair: () => w.check("alignment", de, "wacht") };
}

test("reopens the same two official entries from either language in fresh processes", (t) => {
  const w = workspace(t);
  const first = w.pair();
  assert.equal(first.status, 0, first.stderr);
  const pair = JSON.parse(first.stdout);
  assert.equal(pair.variant, "v-lantern-ward");
  assert.equal(pair.rulesEdition, "2024");
  assert.match(pair.concordance.ref, /FG-1-DE-A.*2\.1.*FG-1-EN-A/);
  assert.equal(pair.original.name, "Lantern Ward");
  assert.equal(pair.translation.name, "Laternenwacht");
  assert.equal(pair.original.origin, en);
  assert.equal(pair.translation.origin, de);
  assert.equal(pair.original.item.page, "8");
  assert.equal(pair.original.item.pageTo, "9");
  assert.equal(pair.translation.item.page, "12");
  assert.equal(pair.original.copy.revision, "First printing");
  assert.equal(pair.translation.copy.revision, "First German printing");
  assert.equal(pair.original.errata[0].id, "e1");
  assert.deepEqual(pair.translation.errata, []);
  assert.doesNotMatch(first.stdout, /beacon-v1|page 40|o-ward-reprint/);
  for (const result of [w.check("alignment", en, "ward"), w.pair()]) {
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, first.stdout);
  }
});

test("preserves the publisher evidence and direct review without assigning a variant", (t) => {
  const w = workspace(t);
  w.save(
    { concepts: [], variants: [], relationships: [], occurrences: [] },
    "variants",
  );
  const result = w.pair();
  assert.equal(result.status, 0, result.stderr);
  const pair = JSON.parse(result.stdout);
  assert.equal(pair.variant, undefined);
  assert.equal(pair.concordance.issuer, "Lantern Press");
  assert.match(pair.original.role, /base protection/);
  assert.match(pair.translation.role, /base effect/);
  assert.match(pair.comparison.correspondence, /prerequisites/);
  assert.match(pair.comparison.checked, /number and choice of doors only/);
  assert.equal(pair.comparison.fidelity, "agrees");
  assert.match(pair.comparison.reason, /one chosen door/);
  for (const side of [pair.original, pair.translation]) {
    assert.equal(side.paragraph.parent, side.item.id);
    assert.equal(side.paragraph.order, 1);
    assert.match(side.observation, /lantern/);
    for (const kind of ["facts", "locators", "evidence"]) {
      const decision = side.rights[kind];
      assert.equal(decision.use, "alignment-" + kind);
      assert.equal(decision.terms.appliesTo, side.origin);
      assert.match(decision.terms.restrictions, /no wording/);
      assert.match(decision.terms.credit, /Lantern Press/);
      assert.ok(decision.terms.changes);
    }
  }
  assert.doesNotMatch(result.stdout, /"wording"|"approval"|"storage"/);
});

for (const [scope, item] of [
  [en, "beacon"],
  ["beacon-v1-en-guard", "guard"],
]) {
  test("finds no official pair for " + item, (t) => {
    const result = workspace(t).check("alignment", scope, item);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /supported alignment/);
  });
}

test("does not infer correspondence from the assigned variant or inventory", (t) => {
  const w = workspace(t);
  w.save({ concordances: [], pairs: [] });
  const result = w.pair();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /supported alignment/);
});

test("ignores display labels on the chapter, entry and paragraph", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const source = sources.find((s: { id: string }) => s.id === en);
  for (const entry of source.inventory.entries.slice(0, 3))
    entry.label = "Display label";
  w.save(sources, "sources");
  const result = w.pair();
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /Display label/);
});

for (const part of ["opening", "scaling"]) {
  test("limits an inventory gap to the " + part, (t) => {
    const w = workspace(t);
    const sources = w
      .load("sources")
      .filter((s: { id: string }) => [en, de].includes(s.id));
    const { inventory } = sources.find((s: { id: string }) => s.id === en);
    inventory.comparison.result = "open";
    inventory.comparison.gaps = [
      {
        part,
        status: "restricted",
        locator: inventory.entries[part === "opening" ? 2 : 3].locator,
        reason: "May no longer check this observation",
      },
    ];
    w.save(sources, "sources");
    w.save(
      { concepts: [], variants: [], relationships: [], occurrences: [] },
      "variants",
    );
    const result = w.pair();
    if (part === "opening") {
      assert.equal(result.status, 1, result.stderr);
      assert.match(
        result.stderr,
        /original.*guide-v1-en-lantern.*order: expected a checked paragraph/,
      );
      assert.equal(result.stdout, "");
    } else {
      assert.equal(result.status, 0, result.stderr);
      assert.equal(JSON.parse(result.stdout).id, "ward-protection");
    }
  });
}

type Saved = ReturnType<ReturnType<typeof workspace>["load"]>;
const defects: [string, (saved: Saved) => void, RegExp][] = [
  [
    "a foreign printing",
    ({ pairs }) => {
      pairs[0].original.scope = "beacon-v1-en-guard";
      pairs[0].original.item = "guard";
    },
    /original.*beacon-v1-en-guard.*scope: expected.*printing/,
  ],
  [
    "a broken reference",
    ({ pairs }) => {
      pairs[0].concordance = "missing";
    },
    /concordance: unknown/,
  ],
  [
    "a duplicate under a new ID",
    ({ pairs }) => {
      pairs.push({ ...pairs[0], id: "another" });
    },
    /pairs\[1\].*duplicate link/,
  ],
  [
    "a claim without a review",
    ({ pairs }) => {
      pairs[0].comparison = { fidelity: "agrees" };
    },
    /comparison.ref: expected/,
  ],
  [
    "a reference without content",
    ({ pairs }) => {
      delete pairs[0].translation.observation;
    },
    /translation.observation: expected/,
  ],
  [
    "an unsupported change",
    ({ pairs }) => {
      pairs[0].comparison.fidelity = "differs";
    },
    /basis: repeat comparison/,
  ],
  [
    "an unrelated inventory item in the concordance",
    ({ concordances }) => {
      concordances[0].originalItem = "beacon";
    },
    /original.*item: expected.*concordance/,
  ],
];
for (const [description, corrupt, error] of defects) {
  test("locates " + description + " in lookup and general audit", (t) => {
    const w = workspace(t);
    const saved = w.load();
    corrupt(saved);
    w.save(saved);
    for (const result of [w.pair(), w.check()]) {
      assert.equal(result.status, 1, result.stderr);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /alignment\.yaml:pairs\[\d+\]/);
      assert.match(result.stderr, error);
    }
  });
}

for (const origin of [en, de]) {
  for (const kind of ["facts", "locators", "evidence"]) {
    test("requires separate " + kind + " permission for " + origin, (t) => {
      const w = workspace(t);
      const sources = w.load("sources");
      const source = sources.find((s: { id: string }) => s.id === origin);
      source.decisions = source.decisions.filter(
        (d: { use: string }) => d.use !== "alignment-" + kind,
      );
      w.save(sources, "sources");
      const result = w.pair();
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, new RegExp(origin + ".*decisions\\." + kind));
      assert.doesNotMatch(result.stderr, /lit lantern|Laternenwacht|FG-1-DE-A/);
    });
  }
}
