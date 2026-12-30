import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";
import { assess } from "./assessment.ts";
import { checkCoverage } from "./coverage.ts";
import { checkTableCoverage } from "./table-coverage.ts";
import { readEditorialFile, coverageFile, file } from "./source-file.ts";

test("counts two of three expected tables and locates the missing qualification", (t) => {
  const w = propertyWorkspace(t, "coverage", "expected-tables");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  assert.equal(w.read().stdout, run.stdout);
  const { unit, ranges } = JSON.parse(run.stdout);
  assert.equal(unit, "table");
  const [chapter] = ranges;
  assert.equal(chapter.expected, 3);
  assert.deepEqual(chapter.inventory.met, ["dawn", "noon"]);
  assert.deepEqual(chapter.inventory.open, ["dusk"]);
  assert.equal(chapter.inventory.complete, false);
  assert.match(chapter.comparison, /T1/);
  const [gap] = chapter.members[2].gaps;
  assert.equal(gap.part, "dusk-note");
  assert.equal(gap.status, "missing");
  assert.match(gap.locator, /19.*r1c2/);
  assert.match(gap.needed, /original/);
});

test("counts the bounded spell once across the open chapter and keeps its official wording open", (t) => {
  const w = propertyWorkspace(t, "coverage", "open-chapter");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  assert.equal(w.read().stdout, run.stdout);
  const { ranges, members, combined, publicationCompleteness, copy, unit } =
    JSON.parse(run.stdout);
  assert.equal(unit, "spell");
  assert.equal(copy.language, "en");
  assert.equal(copy.revision, "First printing");
  const [spell, chapter] = ranges;
  assert.equal(spell.expected, 1);
  assert.deepEqual(spell.inventory.met, ["ward"]);
  assert.equal(spell.inventory.complete, true);
  assert.deepEqual(spell.officialWording.open, ["ward"]);
  assert.deepEqual(chapter.inventory.met, ["ward"]);
  assert.deepEqual(chapter.inventory.open, ["beacon"]);
  assert.equal(chapter.expected, null);
  assert.deepEqual(combined.inventory.met, ["ward"]);
  assert.equal(combined.expected, null);
  assert.equal(publicationCompleteness, "open");
  assert.equal(spell.decision.id, "record-structure");
  assert.match(spell.comparison, /C1/);
  assert.equal(spell.parts[0].endBefore, "Next spell on page 9");
  assert.deepEqual(
    spell.parts.map((e: { kind: string }) => e.kind),
    [
      "spell",
      "paragraph",
      "scaling",
      "table",
      "caption",
      "unit",
      "condition",
      "row",
      "footnote",
    ],
  );
  assert.equal(spell.parts.at(-1).parent, "progression");
  assert.equal(spell.parts.at(-1).qualifies, "r1c2");
  assert.equal(chapter.decision.id, "chapter-structure");
  assert.deepEqual(
    chapter.unexamined.map((p: { position: number }) => p.position),
    [0, 10, 11],
  );
  assert.match(chapter.continuation.locator, /chapter 3 marker/);
  assert.match(chapter.continuation.needed, /original/);
  assert.deepEqual(combined.inventory.counts, {
    met: 1,
    open: 1,
    inapplicable: 0,
  });
  assert.deepEqual(combined.officialWording.open, ["ward", "beacon"]);
  assert.doesNotMatch(
    JSON.stringify([chapter, combined]),
    /"complete"|percent|%/i,
  );
  const text = members[0].wording;
  assert.equal(text.storage.id, "disputed-storage");
  assert.equal(text.approval.id, "lantern-approval");
  assert.equal(text.hasDrafts, false);
  assert.match(text.parts.at(-1).reason, /storage open/);
  assert.match(text.needed, /compare/);
  assert.doesNotMatch(run.stdout, /Lantern Ward|index-old|index-current/);
});

test("rechecks the chapter marker without inventing a comparison of the rest", (t) => {
  const w = propertyWorkspace(t, "coverage", "open-chapter");
  const before = JSON.parse(w.read().stdout);
  const sources = w.load("sources");
  const [spell, chapter] = sources;
  chapter.inventory.comparison = {
    ...spell.inventory.comparison,
    ref: "Simulated marker check C2",
    appliesTo: chapter.id,
    item: "ch-b",
    result: "open",
    examined: [chapter.inventory.entries[0]],
    gaps: [
      {
        part: "continuation",
        status: "unexamined",
        locator: "Page 9",
        reason: "Check remaining markers",
      },
    ],
  };
  w.save(sources, "sources");
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const after = JSON.parse(result.stdout);
  assert.deepEqual(after.ranges[0], before.ranges[0]);
  assert.deepEqual(after.combined, before.combined);
  assert.deepEqual(
    after.ranges[1].unexamined,
    before.ranges[1].unexamined.slice(1),
  );
  assert.equal(after.ranges[1].gaps[0].reason, "Check remaining markers");
});

test("refuses a chapter completion claim at the first unchecked position", (t) => {
  const w = propertyWorkspace(t, "coverage", "open-chapter");
  const sources = w.load("sources");
  const [spell, chapter] = sources;
  chapter.inventory.comparison = {
    ...spell.inventory.comparison,
    ref: "PRIVATE SENTINEL",
    appliesTo: chapter.id,
    item: "ch-b",
    examined: [chapter.inventory.entries[0]],
  };
  w.save(sources, "sources");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(
    result.stderr,
    /sources\[1\].inventory.comparison.examined.*index 10/,
  );
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL/);
});

test("rejects a saved completion override in the full audit without echoing the value", (t) => {
  const w = propertyWorkspace(t, "coverage", "open-chapter");
  const records = w.load();
  const [record] = records;
  record.chapter.complete = "PRIVATE SENTINEL";
  w.save(records);
  const result = w.check();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(
    result.stderr,
    /coverage.yaml:.*coverage.chapter: unexpected field/,
  );
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL/);
});

const [selection, tables] = readEditorialFile(coverageFile).value as Record<
  string,
  unknown
>[];
const sources = readEditorialFile(file).value as any[];
const drafts = { drafts: [], reviews: new Map(), findings: [] };

const note = {
  id: "dusk-note",
  kind: "footnote",
  parent: "dusk",
  page: "19",
  order: 2,
  locator: "Below the final grid",
  qualifies: "r1c2",
};

test("distinguishes checked absence from a missing German inventory in the same request", (t) => {
  const w = propertyWorkspace(t, "coverage", "expected-tables");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const [, empty, unknown] = JSON.parse(run.stdout).ranges;
  assert.equal(empty.expected, 0);
  assert.match(empty.comparison, /T0/);
  assert.equal(empty.inventory.complete, true);
  assert.deepEqual(empty.members, []);
  assert.equal(unknown.copy.language, "de");
  assert.equal(unknown.expected, null);
  assert.match(unknown.reason, /Missing inventory/);
  assert.equal(unknown.page, "24");
  assert.equal(unknown.pageTo, "25");
  assert.match(unknown.needed, /original/);
  assert.doesNotMatch(JSON.stringify(unknown), /"complete"/);
  assert.doesNotMatch(run.stdout, /percent|%/i);
});

test("rechecks the missing note against the original before counting the third table", (t) => {
  const w = propertyWorkspace(t, "coverage", "expected-tables");
  function read() {
    const run = w.read();
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout).ranges;
  }
  const before = read();
  const records = w.load("sources");
  const { inventory } = records.find(
    (r: { id: string }) => r.id === "guide-v1-en-chapter-five",
  );
  inventory.entries.push(note);
  inventory.comparison.gaps[0].status = "unexamined";
  inventory.comparison.gaps[0].reason = "Awaiting independent comparison.";
  w.save(records, "sources");
  const pending = read();
  assert.deepEqual(pending[0].inventory, before[0].inventory);
  assert.equal(pending[0].members[2].gaps[0].status, "unexamined");
  inventory.comparison.examined.push(note);
  inventory.comparison.ref = "Simulated comparison T2 with the footnote";
  inventory.comparison.gaps = [];
  inventory.comparison.result = "complete";
  w.save(records, "sources");
  const after = read();
  assert.equal(after[0].expected, 3);
  assert.deepEqual(after[0].inventory.met, ["dawn", "noon", "dusk"]);
  assert.equal(after[0].inventory.complete, true);
  assert.deepEqual(after[0].members[2].gaps, []);
  assert.deepEqual(after[0].members.slice(0, 2), before[0].members.slice(0, 2));
  assert.deepEqual(after.slice(1), before.slice(1));
  assert.deepEqual(read(), after);
});

function tableExample() {
  const records = structuredClone(sources);
  const { inventory } = records.find(
    (r) => r.id === "guide-v1-en-chapter-five",
  );
  const selection = structuredClone(tables) as any;
  const check = () => {
    const { reports, findings } = assess(records);
    assert.deepEqual(findings, []);
    return checkTableCoverage(selection, reports);
  };
  return { inventory, selection, records, check };
}

for (const [index, part] of ["end", "continuation"].entries()) {
  test("keeps other ranges when a chapter has an unchecked " + part, () => {
    const { selection, records, check } = tableExample();
    const before = check().result?.ranges;
    const { comparison } = records.find(
      (r) => r.id === selection.ranges[index].scope,
    ).inventory;
    if (part === "continuation") comparison.examined.shift();
    comparison.result = "open";
    comparison.gaps.push({
      part,
      status: "unexamined",
      locator: "Next chapter marker",
      reason: "Continuation needs checking",
    });
    const { issues, result } = check();
    assert.deepEqual(issues, []);
    const range = result?.ranges[index];
    assert.ok(range?.inventory);
    assert.equal(range.expected, null);
    assert.equal("complete" in range.inventory, false);
    assert.equal(range.gaps[0].part, part);
    assert.equal(range.gaps[0].locator, "Next chapter marker");
    assert.match(range.gaps[0].needed, /original/);
    assert.deepEqual(range.members, before?.[index]?.members);
    assert.deepEqual(result?.ranges[1 - index], before?.[1 - index]);
  });
}

test("withholds the assessment for a gap pointing to an unknown table part", () => {
  const { inventory, check } = tableExample();
  inventory.comparison.gaps[0].part = "other-note";
  const { issues, result } = check();
  assert.equal(result, undefined);
  assert.match(issues[0], /gaps\[0\].part: unknown/);
});

test("keeps all reasons for the same table without adding another open member", () => {
  const { inventory, check } = tableExample();
  inventory.comparison.examined.pop();
  inventory.comparison.gaps.push({
    part: "dusk-row",
    status: "deferred",
    reason: "Deferred to second pass",
    locator: "Page 19",
  });
  const { issues, result } = check();
  assert.deepEqual(issues, []);
  const chapter = result?.ranges[0];
  assert.ok(chapter?.members);
  assert.deepEqual(chapter.inventory.open, ["dusk"]);
  assert.deepEqual(
    chapter.members[2].gaps.map((g) => g.status),
    ["deferred", "missing"],
  );
});

for (const status of ["missing", "restricted", "deferred"]) {
  test(
    "retains a known " + status + " table even without inventory positions",
    () => {
      const { inventory, check } = tableExample();
      inventory.entries.splice(1, 2);
      inventory.comparison.examined.splice(1, 2);
      inventory.comparison.gaps.push({
        part: "dawn",
        status,
        locator: "Upper grid",
        reason: "Original comparison outstanding",
      });
      const { issues, result } = check();
      assert.deepEqual(issues, []);
      const chapter = result?.ranges[0];
      assert.ok(chapter?.members);
      assert.equal(chapter.expected, 3);
      assert.deepEqual(chapter.inventory.open, ["dawn", "dusk"]);
      assert.equal(chapter.members[0].gaps[0].status, status);
    },
  );
}

test("rejects completion without the surveyed note even if the remaining entries were checked", () => {
  const { inventory, check } = tableExample();
  inventory.comparison.result = "complete";
  inventory.comparison.gaps = [];
  const { issues, result } = check();
  assert.equal(result, undefined);
  assert.match(issues[0], /survey.*expected table or part/);
});

test("rejects a note linked to a different cell in the survey", () => {
  const { selection, check } = tableExample();
  selection.ranges[0].survey.tables[2].parts[1].qualifies = "r1c3";
  const { issues, result } = check();
  assert.equal(result, undefined);
  assert.match(issues[0], /parts\[1\].qualifies/);
});

test("rejects duplicate table contributions without printing unsanctioned fields", (t) => {
  const w = propertyWorkspace(t, "coverage", "expected-tables");
  const records = w.load();
  const list = records[1].ranges[0].survey.tables;
  list.push({ ...list[0], detail: "PRIVATE SENTINEL" });
  w.save(records);
  const run = w.check();
  assert.equal(run.status, 1);
  assert.equal(run.stdout, "");
  assert.match(run.stderr, /tables\[3\].id: duplicate/);
  assert.doesNotMatch(run.stderr, /PRIVATE SENTINEL/);
});

test("ignores another index and a rule mention in the neighboring spell", () => {
  const records = structuredClone(sources);
  const [spell, chapter] = records;
  spell.captures.push({ ...spell.captures[1], id: "another-index" });
  chapter.inventory.entries.push(
    {
      kind: "rule",
      id: "light",
      parent: "ch-b",
      order: 4,
      page: "9",
      locator: "Below example",
    },
    {
      kind: "mention",
      target: "light",
      parent: "beacon",
      order: 1,
      page: "9",
      locator: "In second spell",
    },
  );
  const { reports, findings } = assess(records);
  assert.deepEqual(findings, []);
  const { issues, result } = checkCoverage(selection, reports, drafts);
  assert.deepEqual(issues, []);
  assert.deepEqual(result?.combined.inventory.met, ["ward"]);
  assert.deepEqual(result?.combined.inventory.open, ["beacon"]);
});

for (const [field, value] of [
  ["revision", "Other printing"],
  ["language", "de"],
  ["kind", "table"],
  ["outcomes", ["inventory", "inventory"]],
  ["spell", { ...(selection.spell as object), item: "beacon" }],
  ["chapter", { ...(selection.chapter as object), pageTo: "10" }],
] as const) {
  test("withholds counts for a mismatched selection of " + field, () => {
    const { reports } = assess(sources);
    const { issues, result } = checkCoverage(
      { ...selection, [field]: value },
      reports,
      drafts,
    );
    assert.equal(result, undefined);
    assert.match(issues[0], new RegExp("coverage." + field));
  });
}
