import assert from "node:assert/strict";
import { test } from "node:test";
import {
  readFileSync,
  writeFileSync,
  mkdtempSync,
  rmSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { inspectDocs } from "./docs.ts";
import { inspectWork } from "./planning/work.ts";
import { renderViews } from "./planning/views.ts";
import { refresh } from "./planning.ts";

test("check is read-only, sync is repeatable and backs up only changed outputs", (t) => {
  const root = mkdtempSync(join(tmpdir(), "mira-planning-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const views = renderViews(catalog);
  assert.equal(refresh(root, views, false).length, 5);
  assert.deepEqual(readdirSync(root), []);
  assert.equal(refresh(root, views, true).length, 5);
  const local = join(root, "planning/Local");
  const note = join(local, "Start.md");
  assert.match(readFileSync(note, "utf8"), /!\[\[Local\/Bereiche.base\]\]/);
  writeFileSync(note, "My links");
  const index = join(local, "Produktindex.md");
  const old = readFileSync(index, "utf8").replace(
    "MIR-2 · Movement",
    "MIR-2 · Old name",
  );
  writeFileSync(index, old);
  const board = join(local, "Features.base");
  const reformatted = JSON.stringify(parse(readFileSync(board, "utf8")));
  writeFileSync(board, reformatted);
  assert.deepEqual(refresh(root, views, false), ["Produktindex.md"]);
  assert.equal(readFileSync(index, "utf8"), old);
  assert.deepEqual(refresh(root, views, true), ["Produktindex.md"]);
  assert.deepEqual(refresh(root, views, true), []);
  assert.equal(readFileSync(note, "utf8"), "My links");
  assert.equal(readFileSync(board, "utf8"), reformatted);
  const backups = join(root, ".tmp/planning-sync");
  assert.equal(
    readFileSync(
      join(backups, readdirSync(backups)[0], "Produktindex.md"),
      "utf8",
    ),
    old,
  );
});

test("changed concept and spec sources invalidate only the dependent views", (t) => {
  const root = mkdtempSync(join(tmpdir(), "mira-planning-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  refresh(root, renderViews(catalog), true);
  const edited = new Map(docs);
  edited.set(
    "docs/concepts/character.md",
    "---\nowner: MIR-A\nstage: proposed\n---",
  );
  edited.set(feature, docs.get(feature)!.split("[Spec]")[0]);
  const result = inspectDocs(edited, new Set());
  assert.deepEqual(result.errors, []);
  const next = renderViews(result.catalog);
  assert.deepEqual(refresh(root, next, false), [
    "Produktindex.md",
    "Bereiche.base",
  ]);
  assert.deepEqual(refresh(root, next, true), [
    "Produktindex.md",
    "Bereiche.base",
  ]);
  assert.deepEqual(refresh(root, next, false), []);
});

test("concept status needs a concept for the owner and duplicate owners fail", () => {
  const withConcept = new Map(docs);
  withConcept.set(
    feature,
    docs.get(feature)!.replace("status: backlog", "status: concept"),
  );
  assert.deepEqual(inspectDocs(withConcept, new Set()).errors, []);
  withConcept.set(
    "docs/concepts/another.md",
    docs.get("docs/concepts/character.md")!,
  );
  assert.ok(
    inspectDocs(withConcept, new Set()).errors.some((e) =>
      e.includes("duplicate concept"),
    ),
  );
  withConcept.delete("docs/concepts/another.md");
  withConcept.delete("docs/concepts/character.md");
  assert.ok(
    inspectDocs(withConcept, new Set()).errors.some((e) =>
      e.includes("missing concept"),
    ),
  );
});

const feature = "planning/Features/MIR-2-movement.md";
const docs = new Map([
  [
    "planning/Epics/MIR-A-characters.md",
    "---\nkind: epic\nid: MIR-A\ntitle: Characters\n---",
  ],
  [
    "planning/Epics/MIR-Z-maps.md",
    "---\nkind: epic\nid: MIR-Z\ntitle: Maps\n---",
  ],
  ["docs/concepts/character.md", "---\nowner: MIR-A\nstage: agreed\n---"],
  [
    feature,
    "---\nkind: feature\nid: MIR-2\ntitle: Movement\nstatus: backlog\nepic: MIR-A\n---\n[Spec](../../specs/speed.md)",
  ],
  ["specs/speed.md", "# Speed"],
  [
    "planning/Features/MIR-10-notes.md",
    "---\nkind: feature\nid: MIR-10\ntitle: Notes\nstatus: backlog\n---\n`[Example](../../specs/speed.md)`",
  ],
]);
const { catalog, errors } = inspectDocs(docs, new Set());
const card = "Tasks/MIR-2/MIR-2-001-speed.md";
const body =
  "---\nkind: task\nid: MIR-2-001\nfeature: MIR-2\ntitle: Speed\nstatus: backlog\n---\n[Movement](../../../Features/MIR-2-movement.md)";
const report =
  "---\nkind: report\ntitle: Review\nfeature: MIR-2\ndecision: acceptance\nwaiting_on_me: true\nblocked_reason: Inspect speed\n---\n[[Features/MIR-2-movement|Movement]]";

test("renders numeric feature order, only actual spec links and all areas, including empty and standalone", () => {
  assert.deepEqual(errors, []);
  const views = renderViews(catalog);
  const index = views.get("Produktindex.md")!;
  assert.ok(index.indexOf("MIR-2 ·") < index.indexOf("MIR-10 ·"));
  assert.deepEqual(parse(index.split("---")[1]).spec_links, ["MIR-2"]);
  const board: { views: { name: string; filters: { and: string[] } }[] } =
    parse(views.get("Features.base")!);
  assert.ok(
    board.views.some(
      (v) => v.name === "Z · Maps" && v.filters.and.includes('epic == "MIR-Z"'),
    ),
  );
  assert.ok(board.views.some((v) => v.name === "Eigenständige Features"));
  assert.ok(!views.has("Feature-Board.md"));
  assert.match(views.get("Start.md")!, /Local\/Features\.base\|Features/);
  assert.match(
    parse(views.get("Bereiche.base")!).formulas.concept,
    /Abgestimmt/,
  );
  assert.equal(catalog.features.get("MIR-2")!.status, "backlog");
});

test("the overview opens the same short epic names as the dropdown", () => {
  const views = renderViews(catalog);
  const board = parse(views.get("Features.base")!);
  const overview = parse(views.get("Bereiche.base")!);
  for (const name of [
    "A · Charakterverwaltung",
    "Z · Maps",
    "Eigenständige Features",
  ]) {
    assert.ok(board.views.some((v: { name: string }) => v.name === name));
    assert.ok(overview.formulas.area.includes(JSON.stringify(name)));
  }
  assert.equal(
    overview.formulas.board,
    'link("Local/Features.base#" + formula.area, formula.area)',
  );
});

test("a specification in progress needs a linked feature report", () => {
  const source = report.replace("decision: acceptance", "stage: specification");
  const check = (note: string) =>
    inspectWork(catalog, new Map([["Reports/spec.md", note]]));
  assert.deepEqual(check(source), []);
  assert.ok(check(source.replace("feature: MIR-2", "")).length);
  assert.ok(check(source.split("[[")[0]).length);
  const task = body.replace("kind: task", "kind: task\nstage: specification");
  assert.ok(inspectWork(catalog, new Map([[card, task]])).length);
  const board = parse(renderViews(catalog).get("Features.base")!);
  assert.deepEqual(board.views[0].groupOrder, [
    "Backlog",
    "Concept",
    "In Specification",
    "Ready",
    "In Progress",
    "In Review",
    "Acceptance",
    "Ready to Merge",
    "Done",
  ]);
});

test("only the combined board repeats the area on each card", () => {
  const views = renderViews(catalog);
  const board = parse(views.get("Features.base")!);
  const [all, ...areas] = board.views.filter(
    (view: { type: string }) => view.type === "kanban",
  );
  assert.deepEqual(all.order, ["title", "formula.identity", "formula.detail"]);
  assert.equal(areas.length, catalog.epics.size + 1);
  for (const area of areas) {
    assert.deepEqual(area.order, ["title", "formula.compact"], area.name);
    assert.equal(area.groupBy.property, "formula.phase");
  }
  assert.match(board.formulas.compact, /^id \+ /);
  assert.doesNotMatch(board.formulas.compact, /epic|identity|Eigenständig/);
});

test("acceptance is recorded on reports, never tasks", () => {
  const invalid = body.replace(
    "status: backlog",
    "status: blocked\ndecision: acceptance\nwaiting_on_me: true\nblocked_reason: Review",
  );
  assert.ok(inspectWork(catalog, new Map([[card, invalid]])).length);
});

test("task ID must prefix the filename in its immediate owner directory", () => {
  const nested = body.replace("../../../Features/", "../../../../Features/");
  assert.ok(
    inspectWork(
      catalog,
      new Map([["Tasks/MIR-2/MIR-2-001-extra/prefix123-speed.md", nested]]),
    ).length,
  );
});

test("rejects orphaned, misfiled, duplicate and unlinked work and decisions without reasons", () => {
  const valid = new Map([
    [card, body],
    ["Reports/review.md", report],
  ]);
  assert.deepEqual(inspectWork(catalog, valid), []);
  for (const [path, src] of [
    [card, body.replace("feature: MIR-2", "feature: MIR-3")],
    [card, body.replace("status: backlog", "status: blocked")],
    [card, body.replace("backlog", "started")],
    [card, body.split("[Movement]")[0]],
    [card, body.replace("[Movement]", "`[Movement]").trim() + "`"],
    [card.replace("Tasks/MIR-2", "Tasks/MIR-3"), body],
    ["Reports/review.md", report.replace("Inspect speed", "")],
    ["Reports/review.md", report.replace("feature: MIR-2", "")],
    [
      "Reports/review.md",
      report.replace("waiting_on_me: true", 'waiting_on_me: "true"'),
    ],
  ])
    assert.ok(inspectWork(catalog, new Map([[path, src]])).length, path + src);
  assert.ok(
    inspectWork(
      catalog,
      new Map([...valid, [card.replace("speed", "pace"), body]]),
    ).length,
  );
  const completed = structuredClone(catalog);
  completed.features.get("MIR-2")!.status = "done";
  assert.ok(inspectWork(completed, valid).length >= 2);
  assert.deepEqual(
    inspectWork(completed, new Map([[card, body.replace("backlog", "done")]])),
    [],
  );
});

test("delivery requires a linked feature report", () => {
  for (const state of ["review", "changes-requested", "ready-to-merge"]) {
    const source = report.replace("decision: acceptance", "delivery: " + state);
    const check = (note: string) =>
      inspectWork(catalog, new Map([["Reports/qa.md", note]]));
    assert.deepEqual(check(source), []);
    assert.ok(check(source.split("[[")[0]).length);
    assert.ok(
      check(source.replace("delivery: " + state, "delivery: typo")).length,
    );
  }
});

test("a pending feature decision needs a backlink, a general decision does not", () => {
  const pending = report.replace("decision: acceptance\n", "").split("[[")[0];
  const check = (note: string) =>
    inspectWork(catalog, new Map([["Reports/question.md", note]]));
  assert.ok(check(pending).length);
  assert.deepEqual(check(pending.replace("feature: MIR-2\n", "")), []);
});

test("each feature has only one current delivery signal", () => {
  const signal = (state: string) =>
    report.replace("decision: acceptance", "delivery: " + state);
  assert.ok(
    inspectWork(
      catalog,
      new Map([
        ["Reports/a.md", signal("review")],
        ["Reports/b.md", signal("ready-to-merge")],
      ]),
    ).length,
  );
});
