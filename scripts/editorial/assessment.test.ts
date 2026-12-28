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
  assert.equal(result.reports[0].permissions, "open");
});

const correction = {
  id: "fix",
  kind: "erratum",
  appliesTo: "guide",
  ref: "Correction 1",
  contribution: "Replaces the original limit",
};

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
