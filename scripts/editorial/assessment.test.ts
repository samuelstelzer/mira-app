import assert from "node:assert/strict";
import { test } from "node:test";
import { assess } from "./assessment.ts";

function example() {
  const scan = {
    id: "scan",
    from: "guide",
    method: "Scan",
    changes: "Cropped margins",
    limits: "Page images only",
    currency: "First printing",
    reliability: "Checked against print",
    saves: "Finding the printed copy",
    result: "useful",
    reason: "Preserves pagination",
  };
  return {
    id: "guide",
    publication: "Field Guide",
    issuer: "Example Press",
    version: "1",
    language: "en",
    location: "Chapter 2, pp. 8–9, Lantern Ward",
    rulesEdition: "2024",
    published: "2025-01-01",
    revision: "A",
    copyRef: "Shelf A",
    termsRef: "Notice B",
    captures: [
      scan,
      { ...scan, id: "new", from: "scan", method: "Index" },
      {
        ...scan,
        id: "old",
        from: "scan",
        method: "Index",
        result: "excluded",
        reason: "Obsolete",
      },
    ],
    evidence: [],
  };
}

test("one scan and two indexes yield one origin, retaining the exclusion", () => {
  const result = assess([example()]);
  assert.deepEqual(result.findings, []);
  assert.equal(result.reports.length, 1);
  assert.equal(result.reports[0].origin, "guide");
  assert.deepEqual(result.reports[0].captures, [
    { id: "scan", from: "guide", result: "useful" },
    { id: "new", from: "scan", result: "useful" },
    { id: "old", from: "scan", result: "excluded" },
  ]);
});

test("keeps every unassessed use open even for an official, publicly accessible copy", () => {
  const { permissions } = assess([
    { ...example(), copyRef: "Public archive", evidence: [correction] },
  ]).reports[0];
  assert.deepEqual(Object.keys(permissions), [
    "lookup",
    "inventory",
    "identity",
    "duration",
    "requirements",
    "material-schedule",
    "weight",
    "storage",
    "translation",
    "redistribution",
  ]);
  for (const decision of Object.values(permissions)) {
    assert.equal(decision.result, "open");
    assert.match(decision.reason, /unassessed/i);
    assert.match(decision.next ?? "", /terms/);
  }
});

const correction = {
  id: "fix",
  kind: "erratum",
  appliesTo: "guide",
  ref: "Correction 1",
  contribution: "Replaces the original limit",
};

const terms = {
  id: "facts-only",
  appliesTo: "guide",
  version: "1",
  language: "en",
  revision: "A",
  use: "inventory",
  effect: "permits",
  ref: "Notice B, section 1",
  material: "Page numbers",
  restrictions: "No headings",
  credit: "Name the issuer",
  changes: "Mark normalized ranges",
};
const facts = {
  id: "facts",
  use: "inventory",
  result: "usable",
  termsRef: "facts-only",
  reason: "Notice B covers pagination",
};
const unresolved = {
  id: "conflict",
  use: "storage",
  result: "open",
  reason: "Two conflicting notices",
  next: "Ask which notice applies",
};

const opening = {
  id: "opening",
  appliesTo: "guide",
  page: "8",
  boundary: "clear",
};

const table = { id: "table", appliesTo: "guide", page: "9", boundary: "clear" };
const approval = {
  id: "editor-approval",
  ref: "Simulated editor log 1",
  appliesTo: "guide",
  publication: "Field Guide",
  version: "1",
  language: "en",
  revision: "A",
  parts: [
    { part: "opening", page: "8" },
    { part: "table", page: "9" },
  ],
};
function excerptSource() {
  return {
    ...example(),
    excerptParts: [opening, table],
    terms: [
      {
        ...terms,
        id: "wording",
        use: "storage",
        material: "Spell wording and table",
      },
    ],
    decisions: [
      {
        id: "store",
        use: "storage",
        result: "usable",
        reason: "Repository copies allowed",
        termsRef: "wording",
      },
    ],
  };
}

for (const [result, approved, blockers] of [
  ["usable", true, []],
  ["usable", false, ["approval missing"]],
  ["open", true, ["storage open"]],
  ["open", false, ["storage open", "approval missing"]],
  ["excluded", true, ["storage excluded"]],
  ["excluded", false, ["storage excluded", "approval missing"]],
] as const) {
  test(
    "checks " + result + " storage independently of approval " + approved,
    () => {
      const source = excerptSource();
      const decisions =
        result === "usable"
          ? source.decisions
          : result === "open"
            ? [unresolved]
            : [
                {
                  id: "deny",
                  use: "storage",
                  result: "excluded",
                  reason: "Unsuitable",
                },
              ];
      const check = assess([
        {
          ...source,
          decisions,
          ...(approved && { excerptApproval: approval }),
        },
      ]);
      assert.deepEqual(check.findings, []);
      assert.deepEqual(check.reports[0].excerpts, [
        { part: "opening", page: "8", blockers },
        { part: "table", page: "9", blockers },
      ]);
    },
  );
}

for (const [label, change, path] of [
  ["another scope", { appliesTo: "beacon" }, "appliesTo"],
  ["another publication", { publication: "Other Guide" }, "publication"],
  ["German", { language: "de" }, "language"],
  ["version two", { version: "2" }, "version"],
  ["another revision", { revision: "B" }, "revision"],
  ["an empty decision reference", { ref: " " }, "ref"],
  ["a repeated identity", { id: "table" }, "id"],
  ["an unbounded approval", { parts: [] }, "parts"],
  [
    "a neighbor on the same page",
    { parts: [{ part: "beacon", page: "9" }] },
    "parts[0].part",
  ],
  [
    "a different page",
    { parts: [{ part: "table", page: "8" }] },
    "parts[0].page",
  ],
  [
    "a repeated part",
    { parts: [approval.parts[0], approval.parts[0]] },
    "parts[1].part",
  ],
] as const) {
  test("rejects excerpt approval for " + label, () => {
    const result = assess([
      { ...excerptSource(), excerptApproval: { ...approval, ...change } },
    ]);
    assert.deepEqual(result.reports, []);
    assert.ok(
      result.findings.some((f) => f.includes("excerptApproval." + path)),
      result.findings.join("\n"),
    );
  });
}

for (const [label, change, key] of [
  ["foreign part", { appliesTo: "beacon" }, "appliesTo"],
  ["duplicate identity", { id: "opening" }, "id"],
  ["unknown boundary", { boundary: "maybe" }, "boundary"],
  ["non-page locator", { page: "PRIVATE SENTINEL" }, "page"],
] as const) {
  test("rejects an excerpt with " + label, () => {
    const result = assess([
      { ...excerptSource(), excerptParts: [opening, { ...table, ...change }] },
    ]);
    assert.deepEqual(result.reports, []);
    assert.ok(
      result.findings.some((f) => f.includes("excerptParts[1]." + key)),
    );
    assert.doesNotMatch(result.findings.join("\n"), /PRIVATE SENTINEL/);
  });
}

test("keeps clear parts usable without extending approval to uncertain or omitted neighbors", () => {
  const excerptParts = [
    opening,
    { ...table, boundary: "uncertain" },
    { ...table, id: "notes" },
  ];
  const result = assess([
    { ...excerptSource(), excerptParts, excerptApproval: approval },
  ]);
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.reports[0].excerpts, [
    { part: "opening", page: "8", blockers: [] },
    { part: "table", page: "9", blockers: ["uncertain boundary"] },
    { part: "notes", page: "9", blockers: ["outside approval"] },
  ]);
});

test("returns only the applicable terms for a usable purpose alongside an unresolved one", () => {
  const result = assess([
    { ...example(), terms: [terms], decisions: [facts, unresolved] },
  ]);
  assert.deepEqual(result.findings, []);
  const { permissions } = result.reports[0];
  assert.deepEqual(permissions.inventory, { ...facts, terms });
  assert.deepEqual(permissions.storage, unresolved);
  assert.equal(permissions.lookup.result, "open");
});

for (const [label, change, path] of [
  ["missing reference", { termsRef: undefined }, "termsRef"],
  ["ordinary evidence instead of terms", { termsRef: "fix" }, "termsRef"],
  ["a different purpose", { use: "translation" }, "termsRef"],
  ["no reason", { reason: " " }, "reason"],
  ["unknown purpose", { use: "copy" }, "use"],
  ["unknown result", { result: "yes" }, "result"],
  ["no clarification step", { result: "open" }, "next"],
  ["unresolved issue on a positive claim", { next: "Ask first" }, "next"],
] as const) {
  test("rejects a decision with " + label, () => {
    const result = assess([
      {
        ...example(),
        evidence: [correction],
        terms: [terms],
        decisions: [{ ...facts, ...change }],
      },
    ]);
    assert.deepEqual(result.reports, []);
    assert.ok(
      result.findings.some((f) => f.includes("decisions[0]." + path)),
      result.findings.join("\n"),
    );
  });
}

for (const key of [
  "ref",
  "material",
  "restrictions",
  "credit",
  "changes",
  "appliesTo",
  "language",
  "version",
  "revision",
]) {
  test("rejects incomplete or foreign terms at " + key, () => {
    const value = ["appliesTo", "language", "version", "revision"].includes(key)
      ? "other"
      : " ";
    const result = assess([
      { ...example(), terms: [{ ...terms, [key]: value }], decisions: [facts] },
    ]);
    assert.deepEqual(result.reports, []);
    assert.ok(
      result.findings.some((f) => f.includes("terms[0]." + key)),
      result.findings.join("\n"),
    );
  });
}

for (const effect of ["disputed", "prohibits"]) {
  test("rejects a usable claim based on terms marked " + effect, () => {
    const result = assess([
      { ...example(), terms: [{ ...terms, effect }], decisions: [facts] },
    ]);
    assert.deepEqual(result.reports, []);
    assert.match(result.findings.join("\n"), /decisions\[0\]\.termsRef/);
  });
}

for (const effect of ["disputed", "prohibits"]) {
  test("requires review of new inventory terms marked " + effect, () => {
    const newTerms = { ...terms, id: "insert", ref: "Insert C", effect };
    const result = assess([
      { ...example(), terms: [terms, newTerms], decisions: [facts] },
    ]);
    assert.deepEqual(result.reports, []);
    assert.match(result.findings.join("\n"), /terms\[1\].*inventory/);
  });
}

test("accepts a new basis after reviewing a disputed inventory notice", () => {
  const insert = {
    ...terms,
    id: "insert",
    ref: "Insert C",
    effect: "disputed",
  };
  const answer = { ...terms, id: "answer", ref: "Publisher clarification D" };
  const dispute = {
    ...unresolved,
    use: "inventory",
    supersedes: "facts",
    termsRef: "insert",
  };
  const resolved = {
    ...facts,
    id: "confirmed",
    supersedes: "conflict",
    termsRef: "answer",
    reason: "Publisher confirms page ranges",
  };
  const result = assess([
    {
      ...example(),
      terms: [terms, insert, answer],
      decisions: [facts, dispute, resolved],
    },
  ]);
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.reports[0].permissions.inventory, {
    ...resolved,
    terms: answer,
  });
});

test("reopens only the disputed use and links back to its previous basis", () => {
  const dispute = { ...unresolved, use: "inventory", supersedes: "facts" };
  const result = assess([
    { ...example(), terms: [terms], decisions: [facts, dispute] },
  ]);
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.reports[0].permissions.inventory, dispute);
});

for (const supersedes of [undefined, "conflict", "other"]) {
  test("rejects ambiguous reassessment after " + supersedes, () => {
    const change = { ...facts, id: "replacement", supersedes };
    const result = assess([
      { ...example(), terms: [terms], decisions: [facts, unresolved, change] },
    ]);
    assert.deepEqual(result.reports, []);
    assert.match(result.findings.join("\n"), /decisions\[2\]\.supersedes/);
  });
}

test("only applicable official errata join the English original, regardless of agreement", () => {
  const evidence = [
    {
      ...correction,
      id: "reply",
      kind: "informal",
      conflictsWith: "fix",
      question: "Check edition",
    },
    { ...correction, id: "de", kind: "official-translation" },
    { ...correction, id: "faq", kind: "official-clarification" },
    { ...correction, id: "copy", kind: "transcript" },
    { ...correction, id: "one", kind: "generated" },
    { ...correction, id: "two", kind: "generated" },
    correction,
  ];
  const result = assess([{ ...example(), evidence }]);
  assert.deepEqual(result.findings, []);
  const [report] = result.reports;
  assert.deepEqual(report.basis, ["guide", "fix"]);
  assert.deepEqual(report.context, [
    { id: "reply", kind: "informal" },
    { id: "de", kind: "official-translation" },
    { id: "faq", kind: "official-clarification" },
    { id: "copy", kind: "transcript" },
    { id: "one", kind: "generated" },
    { id: "two", kind: "generated" },
  ]);
  assert.deepEqual(report.editorReview, [
    { id: "reply", conflictsWith: "fix" },
  ]);
});

test("an original without recorded corrections stands alone", () => {
  assert.deepEqual(assess([example()]).reports[0].basis, ["guide"]);
});

test("keeps a translation dependent on the English original in either order", () => {
  const german = {
    ...example(),
    id: "wacht",
    language: "de",
    originalScope: "guide",
    captures: [{ ...example().captures[0], from: "wacht" }],
  };
  const { reports, findings } = assess([german, example()]);
  assert.deepEqual(findings, []);
  assert.deepEqual(reports[0].basis, []);
  assert.equal(reports[0].originalScope, "guide");
  assert.match(assess([german]).findings.join("\n"), /originalScope/);
  assert.match(
    assess([example(), { ...german, originalScope: "wacht" }]).findings.join(
      "\n",
    ),
    /originalScope/,
  );
});

for (const [label, change, path] of [
  ["missing copy", { copyRef: " " }, "copyRef"],
  ["missing terms locator", { termsRef: null }, "termsRef"],
  ["unsupported governing language", { language: "de" }, "language"],
  ["an implicit permission", { permissions: "usable" }, "sources[0]"],
  [
    "a correction for a different scope",
    { evidence: [{ ...correction, appliesTo: "other" }] },
    "appliesTo",
  ],
  [
    "a correction without a reference",
    { evidence: [{ ...correction, ref: "" }] },
    "ref",
  ],
  [
    "a conflict without a question",
    { evidence: [{ ...correction, kind: "informal", conflictsWith: "guide" }] },
    "question",
  ],
  [
    "a dangling conflict",
    {
      evidence: [
        {
          ...correction,
          kind: "informal",
          conflictsWith: "other",
          question: "Why?",
        },
      ],
    },
    "conflictsWith",
  ],
  [
    "duplicate evidence",
    { evidence: [correction, correction] },
    "evidence[1].id",
  ],
  [
    "a duplicate across roles",
    { evidence: [{ ...correction, id: "scan" }] },
    "evidence[0].id",
  ],
  ["a malformed capture", { captures: [null] }, "captures[0]"],
] as const) {
  test("rejects " + label, () => {
    const result = assess([{ ...example(), ...change }]);
    assert.deepEqual(result.reports, []);
    assert.ok(
      result.findings.some((f) => f.includes(path)),
      result.findings.join("\n"),
    );
  });
}

test("rejects a repeated source identity across records", () => {
  const result = assess([example(), example()]);
  assert.deepEqual(result.findings, [
    "sources[1].id: duplicate of sources[0].id",
  ]);
  assert.deepEqual(result.reports, []);
});

test("rejects capture cycles even when reached via another index", () => {
  const source = example();
  source.captures[0].from = "new";
  assert.match(assess([source]).findings.join("\n"), /cycle/);
});

test("requires a reason even for an excluded path", () => {
  const source = example();
  source.captures[2].reason = " ";
  assert.deepEqual(assess([source]).findings, [
    "sources[0].captures[2].reason: expected non-empty text",
  ]);
});

test("rejects a parent outside the assessed origin", () => {
  const source = example();
  source.captures[1].from = "foreign";
  assert.deepEqual(assess([source]).findings, [
    "sources[0].captures[1].from: unknown origin or capture",
  ]);
});

test("keeps a question without a contradiction open for editorial review", () => {
  const evidence = [
    { ...correction, kind: "informal", question: "Which printing?" },
  ];
  const result = assess([{ ...example(), evidence }]);
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.reports[0].editorReview, [{ id: "fix" }]);
});

function chapterInventory() {
  const chapter = {
    kind: "chapter",
    id: "ch-b",
    order: 2,
    locator: "Chapter 2",
  };
  const rule = {
    kind: "rule",
    id: "focus",
    parent: "ch-b",
    order: 1,
    locator: "First sidebar",
    anchor: "section-b",
  };
  const spell = {
    kind: "spell",
    parent: "ch-b",
    id: "ward",
    order: 2,
    locator: "First spell",
    anchor: "section-c",
    endBefore: "Second spell",
  };
  const mention = {
    kind: "mention",
    parent: "ward",
    order: 1,
    locator: "Opening paragraph",
    anchor: "section-c",
    target: "focus",
  };
  return {
    ...example(),
    location: "Chapter 2, web edition",
    terms: [{ ...terms, material: "Chapter structure and locators" }],
    decisions: [facts],
    inventoryScope: { chapter: "ch-b", item: "ch-b" },
    inventory: {
      appliesTo: "guide",
      decision: "facts",
      publication: "Field Guide",
      version: "1",
      language: "en",
      revision: "A",
      entries: [
        chapter,
        rule,
        spell,
        mention,
        {
          ...spell,
          id: "light",
          order: 3,
          locator: "Second spell",
          anchor: "section-d",
          endBefore: "Appendix",
        },
        { ...mention, parent: "light", anchor: "section-d" },
        {
          kind: "explanation",
          parent: "focus",
          order: 1,
          locator: "Sidebar paragraph 1",
          anchor: "section-b",
        },
        {
          kind: "example",
          parent: "focus",
          order: 2,
          locator: "Sidebar paragraph 2",
          anchor: "section-b",
        },
      ],
    },
  };
}

function assessedChapter(id: string, order: number) {
  const chapter = "ch-" + order;
  return {
    ...example(),
    id,
    captures: [{ ...example().captures[0], from: id }],
    terms: [{ ...terms, appliesTo: id }],
    decisions: [facts],
    inventoryScope: { chapter, item: chapter, page: "8" },
    inventory: {
      ...chapterInventory().inventory,
      appliesTo: id,
      entries: [
        { id: chapter, kind: "chapter", order, locator: "Chapter " + order },
        {
          id: "example-" + order,
          kind: "example",
          label: "Example",
          order: 1,
          page: "8",
          parent: chapter,
          locator: order === 1 ? "Left" : "Right",
        },
      ],
    },
  };
}

test("keeps same-page examples distinct by chapter and location after display changes", () => {
  const first = assessedChapter("first", 1);
  const second = assessedChapter("second", 2);
  const locations = () => {
    const result = assess([first, second]);
    assert.deepEqual(result.findings, []);
    return result.reports.map(({ inventory }) => {
      const example = inventory?.entries[1];
      return [example?.id, example?.parent, example?.page, example?.locator];
    });
  };
  const expected = [
    ["example-1", "ch-1", "8", "Left"],
    ["example-2", "ch-2", "8", "Right"],
  ];
  assert.deepEqual(locations(), expected);
  second.inventory.entries[1].label = "New label";
  second.inventory.entries.reverse();
  assert.deepEqual(locations(), expected);
});

test("rejects assigning one example identity to two chapters of the same copy", () => {
  const second = assessedChapter("second", 2);
  second.inventory.entries[1].id = "example-1";
  const result = assess([assessedChapter("first", 1), second]);
  assert.match(
    result.findings.join("\n"),
    /sources\[1\].*duplicate.*sources\[0\]/,
  );
});

function reviewedSpell() {
  const source = example();
  const chapter = {
    id: "ch-b",
    kind: "chapter",
    locator: "Chapter 2",
    order: 2,
  };
  const spell = {
    id: "ward",
    kind: "spell",
    parent: "ch-b",
    order: 1,
    page: "8",
    pageTo: "9",
    locator: "First column",
    endBefore: "Second spell",
  };
  const paragraph = {
    kind: "paragraph",
    parent: "ward",
    order: 1,
    page: "8",
    locator: "Opening",
  };
  const scaling = {
    kind: "scaling",
    parent: "ward",
    order: 2,
    page: "9",
    locator: "First line",
  };
  const examined = [chapter, spell, paragraph, scaling];
  return {
    ...source,
    terms: [{ ...terms, material: "Structural facts and locators" }],
    decisions: [facts],
    inventoryScope: { chapter: "ch-b", item: "ward", page: "8", pageTo: "9" },
    inventory: {
      appliesTo: "guide",
      decision: "facts",
      publication: "Field Guide",
      version: "1",
      language: "en",
      revision: "A",
      entries: structuredClone(examined),
      comparison: {
        ref: "Simulated review 1",
        appliesTo: "guide",
        copyRef: "Shelf A",
        publication: "Field Guide",
        version: "1",
        language: "en",
        revision: "A",
        item: "ward",
        result: "complete",
        examined,
        gaps: [] as Record<string, string>[],
      },
    },
  };
}

function extension() {
  const spell = reviewedSpell();
  const chapter = assessedChapter("chapter", 2);
  const entries: Record<string, unknown>[] = [
    { ...spell.inventory.entries[0], page: "8", pageTo: "10" },
    { ...chapter.inventory.entries[1], parent: "ch-b", order: 2, page: "10" },
  ];
  return {
    ...chapter,
    inventoryScope: { chapter: "ch-b", item: "ch-b", page: "8", pageTo: "10" },
    inventory: { ...chapter.inventory, includes: ["guide"], entries },
  };
}

test("reuses the reviewed spell once even when the chapter repeats its entries before the original scope", () => {
  const spell = reviewedSpell();
  const chapter = extension();
  const repeated = structuredClone(spell.inventory.entries.slice(1));
  Object.assign(repeated[0], { label: "Renamed" });
  chapter.inventory.entries.push(...repeated);
  chapter.inventory.entries.reverse();
  const result = assess([chapter, spell]);
  assert.deepEqual(result.findings, []);
  const inventory = result.reports[0].inventory;
  assert.ok(inventory);
  assert.deepEqual(
    inventory.entries.map((e) => e.id ?? e.kind),
    ["ch-b", "ward", "paragraph", "scaling", "example-2"],
  );
  assert.equal(inventory.completeness, "open");
  assert.deepEqual(inventory.extension, {
    retained: [
      {
        scope: "guide",
        item: "ward",
        ref: "Simulated review 1",
        examined: [1, 2, 3],
      },
    ],
    unexamined: [0, 4],
    conflicts: [],
  });
  assert.deepEqual(result.reports[1], assess([spell]).reports[0]);
});

test("keeps the previous observations and singles out the conflicting location for recheck", () => {
  const spell = reviewedSpell();
  const chapter = extension();
  chapter.inventory.entries.push({
    ...spell.inventory.entries[3],
    locator: "PRIVATE SENTINEL",
  });
  const result = assess([spell, chapter]);
  assert.deepEqual(result.findings, []);
  const [original, expanded] = result.reports;
  assert.equal(original.inventory?.completeness, "open");
  assert.deepEqual(
    original.inventory?.comparison,
    assess([spell]).reports[0].inventory?.comparison,
  );
  assert.deepEqual(expanded.inventory?.entries[3], spell.inventory.entries[3]);
  assert.deepEqual(expanded.inventory?.extension?.conflicts, [
    {
      scope: "guide",
      item: "ward",
      position: 3,
      proposed: "sources[1].inventory.entries[2]",
      changed: ["locator"],
    },
  ]);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE SENTINEL/);
});

for (const [label, change, reason] of [
  ["another copy", { copyRef: "Shelf B" }, /assessed copy/],
  ["another issuer", { issuer: "Other Press" }, /assessed copy/],
  [
    "a missing source",
    { inventory: { ...extension().inventory, includes: ["unknown"] } },
    /unknown bounded/,
  ],
  [
    "a duplicate scope",
    { inventory: { ...extension().inventory, includes: ["guide", "guide"] } },
    /distinct item/,
  ],
  [
    "a different chapter",
    {
      inventoryScope: {
        ...extension().inventoryScope,
        chapter: "ch-c",
        item: "ch-c",
      },
    },
    /same chapter/,
  ],
  [
    "a narrower range",
    { inventoryScope: { ...extension().inventoryScope, page: "9" } },
    /outside assessed/,
  ],
] as const) {
  test("rejects an extension with " + label, () => {
    const result = assess([reviewedSpell(), { ...extension(), ...change }]);
    assert.match(result.findings.join("\n"), reason);
    assert.deepEqual(result.reports, []);
  });
}

for (const blocked of ["item", "chapter"]) {
  test(
    "withholds the extension for a replaced " + blocked + " decision",
    () => {
      const spell = reviewedSpell();
      const chapter = extension();
      (blocked === "chapter" ? chapter : spell).inventory.decision = "previous";
      const result = assess([spell, chapter]);
      assert.deepEqual(result.findings, []);
      assert.equal(result.reports[1].inventory, undefined);
      assert.ok(result.reports[1].inventoryBlocker);
      assert.equal(Boolean(result.reports[0].inventory), blocked === "chapter");
    },
  );
}

for (const [label, change] of [
  ["unknown owner", { parent: "ch-foreign" }],
  ["cycle", { parent: "ward" }],
  ["collision with another sibling", { order: 2 }],
  ["changed kind", { kind: "rule" }],
] as const) {
  test(
    "rejects a structural change masquerading as a location proposal: " + label,
    () => {
      const spell = reviewedSpell();
      const chapter = extension();
      chapter.inventory.entries.push({
        ...spell.inventory.entries[1],
        ...change,
      });
      const result = assess([spell, chapter]);
      assert.match(result.findings.join("\n"), /entries\[2\].*structure/);
      assert.deepEqual(result.reports, []);
    },
  );
}

function openNeighbor() {
  const second = assessedChapter("neighbor", 2);
  return {
    ...second,
    inventoryScope: { chapter: "ch-b", item: "beacon", page: "9" },
    inventory: {
      ...second.inventory,
      entries: [
        { kind: "chapter", id: "ch-b", locator: "Chapter 2", order: 2 },
        {
          kind: "spell",
          id: "beacon",
          parent: "ch-b",
          locator: "Second spell",
          order: 2,
          page: "9",
          endBefore: "Example",
        },
      ],
    },
  };
}

for (const includes of [
  ["neighbor", "guide"],
  ["guide", "neighbor"],
]) {
  test(
    "keeps a location dispute visible beside an unchecked spell: " +
      includes.join(", "),
    () => {
      const spell = reviewedSpell();
      const chapter = extension();
      chapter.inventory.includes = includes;
      chapter.inventory.entries[1].order = 3;
      chapter.inventory.entries.push({
        ...spell.inventory.entries[3],
        locator: "Proposed location",
      });
      const result = assess([spell, openNeighbor(), chapter]);
      assert.deepEqual(result.findings, []);
      assert.equal(result.reports[2].inventory, undefined);
      const disputed = result.reports[0].inventory;
      assert.equal(disputed?.completeness, "open");
      assert.deepEqual(disputed?.recheck?.conflicts, [
        {
          position: 3,
          proposed: "sources[2].inventory.entries[2]",
          changed: ["locator"],
        },
      ]);
    },
  );
}

test("keeps the original index of a reviewed scope after an unavailable one", () => {
  const chapter = extension();
  chapter.inventory.includes = ["neighbor", "guide"];
  chapter.inventoryScope.page = "9";
  chapter.inventory.entries[0].page = "9";
  chapter.inventory.entries[1].order = 3;
  const { findings } = assess([openNeighbor(), reviewedSpell(), chapter]);
  assert.match(
    findings.join("\n"),
    /includes\[1\].page: outside assessed scope/,
  );
  assert.doesNotMatch(findings.join("\n"), /includes\[0\]/);
});

test("checks chapter bounds even while an included spell is unavailable", () => {
  const chapter = extension();
  chapter.inventory.includes = ["neighbor"];
  const sources = [openNeighbor(), chapter];
  const open = assess(sources);
  assert.deepEqual(open.findings, []);
  assert.equal(open.reports[1].inventory, undefined);
  chapter.inventory.entries[1].page = "99";
  assert.match(
    assess(sources).findings.join("\n"),
    /page: outside assessed scope/,
  );
});

test("rejects a chapter cycle even while an included spell is unavailable", () => {
  const chapter = extension();
  chapter.inventory.includes = ["neighbor"];
  const example = chapter.inventory.entries[1];
  example.parent = example.id;
  const result = assess([openNeighbor(), chapter]);
  assert.match(result.findings.join("\n"), /parent: cycle/);
});

test("checks chapter comparison results even while a spell is unavailable", () => {
  const chapter = extension();
  chapter.inventory.includes = ["neighbor"];
  Object.assign(chapter.inventory, {
    comparison: { result: "assumed" },
  });
  const result = assess([openNeighbor(), chapter]);
  assert.match(result.findings.join("\n"), /result: expected open or complete/);
});

test("checks later scope links after an unavailable item", () => {
  const chapter = extension();
  chapter.inventory.includes = ["neighbor", "unknown"];
  const result = assess([openNeighbor(), chapter]);
  assert.match(result.findings.join("\n"), /includes\[1\].*unknown/);
});

test("withholds even the proposed position if the chapter decision is stale", () => {
  const spell = reviewedSpell();
  const chapter = extension();
  chapter.inventory.includes.push("neighbor");
  chapter.inventory.decision = "previous";
  chapter.inventory.entries.push({
    ...spell.inventory.entries[3],
    locator: "PRIVATE SENTINEL",
  });
  const result = assess([spell, openNeighbor(), chapter]);
  assert.deepEqual(result.findings, []);
  assert.equal(result.reports[2].inventory, undefined);
  assert.deepEqual(result.reports[0], assess([spell]).reports[0]);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE SENTINEL/);
});

test("cannot drop a known spell from a complete chapter by omitting its scope", () => {
  const spell = reviewedSpell();
  const chapter = extension();
  const { includes, ...inventory } = chapter.inventory;
  const examined = structuredClone(inventory.entries);
  delete examined[1].label;
  const comparison = {
    ...spell.inventory.comparison,
    appliesTo: chapter.id,
    item: "ch-b",
    examined,
  };
  const result = assess([
    spell,
    { ...chapter, inventory: { ...inventory, comparison } },
  ]);
  assert.match(result.findings.join("\n"), /includes: missing bounded item/);
  assert.equal(assess([spell]).reports[0].inventory?.completeness, "complete");
});

test("cannot close a chapter over a conflicting spell even if every other part has been checked", () => {
  const spell = reviewedSpell();
  const chapter = extension();
  const comparison = {
    ...spell.inventory.comparison,
    appliesTo: chapter.id,
    item: "ch-b",
    examined: structuredClone(chapter.inventory.entries),
  };
  delete comparison.examined[1].label;
  Object.assign(chapter.inventory, { comparison });
  const result = assess([spell, chapter]);
  assert.deepEqual(result.findings, []);
  assert.equal(result.reports[1].inventory?.completeness, "complete");
  chapter.inventory.entries.push({ ...spell.inventory.entries[1], page: "9" });
  const blocked = assess([spell, chapter]);
  assert.match(blocked.findings.join("\n"), /unresolved inventory conflict/);
});

test("rejects a second spell ID for the same contextual location even at a different order", () => {
  const spell = reviewedSpell();
  const chapter = extension();
  chapter.inventory.entries[1].order = 3;
  chapter.inventory.entries.push({
    ...spell.inventory.entries[1],
    id: "another",
    order: 2,
  });
  const result = assess([spell, chapter]);
  assert.match(result.findings.join("\n"), /duplicate location/);
});

test("rejects a second chapter inventory with the same identity and a different location", () => {
  const first = assessedChapter("first", 1);
  const second = assessedChapter("second", 2);
  second.inventoryScope = first.inventoryScope;
  second.inventory.entries[0].id = "ch-1";
  second.inventory.entries[1].parent = "ch-1";
  const result = assess([first, second]);
  assert.match(result.findings.join("\n"), /duplicate identity/);
});

test("keeps an unexamined included scope unavailable and rejects claiming its chapter complete", () => {
  const spell = reviewedSpell();
  const chapter = extension();
  const unexamined = {
    ...spell,
    inventory: { ...spell.inventory, comparison: undefined },
  };
  const open = assess([unexamined, chapter]);
  assert.deepEqual(open.findings, []);
  assert.ok(open.reports[1].inventoryBlocker);
  Object.assign(chapter.inventory, {
    comparison: {
      ...spell.inventory.comparison,
      appliesTo: "chapter",
      item: "ch-b",
    },
  });
  assert.match(
    assess([unexamined, chapter]).findings.join("\n"),
    /cannot complete/,
  );
});

for (const [label, change, reason] of [
  ["wrong original", { copyRef: "Shelf B" }, /copyRef/],
  ["wrong scope", { appliesTo: "other" }, /appliesTo/],
  ["neighbor", { item: "neighbor" }, /item/],
  ["empty comparison reference", { ref: " " }, /ref/],
  ["no examined parts", { examined: [] }, /unchecked/],
  ["absent gap list", { gaps: undefined }, /gaps/],
  ["unsupported result", { result: "assumed" }, /result/],
  ["open without a reason", { result: "open" }, /gaps/],
  [
    "wrong gap status",
    {
      result: "open",
      gaps: [
        { part: "end", status: "absent", reason: "Unknown", locator: "Page 9" },
      ],
    },
    /gaps\[0\].status/,
  ],
  [
    "unlocated gap",
    {
      result: "open",
      gaps: [{ part: "end", status: "missing", reason: "Unknown" }],
    },
    /gaps\[0\].locator/,
  ],
  [
    "unexplained gap",
    {
      result: "open",
      gaps: [{ part: "end", status: "missing", locator: "Page 9" }],
    },
    /gaps\[0\].reason/,
  ],
] as const) {
  test("rejects an unsupported comparison: " + label, () => {
    const source = reviewedSpell();
    Object.assign(source.inventory.comparison, change);
    const check = assess([source]);
    assert.deepEqual(check.reports, []);
    assert.ok(
      check.findings.some((f) => f.includes(".comparison") && reason.test(f)),
      check.findings.join("\n"),
    );
  });
}

test("cannot reuse a comparison when the assessed printing changes", () => {
  const source = reviewedSpell();
  source.revision = source.inventory.revision = source.terms[0].revision = "B";
  const check = assess([source]);
  assert.deepEqual(check.reports, []);
  assert.match(check.findings.join("\n"), /comparison.revision/);
});

test("separates examined and unexamined parts in publication order", () => {
  const source = reviewedSpell();
  const comparison = source.inventory.comparison;
  comparison.result = "open";
  comparison.examined.splice(2, 1);
  comparison.gaps.push({
    part: "paragraph",
    status: "unexamined",
    locator: "Page 8",
    reason: "Needs checking",
  });
  const check = assess([source]);
  assert.deepEqual(check.findings, []);
  const inventory = check.reports[0].inventory;
  assert.deepEqual(inventory?.comparison?.examined, [0, 1, 3]);
  assert.deepEqual(inventory?.comparison?.unexamined, [2]);
  assert.equal(inventory?.completeness, "open");
});

test("requires rechecking a changed boundary without exposing it in diagnostics", () => {
  const source = reviewedSpell();
  Object.assign(source.inventory.entries[1], { endBefore: "PRIVATE SENTINEL" });
  const check = assess([source]);
  assert.deepEqual(check.reports, []);
  assert.match(check.findings.join("\n"), /comparison.examined\[1\]/);
  assert.doesNotMatch(check.findings.join("\n"), /PRIVATE SENTINEL/);
});

test("rejects completion when a page of the assessed range is outside the spell", () => {
  const source = reviewedSpell();
  source.inventoryScope.pageTo = "10";
  assert.match(
    assess([source]).findings.join("\n"),
    /comparison.item.*page range/,
  );
});

test("retains a comparison across label changes and file reordering", () => {
  const source = reviewedSpell();
  Object.assign(source.inventory.entries[1], { label: "New label" });
  source.inventory.entries.reverse();
  const check = assess([source]);
  assert.deepEqual(check.findings, []);
  assert.equal(check.reports[0].inventory?.completeness, "complete");
});

test("checks chapter and item identifiers before recording any parts", () => {
  const result = assess([
    { ...example(), inventoryScope: { chapter: "Chapter 2", item: "?" } },
  ]);
  assert.deepEqual(result.findings, [
    "sources[0].inventoryScope.chapter: expected a lowercase identifier",
    "sources[0].inventoryScope.item: expected a lowercase identifier",
  ]);
});

test("keeps one rule and two contextual mentions after renaming and reordering the file", () => {
  const source = chapterInventory();
  source.inventory.entries.reverse();
  const result = assess([source]);
  assert.deepEqual(result.findings, []);
  const entries = result.reports[0].inventory?.entries;
  assert.ok(entries);
  assert.deepEqual(
    entries.map((e) => e.id ?? e.kind),
    [
      "ch-b",
      "focus",
      "explanation",
      "example",
      "ward",
      "mention",
      "light",
      "mention",
    ],
  );
  assert.deepEqual(
    entries
      .filter((e) => e.kind === "mention")
      .map((e) => [e.parent, e.target, e.anchor]),
    [
      ["ward", "focus", "section-c"],
      ["light", "focus", "section-d"],
    ],
  );
  assert.equal(entries[1].locator, "First sidebar");
  const rule = source.inventory.entries.find(
    (e) => "id" in e && e.id === "focus",
  );
  assert.ok(rule);
  Object.assign(rule, { label: "Renamed" });
  const renamed = assess([source]);
  assert.deepEqual(renamed.findings, []);
  assert.deepEqual(
    renamed.reports[0].inventory?.entries.map((e) => e.id),
    entries.map((e) => e.id),
  );
});

for (const [label, index, change, error] of [
  ["missing example anchor", 7, { anchor: "" }, /anchor/],
  ["missing explanation location", 6, { locator: " " }, /locator/],
  ["foreign rule", 3, { target: "v2-focus" }, /target/],
  ["spell as rule", 3, { target: "light" }, /target/],
  [
    "page outside unpaginated scope",
    2,
    { page: "8", anchor: undefined },
    /page.*scope/,
  ],
  ["unsupported order", 7, { order: 1.5 }, /order/],
  ["unrecognized part", 7, { kind: "wording" }, /kind/],
] as const) {
  test("rejects " + label, () => {
    const source = chapterInventory();
    Object.assign(source.inventory.entries[index], change);
    const result = assess([source]);
    assert.deepEqual(result.reports, []);
    assert.ok(
      result.findings.some(
        (f) => f.includes("entries[" + index + "]") && error.test(f),
      ),
      result.findings.join("\n"),
    );
  });
}

for (const [key, value] of Object.entries({
  language: "de",
  version: "2",
  publication: "Another Guide",
  revision: "B",
  appliesTo: "another",
})) {
  test("rejects an inventory from a different " + key, () => {
    const source = chapterInventory();
    Object.assign(source.inventory, { [key]: value });
    assert.ok(
      assess([source]).findings.some((f) => f.includes(".inventory." + key)),
    );
  });
}
