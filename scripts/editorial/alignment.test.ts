import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const en = "guide-v1-en-lantern";
const de = "guide-v1-de-wacht";
const splitEn = "guide-split-en";
const splitDe = "guide-split-de";

function workspace(t: TestContext) {
  const w = propertyWorkspace(t, "alignment", de);
  return { ...w, pair: () => w.check("alignment", de, "wacht") };
}

test("traces both scaling paragraphs back to one English passage and its owner", (t) => {
  const { check } = workspace(t);
  const first = check("alignment", splitEn, "ward", "2");
  assert.equal(first.status, 0, first.stderr);
  const { original, translation, comparison } = JSON.parse(first.stdout);
  assert.equal(original.item.id, "ward");
  assert.equal(translation.item.id, "wacht");
  assert.deepEqual(original.parts.map(position), [["scaling", "ward", 2, "9"]]);
  assert.deepEqual(translation.parts.map(position), [
    ["paragraph", "wacht", 3, "12"],
    ["paragraph", "wacht", 4, "12"],
  ]);
  assert.match(original.parts[0].observation, /one extra door/);
  assert.match(translation.parts[0].observation, /higher level/);
  assert.match(translation.parts[1].observation, /one extra door/);
  assert.match(comparison.correspondence, /trigger.*increase/);
  assert.match(comparison.checked, /level.*door/);
  assert.equal(comparison.fidelity, "agrees");
  for (const order of ["3", "4"]) {
    const reverse = check("alignment", splitDe, "wacht", order);
    assert.equal(reverse.status, 0, reverse.stderr);
    assert.equal(reverse.stdout, first.stdout);
  }
});

function position({ kind, parent, order, page }: Record<string, unknown>) {
  return [kind, parent, order, page];
}

test("keeps the calculation once per spell in each inventory's reading order", (t) => {
  const { check } = workspace(t);
  const first = check("alignment", splitEn, "ward", "3");
  assert.equal(first.status, 0, first.stderr);
  const reverse = check("alignment", splitDe, "wacht", "2");
  assert.equal(reverse.status, 0, reverse.stderr);
  assert.equal(reverse.stdout, first.stdout);
  const { original, translation, comparison } = JSON.parse(first.stdout);
  assert.deepEqual(original.parts.map(position), [["example", "ward", 3, "9"]]);
  assert.deepEqual(translation.parts.map(position), [
    ["example", "wacht", 2, "12"],
  ]);
  assert.match(comparison.reason, /before.*instead of after/);
  assert.equal(comparison.fidelity, "agrees");
  for (const [scope, kinds] of [
    [splitEn, ["chapter", "spell", "paragraph", "scaling", "example"]],
    [
      splitDe,
      ["chapter", "spell", "paragraph", "example", "paragraph", "paragraph"],
    ],
  ] as const) {
    const inventory = check("parts", scope);
    assert.equal(inventory.status, 0, inventory.stderr);
    assert.deepEqual(
      JSON.parse(inventory.stdout).entries.map((p: { kind: string }) => p.kind),
      kinds,
    );
  }
});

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
      .filter((s: { id: string }) => [en, de, splitEn, splitDe].includes(s.id));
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

test("withholds the whole split on a gap at the last paragraph and retains the example", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const { inventory } = sources.find((s: { id: string }) => s.id === splitDe);
  inventory.comparison.result = "open";
  inventory.comparison.gaps = [
    {
      part: "increase",
      locator: inventory.entries.at(-1).locator,
      status: "restricted",
      reason: "Private detail",
    },
  ];
  w.save(sources, "sources");
  const scaling = w.check("alignment", splitEn, "ward", "2");
  assert.equal(scaling.status, 1);
  assert.equal(scaling.stdout, "");
  assert.match(scaling.stderr, /ward-scaling.*translation.parts\[1\].*order/);
  const example = w.check("alignment", splitDe, "wacht", "2");
  assert.equal(example.status, 0, example.stderr);
  assert.equal(JSON.parse(example.stdout).id, "ward-calculation");
  assert.doesNotMatch(
    example.stdout + example.stderr,
    /Private detail|one extra door/,
  );
});

test("requires a reviewed difference when the relocated example counts rounds instead of doors", (t) => {
  const w = workspace(t);
  const saved = w.load();
  const example = saved.pairs[2];
  example.translation.parts[0].observation = "The result is two rounds.";
  example.comparison.units = { original: "doors", translation: "rounds" };
  w.save(saved);
  const read = () => w.check("alignment", splitDe, "wacht", "2");
  const conflict = read();
  assert.equal(conflict.status, 1);
  assert.equal(conflict.stdout, "");
  assert.match(conflict.stderr, /ward-calculation.*units.*cannot agree/);
  const independent = w.check("alignment", splitDe, "wacht", "4");
  assert.equal(independent.status, 0, independent.stderr);
  assert.equal(JSON.parse(independent.stdout).id, "ward-scaling");
  const audit = w.check();
  assert.equal(audit.status, 1);
  assert.match(audit.stderr, /ward-calculation.*units.*cannot agree/);
  example.comparison.fidelity = "differs";
  example.comparison.reason =
    "Two rounds measure duration, whereas two doors count targets.";
  w.save(saved);
  const pending = read();
  assert.equal(pending.status, 1);
  assert.equal(pending.stdout, "");
  assert.match(pending.stderr, /ward-calculation.*repeat comparison/);
  const unaffected = w.check("alignment", splitDe, "wacht", "4");
  assert.equal(unaffected.status, 0, unaffected.stderr);
  assert.equal(unaffected.stdout, independent.stdout);
  example.basis = pending.stderr.match(/ ([a-f0-9]{64})$/m)?.[1];
  w.save(saved);
  const reviewed = read();
  assert.equal(reviewed.status, 0, reviewed.stderr);
  assert.deepEqual(JSON.parse(reviewed.stdout).comparison, example.comparison);
  assert.equal(
    w.check("alignment", splitEn, "ward", "3").stdout,
    reviewed.stdout,
  );
});

type Saved = ReturnType<ReturnType<typeof workspace>["load"]>;
const defects: [string, (saved: Saved) => void, RegExp][] = [
  [
    "an unchecked second paragraph",
    ({ pairs }) => delete pairs[1].translation.parts[1].observation,
    /ward-scaling.*translation.parts\[1\].observation: expected/,
  ],
  [
    "an inverted sequence",
    ({ pairs }) => pairs[1].translation.parts.reverse(),
    /ward-scaling.*translation.parts\[1\].order: expected distinct/,
  ],
  [
    "a reused German part in a different link",
    ({ pairs }) => (pairs[2].translation.parts[0].order = 4),
    /ward-calculation.*duplicate link.*guide-split-de order 4/,
  ],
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
    /pairs\[4\].*another.*duplicate link/,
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

test("reports unknown German coverage with only the English inventory", (t) => {
  const w = workspace(t);
  const saved = w.load();
  w.save({ concordances: [saved.concordances[1]], pairs: [] });
  w.save(
    w.load("sources").filter((s: { id: string }) => s.id === splitEn),
    "sources",
  );
  w.save(
    { concepts: [], variants: [], relationships: [], occurrences: [] },
    "variants",
  );
  const result = w.check("alignment-range", splitEn, "ward");
  assert.equal(result.status, 0, result.stderr);
  const range = JSON.parse(result.stdout);
  assert.equal(range.translation.status, "unknown");
  assert.deepEqual(range.pairs, []);
  assert.equal(range.status, "partial");
});

function partialReview(t: TestContext) {
  const w = workspace(t);
  const saved = w.load();
  const review = saved.reviews[0];
  const gap = review.questions[0];
  const resolution = gap.resolution;
  delete gap.resolution;
  const [scaling, example] = saved.pairs.splice(1, 2);
  const independent = {
    id: "check-trigger",
    original: 2,
    translation: 3,
    status: "deferred",
    locator: "Page 12 below the calculation",
    reason: "Trigger review deferred",
    needed: "Compare both trigger passages",
  };
  review.questions.push(independent);
  w.save(saved);
  return {
    ...w,
    saved,
    review,
    gap,
    resolution,
    example,
    scaling,
    independent,
  };
}

test("resumes only the obscured calculation in a fresh process", (t) => {
  const w = partialReview(t);
  function read(scope = splitEn, item = "ward") {
    const result = w.check("alignment-range", scope, item);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  const first = read();
  assert.equal(first.status, "partial");
  assert.deepEqual(first.open, [w.gap, w.independent]);
  assert.deepEqual(
    first.pairs.map((p: { id: string }) => p.id),
    ["split-opening"],
  );
  assert.deepEqual(read(splitDe, "wacht"), first);
  assert.equal(w.check().status, 0);
  w.saved.pairs.push(w.example);
  w.gap.resolution = w.resolution;
  w.save(w.saved);
  const next = read(splitDe, "wacht");
  assert.deepEqual(next.open, [w.independent]);
  assert.deepEqual(next.resolved, [w.gap]);
  assert.deepEqual(next.pairs[0], first.pairs[0]);
  assert.equal(next.pairs[1].translation.parts[0].order, 2);
  assert.deepEqual(read(), next);
  assert.equal(w.check().status, 0);
});

for (const status of [
  "unexamined",
  "unreadable",
  "restricted",
  "deferred",
  "disputed",
]) {
  test("keeps a " + status + " match open without a transcription", (t) => {
    const w = partialReview(t);
    w.gap.status = status;
    w.save(w.saved);
    const result = w.check("alignment-range", splitDe, "wacht");
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout).open[0], w.gap);
  });
}

for (const [name, mutate, pattern] of [
  [
    "absence as an open reason",
    ({ gap }) => (gap.status = "missing"),
    /status: expected an open reason/,
  ],
  ["a missing next step", ({ gap }) => delete gap.needed, /needed: expected/],
  [
    "a resolution by the opening",
    ({ gap }) =>
      (gap.resolution = { pair: "split-opening", ref: "Wrong location" }),
    /resolution: expected a checked pair/,
  ],
  [
    "a resolution without evidence",
    ({ gap, example, saved }) => {
      gap.resolution = { pair: example.id };
      saved.pairs.push(example);
    },
    /resolution.ref: expected/,
  ],
  [
    "an unchecked passage",
    ({ review }) => {
      review.questions = [];
      review.result = "complete";
    },
    /cannot complete/,
  ],
  [
    "a matched open question",
    ({ saved, example }) => saved.pairs.push(example),
    /open position already matched/,
  ],
] as [string, (w: ReturnType<typeof partialReview>) => unknown, RegExp][]) {
  test("rejects " + name, (t) => {
    const w = partialReview(t);
    mutate(w);
    w.save(w.saved);
    const audit = w.check();
    assert.equal(audit.status, 1);
    assert.match(audit.stderr, pattern);
  });
}
for (const scope of [splitEn, splitDe]) {
  test("checks the far boundary before completing " + scope, (t) => {
    const w = workspace(t);
    const saved = w.load();
    saved.reviews[0].result = "complete";
    w.save(saved);
    const valid = w.check("alignment-range", splitEn, "ward");
    assert.equal(valid.status, 0, valid.stderr);
    assert.equal(JSON.parse(valid.stdout).status, "complete");
    const sources = w.load("sources");
    const { comparison } = sources.find(
      (s: { id: string }) => s.id === scope,
    ).inventory;
    comparison.result = "open";
    comparison.gaps = [
      {
        part: "end",
        locator: "Next entry",
        status: "unexamined",
        reason: "Boundary not checked",
      },
    ];
    w.save(sources, "sources");
    const audit = w.check();
    assert.equal(audit.status, 1);
    assert.match(audit.stderr, /cannot complete/);
    saved.reviews[0].result = "partial";
    w.save(saved);
    const partial = w.check();
    assert.equal(partial.status, 0, partial.stderr);
    for (const [origin, item] of [
      [splitEn, "ward"],
      [splitDe, "wacht"],
    ]) {
      const result = w.check("alignment-range", origin, item);
      assert.equal(result.status, 0, result.stderr);
      const range = JSON.parse(result.stdout);
      assert.equal(range.status, "partial");
      assert.deepEqual(range.pairs, JSON.parse(valid.stdout).pairs);
    }
  });
}

test("withholds open evidence without locator permission even before the first pair", (t) => {
  const w = partialReview(t);
  w.saved.pairs = w.saved.pairs.filter(
    (p: { concordance: string }) => p.concordance !== "guide-split",
  );
  w.save(w.saved);
  const sources = w.load("sources");
  const source = sources.find((s: { id: string }) => s.id === splitDe);
  source.decisions = source.decisions.filter(
    (d: { use: string }) => d.use !== "alignment-locators",
  );
  w.save(sources, "sources");
  const result = w.check("alignment-range", splitEn, "ward");
  assert.match(result.stderr, /guide-split-de.*alignment-locators/);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /immediately below|first view obscured|legible view/,
  );
  assert.equal(w.check().status, 1);
});
