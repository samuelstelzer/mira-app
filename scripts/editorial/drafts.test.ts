import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { assess } from "./assessment.ts";
import * as drafts from "./drafts.ts";

const fixture = readFileSync(
  new URL("../../editorial/sources.yaml", import.meta.url),
  "utf8",
);
const scope = "guide-v1-en-lantern";

function permitted() {
  const [source] = parse(fixture);
  source.decisions.push({
    id: "resolved",
    use: "storage",
    result: "usable",
    supersedes: "disputed-storage",
    termsRef: "storage-notice",
    reason: "Simulated clarification confirms private storage",
  });
  return source;
}

test("binds the approved opening to its independent paragraph and keeps the footnote restricted", () => {
  const source = permitted();
  source.excerptApproval.parts.pop();
  const { findings, reports } = assess([source]);
  assert.deepEqual(findings, []);
  const [opening, , , notes] = reports[0].excerpts;
  assert.deepEqual(opening.entry, {
    parent: "ward",
    order: 1,
    kind: "paragraph",
    locator: "First paragraph under entry marker",
  });
  assert.equal(
    opening.context,
    "Self-contained opening under the spell marker",
  );
  assert.deepEqual(opening.blockers, []);
  assert.equal(notes.entry?.kind, "footnote");
  assert.deepEqual(notes.blockers, ["outside approval"]);
});

test("reports a malformed position without coercing its order into an identifier", () => {
  const source = permitted();
  source.excerptParts[0].entry.order = { toString: "invalid" };
  const { findings, reports } = assess([source]);
  assert.match(findings.join("\n"), /excerptParts\[0\].entry.order/);
  assert.deepEqual(reports, []);
});

test("rejects an unknown excerpt kind even when the approval repeats it", () => {
  const source = permitted();
  source.excerptParts[0].entry.kind = "paragrph";
  source.excerptApproval.parts[0].entry.kind = "paragrph";
  const { findings, reports } = assess([source]);
  assert.match(findings.join("\n"), /excerptParts\[0\].entry.kind/);
  assert.match(findings.join("\n"), /excerptApproval.parts\[0\].entry.kind/);
  assert.deepEqual(reports, []);
});

function report(source = permitted()) {
  const result = assess([source]);
  assert.deepEqual(result.findings, []);
  return result.reports[0];
}

const input = { wording: "The lantern shines.", changes: "No changes" };

for (const [label, change, reason] of [
  [
    "missing comparison",
    (s) => delete s.inventory.comparison,
    /inventory.*open/,
  ],
  [
    "storage excluded",
    (s) => {
      s.decisions.at(-1).result = "excluded";
    },
    /storage excluded/,
  ],
  ["missing approval", (s) => delete s.excerptApproval, /approval missing/],
  [
    "uncertain boundary",
    (s) => {
      s.excerptParts[0].boundary = "uncertain";
    },
    /uncertain boundary/,
  ],
  [
    "wrong page",
    (s) => {
      s.excerptParts[0].page = s.excerptApproval.parts[0].page = "9";
    },
    /inventory location/,
  ],
  [
    "wrong locator",
    (s) => {
      s.excerptParts[0].entry.locator = "Other";
    },
    /inventory location/,
  ],
  ["missing context", (s) => delete s.excerptParts[0].context, /context/],
] as const satisfies readonly [
  string,
  (s: ReturnType<typeof permitted>) => unknown,
  RegExp,
][]) {
  test("withholds the opening for " + label, () => {
    const source = permitted();
    change(source);
    const result = drafts.capture(report(source), "ward", "opening", {
      ...input,
      wording: "PRIVATE SENTINEL",
    });
    assert.equal(result.draft, undefined);
    assert.match(result.findings.join(), reason);
    assert.doesNotMatch(JSON.stringify(result), /PRIVATE SENTINEL/);
  });
}

test("keeps the approved paragraph with its context, credit and evidence", () => {
  const result = drafts.capture(report(), "ward", "opening", input);
  assert.deepEqual(result.findings, []);
  const draft = result.draft!;
  assert.equal(draft.scope, scope);
  assert.equal(draft.wording, input.wording);
  assert.equal(draft.changes, input.changes);
  assert.equal(
    draft.credit,
    "Lantern Press, Field Guide (1, en, First printing), p. 8",
  );
  assert.equal(draft.entry.parent, "ward");
  assert.equal(draft.entry.locator, "First paragraph under entry marker");
  assert.equal(draft.copy.language, "en");
  assert.equal(draft.decision, "resolved");
  assert.equal(draft.approval?.id, "lantern-approval");
  assert.equal(draft.correction, undefined);
});

for (const [label, change, reason] of [
  ["missing credit", (d) => delete d.credit, /credit/],
  ["missing changes", (d) => delete d.changes, /changes/],
  [
    "German citation",
    (d) => {
      d.copy.language = "de";
    },
    /copy/,
  ],
  [
    "moved locator",
    (d) => {
      d.entry.locator = "Nearby";
    },
    /entry/,
  ],
  [
    "substituted copy",
    (d) => {
      d.copy.copyRef = "Different";
    },
    /copy/,
  ],
  [
    "borrowed erratum",
    (d) => {
      d.correction = "e1";
    },
    /correction/,
  ],
  [
    "unsupported completion",
    (d) => {
      d.verified = true;
    },
    /unexpected/,
  ],
] as const satisfies readonly [
  string,
  (d: Record<string, any>) => unknown,
  RegExp,
][]) {
  test("locates " + label + " and accepts the repaired evidence", () => {
    const r = report();
    const draft = drafts.capture(r, "ward", "opening", input).draft!;
    const changed = structuredClone(draft);
    change(changed);
    const failed = drafts.reopen(r, "opening", changed);
    assert.equal(failed.draft, undefined);
    assert.match(failed.findings.join(), /opening.*p. 8/);
    assert.match(failed.findings.join(), reason);
    assert.deepEqual(drafts.reopen(r, "opening", draft), {
      findings: [],
      draft,
    });
  });
}

test("rejects two excerpt IDs pointing at the same paragraph", () => {
  const source = permitted();
  source.excerptParts[1].entry = source.excerptParts[0].entry;
  assert.match(
    assess([source]).findings.join(),
    /excerptParts\[1\].entry: duplicate/,
  );
});

test("keeps corrections specific to the cited entry and rejects translations as corrections", () => {
  const source = permitted();
  source.excerptParts[0].correction = "e1";
  const draft = drafts.capture(report(source), "ward", "opening", input).draft!;
  assert.equal(draft.correction, "e1");
  assert.match(
    drafts.reopen(report(), "opening", draft).findings.join(),
    /correction/,
  );
  source.excerptParts[0].correction = "german";
  assert.match(assess([source]).findings.join(), /correction/);
});

test("withholds a previously loaded draft from the range when approval is withdrawn", () => {
  const draft = drafts.capture(report(), "ward", "opening", input).draft!;
  const source = permitted();
  delete source.excerptApproval;
  const result = drafts.draftRange(report(source), "ward", [
    { scope, part: "opening", value: draft },
  ]);
  assert.doesNotMatch(JSON.stringify(result), /The lantern shines/);
  assert.match(JSON.stringify(result), /approval missing/);
});

test("shows the missing inventory link when preparing a draft", () => {
  const source = permitted();
  source.excerptParts[0].entry.locator = "Unconfirmed position";
  const result = drafts.draftRange(report(source), "ward", []);
  assert.match(
    JSON.stringify(result),
    /opening.*no matching inventory location/,
  );
});

test("does not transfer approval to a second independent paragraph on the same page", () => {
  const source = permitted();
  const [opening, second] = source.excerptParts;
  const secondEntry = {
    ...opening.entry,
    order: 2,
    locator: "Second paragraph under entry marker",
  };
  for (const entries of [
    source.inventory.entries,
    source.inventory.comparison.examined,
  ]) {
    entries[3] = { ...secondEntry, page: "8" };
  }
  Object.assign(second, {
    id: "second",
    page: "8",
    entry: secondEntry,
    context: "Another independent paragraph",
  });
  source.excerptApproval.parts = [source.excerptApproval.parts[0]];
  assert.ok(drafts.capture(report(source), "ward", "opening", input).draft);
  [opening.entry, second.entry] = [second.entry, opening.entry];
  const result = drafts.capture(report(source), "ward", "opening", input);
  assert.equal(result.draft, undefined);
  assert.match(result.findings.join(), /opening.*approval.*position/);
});

test("withholds draft capture for an unbound approval even when the part and page match", () => {
  const source = permitted();
  delete source.excerptApproval.parts[0].entry;
  const result = drafts.capture(report(source), "ward", "opening", input);
  assert.equal(result.draft, undefined);
  assert.match(result.findings.join(), /approval.*position/);
});

test("distinguishes standalone and in-range blockers for a dependent paragraph", () => {
  const source = permitted();
  delete source.excerptParts[0].context;
  const r = report(source);
  const range = drafts.draftRange(r, "ward", []);
  assert.ok(typeof range !== "string");
  assert.deepEqual(range.entries[2].blockers, ["requires surrounding context"]);
  assert.deepEqual(range.entries[2].inRangeBlockers, []);
  assert.equal(drafts.capture(r, "ward", "opening", input).draft, undefined);
  assert.ok(drafts.capture(r, "ward", "opening", input, true).draft);
});

test("keeps the independent paragraph of a rule available before and after capture", () => {
  const source = permitted();
  for (const entries of [
    source.inventory.entries,
    source.inventory.comparison.examined,
  ]) {
    entries[1].kind = "rule";
    delete entries[1].endBefore;
    entries.splice(3);
  }
  source.excerptParts = source.excerptParts.slice(0, 1);
  source.excerptApproval.parts = source.excerptApproval.parts.slice(0, 1);
  const r = report(source);
  const draft = drafts.capture(r, "ward", "opening", input).draft;
  assert.ok(draft);
  for (const files of [[], [{ scope, part: "opening", value: draft }]]) {
    const range = drafts.draftRange(r, "ward", files);
    assert.ok(typeof range !== "string");
    assert.deepEqual(range.entries[2].blockers, []);
    assert.deepEqual(range.entries[2].inRangeBlockers, [
      "outside the selected spell",
    ]);
  }
});
