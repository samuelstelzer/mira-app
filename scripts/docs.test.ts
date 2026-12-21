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
test("resolves product references across files and allows wider IDs", () => {
  const catalog = {
    "docs/epics.md":
      "**Epic A** **Epic Z** **Epic AA** **F001** **F999** **F1000**",
  };
  assert.deepEqual(
    inspect(
      "A player. Epic AA, Epic Z, Epic A. F001 F999 F1000. `F001-T01`",
      catalog,
    ).errors,
    [],
  );
  for (const text of ["Epic B", "F002", "**Epic A**", "**F001**"]) {
    assert.ok(inspect(text, catalog).errors.length, text);
  }
});
test("rejects malformed product IDs and local task citations in tracked text", () => {
  for (const text of [
    "F01",
    "F000",
    "F0001",
    "F-01",
    "f001",
    "**Epic A1**",
    "**Epic a**",
    "F001-T01",
  ]) {
    assert.ok(inspect("**F001** " + text).errors.length, text);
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
