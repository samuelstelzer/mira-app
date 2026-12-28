import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectDocs } from "./docs.ts";
const inspect = (text: string, more = {}) =>
  inspectDocs(
    new Map(Object.entries({ "README.md": text, ...more })),
    new Set(["dev"]),
  );
test("checks paths, anchors, ids and task names outside examples", () => {
  const valid =
    "# Section\n\n**REQ-001** REQ-001 REQ-001\n\n[here](#section)\n\n`mise run dev --flag`\n\n~~~\n[x](missing) RULE-002\n~~~";
  assert.deepEqual(inspect(valid).errors, []);
  for (const text of [
    "[x](Readme.md)",
    "[bad](#missing)",
    "[bad](docs/local/tmp.md)",
    "**REQ-abc**",
    "**AC-1** **AC-1**",
    "RULE-200",
    "`mise run gone foo`",
  ]) {
    assert.ok(inspect(text).errors.length, text);
  }
});
test("resolves planning IDs from records and checks ownership", () => {
  const epic = "---\nkind: epic\nid: MIR-A\ntitle: Character management\n---";
  const feature =
    "---\nkind: feature\nid: MIR-3\ntitle: Sheet navigation\nstatus: specified\nepic: MIR-A\n---\n[Spec](../../specs/sheet.md)";
  const catalog = {
    "specs/sheet.md": "# Sheet",
    "specs/README.md": "# Overview",
    "planning/Epics/MIR-A-character-management.md": epic,
    "planning/Features/MIR-3-sheet-navigation.md": feature,
  };
  assert.deepEqual(
    inspect("MIR-A and MIR-3. `F003` and `MIR-3-001`.", catalog).errors,
    [],
  );
  for (const citation of [
    "MIR-B",
    "MIR-4",
    "MIR-03",
    "MIR-3-001",
    "F003",
    "Epic A",
  ]) {
    assert.ok(inspect(citation, catalog).errors.length, citation);
  }
  for (const [file, invalid] of [
    [
      "planning/Features/MIR-3-sheet-navigation.md",
      feature.replace("[Spec]", "![Spec]"),
    ],
    [
      "planning/Features/MIR-3-sheet-navigation.md",
      feature.replace("specs/sheet.md", "specs/README.md"),
    ],
    ["planning/Features/MIR-3-sheet-navigation.md", feature.split("[Spec]")[0]],
    [
      "planning/Features/MIR-3-sheet-navigation.md",
      feature.replace("epic: MIR-A", "epic: MIR-L"),
    ],
    ["docs/concepts/sheet.md", "# No owner"],
    ["docs/concepts/sheet.md", "---\nowner: MIR-A\nstage: approved\n---"],
    ["docs/concepts/sheet.md", "---\nowner: MIR-Z\nstage: agreed\n---"],
    ["planning/Features/MIR-4-sheet-navigation.md", feature],
    [
      "planning/Features/MIR-3-sheet-navigation.md",
      feature.replace("epic: MIR-A", "epic: MIR-Z"),
    ],
    [
      "planning/Features/MIR-3-sheet-navigation.md",
      feature.replace("specified", "in-progress"),
    ],
    ["planning/Features/MIR-3-other.md", feature],
  ]) {
    assert.ok(inspect("", { ...catalog, [file]: invalid }).errors.length, file);
  }
});

test("validates ADR metadata, headings, index and replacement chains", () => {
  const adr =
    "---\nid: ADR-0001\nstatus: accepted\ndate: 2026-12-15\n---\n# Test\n## Context\na\n## Decision\nb\n## Consequences\nc";
  const check = (
    body: string,
    index = "| [ADR-0001](0001-test.md) | Test | accepted | 2026-12-15 |",
  ) =>
    inspect("", { "docs/adr/0001-test.md": body, "docs/adr/README.md": index })
      .errors;
  assert.deepEqual(check(adr), []);
  for (const bad of [
    "pending",
    "superseded\nsuperseded-by: ADR-0001",
    "superseded\nsuperseded-by: ADR-0002",
  ])
    assert.ok(check(adr.replace("accepted", bad)).length);
  assert.ok(check(adr, "").length);
  assert.ok(check(adr.replace("## Decision", "")).length);
  assert.ok(check(adr.replace("12-15", "02-30")).length);
});
test("rejects malformed bare citations and ignores literal examples", () => {
  for (const bad of [
    "REQ042",
    "AC_01",
    "RULE-003a",
    "**req-123**",
    "[local](file:///tmp/x)",
  ]) {
    assert.ok(inspect(bad).errors.length, bad);
  }
  assert.deepEqual(inspect("~~~\nRULE-01 [x](bad)\n~~~").errors, []);
});
