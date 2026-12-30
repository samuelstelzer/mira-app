import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";
import { assess } from "./assessment.ts";
import { checkCoverage } from "./coverage.ts";
import { readEditorialFile, coverageFile, file } from "./source-file.ts";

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
  const record = w.load();
  record.chapter.complete = "PRIVATE SENTINEL";
  w.save(record);
  const result = w.check();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(
    result.stderr,
    /coverage.yaml:coverage.chapter: unexpected field/,
  );
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL/);
});

const selection = readEditorialFile(coverageFile).value as Record<
  string,
  unknown
>;
const sources = readEditorialFile(file).value as any[];
const drafts = { drafts: [], reviews: new Map(), findings: [] };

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
