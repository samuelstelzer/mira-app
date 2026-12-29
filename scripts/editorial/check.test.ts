import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { parse, stringify } from "yaml";

const file = "editorial/sources.yaml";
const fixture = readFileSync(new URL("../../" + file, import.meta.url), "utf8");

function workspace(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-editorial-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, "editorial"));
  return (input: string, ...args: string[]) => {
    writeFileSync(join(cwd, file), input);
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(import.meta.dirname, "check.ts"), ...args],
      { cwd, encoding: "utf8" },
    );
    assert.equal(readFileSync(join(cwd, file), "utf8"), input);
    return { status, stdout, stderr };
  };
}

test("checks identity against the corrected original while storage remains disputed", (t) => {
  const run = workspace(t);
  const result = run(fixture, "identity", "guide-v1-en-lantern", "ward");
  assert.equal(result.status, 0, result.stderr);
  const evidence = JSON.parse(result.stdout);
  assert.equal(evidence.permission.id, "identify-spell");
  assert.equal(evidence.permission.terms.use, "identity");
  assert.equal(evidence.item.id, "ward");
  assert.equal(evidence.errata[0].id, "e1");
  assert.match(evidence.basis, /^[a-f0-9]{64}$/);
});

test("reopens the Field Guide in a fresh process with no inventory or source texts", (t) => {
  const run = workspace(t);
  const [original] = parse(fixture);
  delete original.inventory;
  delete original.inventoryScope;
  const input = stringify([original]);
  const first = run(input);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(run(input), first);
  const report = JSON.parse(first.stdout).find(
    (item: { origin: string }) => item.origin === "guide-v1-en-lantern",
  );
  assert.equal(report.purpose, "locate-and-assess");
  assert.deepEqual(report.basis, ["guide-v1-en-lantern", "e1"]);
  assert.deepEqual(report.editorReview, [{ id: "reply", conflictsWith: "e1" }]);
  assert.equal(report.captures.length, 3);
  const old = report.captures.find(
    (c: { result: string }) => c.result === "excluded",
  );
  assert.equal(old.id, "index-old");
  const saved = parse(fixture).find(
    (s: { id: string }) => s.id === report.origin,
  );
  assert.match(
    saved.captures.find((c: { id: string }) => c.id === old.id).reason,
    /omits the second page/,
  );
  const { lookup, inventory, storage, translation, redistribution } =
    report.permissions;
  assert.equal(lookup.result, "usable");
  assert.equal(inventory.result, "usable");
  assert.match(inventory.terms.material, /page ranges/);
  assert.match(inventory.terms.restrictions, /headings/);
  assert.equal(storage.result, "open");
  assert.match(storage.reason, /conflict/);
  assert.match(storage.next, /publisher/);
  assert.equal(translation.result, "open");
  assert.equal(redistribution.result, "excluded");
  assert.match(redistribution.reason, /prohibits/);
});

test("rejects an unsupported claim, accepts explicit uncertainty and rechecks only inventory", (t) => {
  const run = workspace(t);
  const source = parse(fixture).find(
    (s: { id: string }) => s.id === "guide-v1-en-lantern",
  );
  const original = JSON.parse(run(stringify([source])).stdout)[0].permissions;
  const index = source.decisions.findIndex(
    (d: { use: string }) => d.use === "inventory",
  );
  const claim = source.decisions[index];
  const restored = { ...claim, id: "restored", supersedes: "pending" };
  delete claim.termsRef;
  claim.reason = "PRIVATE SENTINEL";
  const invalid = stringify([source]);
  const failure = run(invalid);
  assert.deepEqual(failure, {
    status: 1,
    stdout: "",
    stderr:
      file +
      ":sources[0].decisions[" +
      index +
      "].termsRef: expected terms for inventory in this scope\n",
  });
  assert.deepEqual(run(invalid), failure);
  const pending = {
    id: "pending",
    use: "inventory",
    result: "open",
    reason: "Missing notice",
    next: "Request a copy",
  };
  source.decisions[index] = pending;
  const read = () => JSON.parse(run(stringify([source])).stdout)[0].permissions;
  assert.deepEqual(read(), { ...original, inventory: pending });
  source.decisions.push(restored);
  const resolved = read();
  assert.deepEqual(resolved, {
    ...original,
    inventory: { ...restored, terms: original.inventory.terms },
  });
  const dispute = {
    ...pending,
    id: "review",
    supersedes: "restored",
    reason: "Notice disputed",
    next: "Check revision",
  };
  source.decisions.push(dispute);
  const reopened = read();
  assert.deepEqual(reopened, { ...original, inventory: dispute });
  const history = parse(stringify([source]))[0].decisions;
  const previous = history.find(
    (d: { id: string }) => d.id === reopened.inventory.supersedes,
  );
  assert.equal(previous.termsRef, "inventory-notice");
  assert.equal(
    history.find((d: { id: string }) => d.id === previous.supersedes).reason,
    "Missing notice",
  );
});

test("flags a storage claim left standing despite the conflicting insert", (t) => {
  const source = parse(fixture).find(
    (s: { id: string }) => s.id === "guide-v1-en-lantern",
  );
  source.decisions = source.decisions.filter(
    (d: { id: string }) => d.id !== "disputed-storage",
  );
  const check = workspace(t)(stringify([source]));
  assert.equal(check.status, 1);
  assert.equal(check.stdout, "");
  assert.match(check.stderr, /terms\[3\].*storage/);
});

for (const result of ["open", "excluded"]) {
  test("withholds inventory after reassessment as " + result, (t) => {
    const source = parse(fixture).find(
      (s: { id: string }) => s.id === "guide-v1-en-lantern",
    );
    source.decisions.push({
      id: "recheck",
      supersedes: "record-structure",
      use: "inventory",
      result,
      reason: "Unreliable pagination",
      ...(result === "open" && { next: "Check page range" }),
    });
    const check = workspace(t)(stringify([source]), "inventory", source.id);
    assert.deepEqual(check, {
      status: 1,
      stdout: "",
      stderr: file + ": guide-v1-en-lantern.inventory: " + result + "\n",
    });
  });
}

for (const scope of [
  [],
  ["guide-v1-en-beacon"],
  ["guide-v1-de-lantern"],
  ["guide-v2-en-lantern"],
]) {
  test("blocks inventory outside its scope: " + scope.join(" "), (t) => {
    const result = workspace(t)(fixture, "inventory", ...scope);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /scope/);
  });
}

test("returns only applicable inventory facts for the requested scope", (t) => {
  const result = workspace(t)(fixture, "inventory", "guide-v1-en-lantern");
  assert.equal(result.status, 0, result.stderr);
  const decision = JSON.parse(result.stdout);
  assert.equal(decision.result, "usable");
  assert.equal(decision.terms.appliesTo, "guide-v1-en-lantern");
  assert.equal(decision.use, "inventory");
  assert.match(decision.terms.restrictions, /headings/);
});

const scope = "guide-v1-en-lantern";
const spell = ["opening", "scaling", "table", "notes"];

const chapter = "guide-v1-en-chapter-two";
const nextChapter = "guide-v1-en-chapter-three";

test("reopens the chapter twice with one reviewed spell and separate same-page examples", (t) => {
  const run = workspace(t);
  const result = run(fixture, "parts", chapter);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(run(fixture, "parts", chapter), result);
  const expanded = JSON.parse(result.stdout);
  const previous = JSON.parse(run(fixture, "range", scope, "ward").stdout);
  assert.deepEqual(expanded.entries.slice(1, 10), previous.entries.slice(1));
  assert.equal(expanded.entries.length, 12);
  assert.deepEqual(expanded.extension.retained, [
    {
      scope,
      item: "ward",
      ref: previous.comparison.ref,
      examined: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    },
  ]);
  assert.deepEqual(expanded.extension.unexamined, [0, 10, 11]);
  assert.equal(expanded.entries[10].id, "beacon");
  assert.equal(run(fixture, "range", chapter, "ch-b").status, 1);
  const next = JSON.parse(run(fixture, "parts", nextChapter).stdout);
  assert.deepEqual(
    [expanded.entries[11], next.entries[1]].map((e) => [
      e.id,
      e.label,
      e.parent,
      e.page,
      e.locator,
    ]),
    [
      ["example-b", "Example", "ch-b", "9", "Below the second spell"],
      ["example-c", "Example", "ch-c", "9", "Below the third chapter marker"],
    ],
  );
});

test("rechecks just the disputed footnote against the saved original without closing the chapter", (t) => {
  const run = workspace(t);
  const records = parse(fixture);
  const [original, expanded] = records;
  const note = original.inventory.entries.at(-1);
  const candidate = { ...note, locator: "PRIVATE SENTINEL" };
  expanded.inventory.entries.push(candidate);
  const pending = stringify(records);
  const result = run(pending, "parts", chapter);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(run(pending, "parts", chapter), result);
  assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE SENTINEL/);
  const inventory = JSON.parse(result.stdout);
  assert.deepEqual(inventory.extension.conflicts, [
    {
      scope,
      item: "ward",
      position: 9,
      proposed: "sources[1].inventory.entries[3]",
      changed: ["locator"],
    },
  ]);
  assert.deepEqual(inventory.entries[9], note);
  const prior = JSON.parse(run(fixture, "range", scope, "ward").stdout);
  const open = JSON.parse(run(pending, "parts", scope).stdout);
  assert.deepEqual(open.comparison, prior.comparison);
  assert.equal(open.recheck.chapterScope, chapter);
  for (const use of ["range", "draft"]) {
    const blocked = run(pending, use, scope, "ward");
    assert.equal(blocked.status, 1);
    assert.match(blocked.stderr, /range open/);
  }
  const other = run(fixture, "parts", nextChapter);
  assert.deepEqual(run(pending, "parts", nextChapter), other);

  candidate.locator = note.locator;
  expanded.inventory.comparison = {
    ...original.inventory.comparison,
    ref: "Simulated footnote recheck C2, p. 9",
    appliesTo: chapter,
    item: "ch-b",
    result: "open",
    examined: [{ ...note }],
    gaps: [
      {
        part: "chapter",
        status: "unexamined",
        locator: "Chapter 2, pp. 8–9",
        reason: "Check remaining markers",
      },
    ],
  };
  const repaired = stringify(records);
  const rechecked = run(repaired, "parts", chapter);
  assert.equal(rechecked.status, 0, rechecked.stderr);
  assert.deepEqual(run(repaired, "parts", chapter), rechecked);
  const after = JSON.parse(rechecked.stdout);
  assert.deepEqual(after.extension.conflicts, []);
  assert.equal(after.comparison.ref, expanded.inventory.comparison.ref);
  assert.deepEqual(after.comparison.examined, [9]);
  assert.deepEqual(after.extension.retained, inventory.extension.retained);
  assert.deepEqual(after.comparison.unexamined, [0, 10, 11]);
  assert.equal(after.completeness, "open");
  assert.deepEqual(
    JSON.parse(run(repaired, "range", scope, "ward").stdout),
    prior,
  );
  assert.deepEqual(run(repaired, "parts", nextChapter), other);
  original.inventory.decision = "previous";
  const table = original.inventory.entries[4];
  expanded.inventory.entries.pop();
  const localEntries = expanded.inventory.entries;
  for (const repeated of [[{ ...table }, { ...note }], [{ ...note }], []]) {
    expanded.inventory.entries = [...localEntries, ...repeated];
    const withheld = stringify(records);
    assert.deepEqual(run(withheld, "parts", nextChapter), other);
    const blocked = run(withheld, "parts", chapter);
    assert.equal(blocked.status, 1);
    assert.match(blocked.stderr, /included inventory unavailable/);
    assert.equal(blocked.stdout, "");
  }
});

test("keeps a structurally valid inventory unchecked without source comparison", (t) => {
  const run = workspace(t);
  const [source] = parse(fixture);
  delete source.inventory.comparison;
  const input = stringify([source]);
  const first = run(input, "parts", scope);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(run(input, "parts", scope), first);
  assert.doesNotMatch(
    first.stdout,
    /Lantern Ward|Beacon|excerpt|storage|approval|heading/i,
  );
  const inventory = JSON.parse(first.stdout);
  assert.equal(inventory.completeness, "open");
  assert.equal(inventory.publicationCompleteness, "open");
  assert.equal(inventory.comparison, undefined);
  assert.equal(inventory.appliesTo, scope);
  assert.equal(inventory.decision, "record-structure");
  assert.deepEqual(
    inventory.entries.map((entry: { kind: string }) => entry.kind),
    [
      "chapter",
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
  const [chapter, entry, opening, scaling, table, ...details] =
    inventory.entries;
  assert.equal(chapter.locator, "Chapter 2");
  assert.equal(entry.parent, chapter.id);
  assert.equal(entry.page, "8");
  assert.equal(entry.pageTo, "9");
  assert.equal(entry.endBefore, "Next spell on page 9");
  assert.equal(opening.page, "8");
  assert.equal(scaling.page, "9");
  assert.equal(scaling.parent, entry.id);
  assert.equal(table.parent, entry.id);
  for (const detail of details) {
    assert.equal(detail.parent, table.id);
    assert.equal(detail.page, "9");
  }
  assert.deepEqual(
    details.map((d: { qualifies?: string }) => d.qualifies),
    ["all", "r1c2", "r1c2", undefined, "r1c2"],
  );
  assert.equal(details[3].cell, "r1c2");
  assert.equal(details[3].id, undefined);
  assert.equal(scaling.id, undefined);
});

test("reopens only the compared spell with its chapter and the wider book open", (t) => {
  const run = workspace(t);
  const result = run(fixture, "parts", scope);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(run(fixture, "parts", scope), result);
  const inventory = JSON.parse(result.stdout);
  assert.equal(inventory.completeness, "complete");
  assert.equal(inventory.publicationCompleteness, "open");
  assert.equal(inventory.comparison.item, "ward");
  assert.equal(inventory.comparison.copyRef, parse(fixture)[0].copyRef);
  assert.deepEqual(inventory.comparison.gaps, []);
  assert.deepEqual(
    inventory.comparison.examined,
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  );
  assert.deepEqual(inventory.comparison.unexamined, []);
  assert.equal(inventory.entries[1].endBefore, "Next spell on page 9");
  assert.equal(inventory.entries.at(-1).kind, "footnote");
  assert.doesNotMatch(
    result.stdout,
    /Lantern Ward|Beacon|excerpt|storage|approval|heading/i,
  );
});

for (const args of [
  [scope],
  [scope, "neighbor"],
  [scope, "ward", "neighbor"],
  ["guide-v1-de-lantern", "ward"],
  ["guide-v2-en-lantern", "ward"],
]) {
  test(
    "withholds the range outside the exact selection " + args.join(" "),
    (t) => {
      const result = workspace(t)(fixture, "range", ...args);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /range/);
    },
  );
}

test("keeps the complete range independent of permission to transcribe", (t) => {
  const run = workspace(t);
  const [source] = parse(fixture);
  delete source.excerptApproval;
  const input = stringify([source]);
  const range = run(input, "range", scope, "ward");
  assert.equal(range.status, 0, range.stderr);
  assert.deepEqual(range, run(fixture, "parts", scope));
  const blocked = run(input, "excerpt", scope, "opening");
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /storage open .*approval missing/);
});

function missingContinuation() {
  const [source] = parse(fixture);
  const { entries, comparison } = source.inventory;
  entries.splice(3);
  delete entries[1].pageTo;
  delete entries[1].endBefore;
  comparison.result = "open";
  comparison.ref = "Simulated editorial log C0, page 8 checked";
  comparison.examined.splice(3);
  delete comparison.examined[1].pageTo;
  delete comparison.examined[1].endBefore;
  comparison.gaps = [
    {
      part: "continuation",
      status: "unexamined",
      locator: "Page 9",
      reason: "Page unavailable",
    },
    {
      part: "end",
      status: "ambiguous",
      locator: "After page 8",
      reason: "Where does the next spell begin?",
    },
  ];
  return source;
}

test("resumes the same spell after locating the missing continuation and its end", (t) => {
  const run = workspace(t);
  const source = missingContinuation();
  const pending = stringify([source]);
  const partial = run(pending, "parts", scope);
  assert.equal(partial.status, 0, partial.stderr);
  assert.deepEqual(run(pending, "parts", scope), partial);
  const before = JSON.parse(partial.stdout);
  assert.equal(before.completeness, "open");
  assert.equal(before.entries[1].endBefore, undefined);
  assert.equal(before.comparison.examined.length, 3);
  assert.deepEqual(before.comparison.gaps, source.inventory.comparison.gaps);
  const blocked = run(pending, "range", scope, "ward");
  assert.equal(blocked.status, 1);
  assert.equal(blocked.stdout, "");
  assert.match(blocked.stderr, /inventory.*open/);
  const restored = run(fixture, "range", scope, "ward");
  assert.equal(restored.status, 0, restored.stderr);
  const after = JSON.parse(restored.stdout);
  assert.equal(after.item, before.entries[1].id);
  assert.equal(after.entries[1].id, after.item);
  assert.equal(after.entries[1].endBefore, "Next spell on page 9");
  assert.equal(after.entries[4].kind, "table");
  assert.equal(after.entries.at(-1).parent, after.entries[4].id);
  assert.equal(after.entries.at(-1).kind, "footnote");
  assert.equal(after.entries.length, 10);
  assert.equal(after.completeness, "complete");
  assert.equal(after.publicationCompleteness, "open");
  assert.doesNotMatch(
    restored.stdout,
    /excerpt|approval|storage|Lantern Ward|Beacon/i,
  );
});

test("rejects completion with an unresolved end and unexamined continuation", (t) => {
  const source = missingContinuation();
  source.inventory.comparison.result = "complete";
  const failed = workspace(t)(stringify([source]));
  assert.equal(failed.status, 1);
  assert.equal(failed.stdout, "");
  assert.match(failed.stderr, /comparison.result.*gap/);
});

for (const status of ["missing", "restricted"]) {
  test("keeps a " + status + " footnote visible only as a located gap", (t) => {
    const [source] = parse(fixture);
    const { entries, comparison } = source.inventory;
    entries.pop();
    comparison.examined.pop();
    comparison.result = "open";
    const gap = {
      part: "footnote",
      status,
      locator: "Page 9 below table",
      reason: "Note marker needs review",
    };
    comparison.gaps.push(gap);
    const run = workspace(t);
    const open = run(stringify([source]), "parts", scope);
    assert.equal(open.status, 0, open.stderr);
    const report = JSON.parse(open.stdout);
    assert.equal(report.completeness, "open");
    assert.deepEqual(report.comparison.gaps, [gap]);
    comparison.result = "complete";
    const invalid = run(stringify([source]));
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /comparison.result.*gap/);
  });
}

test("detects removal of a structurally optional footnote through the original comparison", (t) => {
  const [source] = parse(fixture);
  source.inventory.entries.pop();
  const run = workspace(t);
  const input = stringify([source]);
  const stale = run(input);
  assert.equal(stale.status, 1);
  assert.equal(stale.stdout, "");
  assert.match(stale.stderr, /comparison.examined\[9\]/);
  assert.deepEqual(run(input), stale);
  delete source.inventory.comparison;
  const unchecked = run(stringify([source]), "parts", scope);
  assert.equal(unchecked.status, 0, unchecked.stderr);
  assert.equal(JSON.parse(unchecked.stdout).completeness, "open");
});

for (const result of ["open", "excluded", "unassessed", "replaced"]) {
  test("withholds saved parts for inventory decision " + result, (t) => {
    const [source] = parse(fixture);
    if (result === "unassessed") {
      source.decisions = source.decisions.filter(
        (d: { use: string }) => d.use !== "inventory",
      );
    } else {
      source.decisions.push({
        id: "updated",
        supersedes: "record-structure",
        use: "inventory",
        result: result === "replaced" ? "usable" : result,
        reason: "New assessment",
        ...(result === "replaced" && { termsRef: "inventory-notice" }),
        ...(result === "open" && { next: "Review boundaries" }),
      });
    }
    const run = workspace(t);
    const input = stringify([source]);
    const full = run(input);
    assert.equal(full.status, 0, full.stderr);
    const report = JSON.parse(full.stdout)[0];
    assert.equal(report.inventory, undefined);
    assert.match(report.inventoryBlocker, /inventory decision/);
    assert.doesNotMatch(
      full.stdout,
      /First paragraph under entry marker|Self-contained opening|First marker below table/,
    );
    for (const part of report.excerpts) {
      assert.equal(part.entry, undefined);
      assert.equal(part.context, undefined);
      assert.equal(part.correction, undefined);
    }
    const check = run(input, "parts", scope);
    assert.equal(check.status, 1);
    assert.equal(check.stdout, "");
    assert.match(check.stderr, /inventory.*decision/);
    const blocked = run(input, "range", scope, "ward");
    assert.deepEqual(blocked, check);
  });
}

for (const [label, index, change, reason] of [
  ["missing parent", 1, { parent: "absent" }, /parent.*unknown/],
  ["cycle", 1, { parent: "progression" }, /parent.*cycle/],
  ["duplicate identity", 4, { id: "ward" }, /id.*duplicate/],
  ["ambiguous order", 3, { order: 1 }, /order.*duplicate/],
  ["foreign version", 1, { parent: "v2-ch-b" }, /parent.*unknown/],
  ["German chapter", 1, { parent: "de-ch-b" }, /parent.*unknown/],
  ["wrong owner", 9, { parent: "ward" }, /parent.*table/],
  ["unknown value", 9, { qualifies: "r1c3" }, /qualifies.*cell/],
  ["unknown field", 1, { heading: "PRIVATE SENTINEL" }, /unexpected field/],
  ["outside the spell", 3, { page: "10" }, /page.*outside/],
  ["outside the assessed pages", 1, { pageTo: "10" }, /page.*scope/],
  ["wrong spell", 1, { id: "neighbor" }, /id.*scope/],
  ["wrong chapter", 0, { id: "de-ch-b" }, /id.*scope/],
  ["missing end", 1, { endBefore: "" }, /endBefore/],
  ["invalid cell", 8, { cell: "illegal" }, /cell/],
  ["out-of-order pages", 2, { page: "8", order: 4 }, /order.*page/],
] as const) {
  test(
    "locates a single inventory error and rechecks the repair: " + label,
    (t) => {
      const run = workspace(t);
      const [source] = parse(fixture);
      Object.assign(source.inventory.entries[index], change, {
        locator: "PRIVATE SENTINEL",
      });
      const invalid = stringify([source]);
      const failure = run(invalid, "parts", scope);
      assert.equal(failure.status, 1);
      assert.equal(failure.stdout, "");
      assert.doesNotMatch(failure.stderr, /PRIVATE SENTINEL/);
      assert.ok(
        failure.stderr
          .split("\n")
          .some(
            (line) =>
              line.startsWith(
                file + ":sources[0].inventory.entries[" + index + "]",
              ) && reason.test(line),
          ),
        failure.stderr,
      );
      assert.deepEqual(run(invalid, "parts", scope), failure);
      assert.equal(run(fixture, "parts", scope).status, 0);
    },
  );
}

test("rejects a return to the first page after a paragraph spans two pages", (t) => {
  const [source] = parse(fixture);
  delete source.inventory.comparison;
  const entries = source.inventory.entries;
  entries[2].pageTo = "9";
  entries[3].page = "8";
  const run = workspace(t);
  const failure = run(stringify([source]), "parts", scope);
  assert.equal(failure.status, 1);
  assert.match(failure.stderr, /entries\[3\].order.*page/);
  entries[3].page = "9";
  assert.equal(run(stringify([source]), "parts", scope).status, 0);
});

test("checks recorded scope fields even before the first inventory", (t) => {
  const [source] = parse(fixture);
  delete source.inventory;
  const run = workspace(t);
  assert.equal(run(stringify([source])).status, 0);
  source.inventoryScope.heading = "PRIVATE SENTINEL";
  const failure = run(stringify([source]));
  assert.equal(failure.status, 1);
  assert.match(failure.stderr, /inventoryScope: unexpected field/);
  assert.doesNotMatch(failure.stderr, /PRIVATE SENTINEL/);
});

test("reports the surviving footnote when its table is removed", (t) => {
  const [source] = parse(fixture);
  source.inventory.entries.splice(4, 1);
  const failure = workspace(t)(stringify([source]));
  assert.equal(failure.status, 1);
  assert.equal(failure.stdout, "");
  assert.match(failure.stderr, /entries\[8\].parent: unknown/);
});

function resolvedSource() {
  const source = parse(fixture).find((s: { id: string }) => s.id === scope);
  const notice = source.terms.find(
    (term: { id: string }) => term.id === "storage-notice",
  );
  source.terms.push({
    ...notice,
    id: "answer",
    ref: "Publisher clarification C for notice B",
  });
  source.decisions.push({
    id: "resolved",
    use: "storage",
    result: "usable",
    supersedes: "disputed-storage",
    termsRef: "answer",
    reason: "Publisher confirms private storage",
  });
  return source;
}

test("keeps all four approved parts blocked by the saved storage conflict", (t) => {
  const check = workspace(t)(fixture, "excerpt", scope, ...spell);
  assert.equal(check.status, 1);
  assert.equal(check.stdout, "");
  assert.deepEqual(
    check.stderr.trimEnd().split("\n"),
    spell.map(
      (part, index) =>
        file +
        ": " +
        scope +
        "." +
        part +
        " (p. " +
        (index === 0 ? 8 : 9) +
        "): storage open (disputed terms)",
    ),
  );
});

test("checks one saved excerpt approval for both pages after storage is resolved", (t) => {
  const run = workspace(t);
  const source = resolvedSource();
  const { excerptApproval, ...pending } = source;
  const missing = run(stringify([pending]), "excerpt", scope, "opening");
  assert.deepEqual(missing, {
    status: 1,
    stdout: "",
    stderr: file + ": " + scope + ".opening (p. 8): approval missing\n",
  });
  assert.equal(excerptApproval.ref, "Simulated editor log, decision D1");
  const input = stringify([source]);
  const first = run(input, "excerpt", scope, ...spell);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(JSON.parse(first.stdout), {
    scope,
    parts: [
      { part: "opening", page: "8" },
      { part: "scaling", page: "9" },
      { part: "table", page: "9" },
      { part: "notes", page: "9" },
    ],
  });
  assert.deepEqual(run(input, "excerpt", scope, ...spell), first);
  assert.equal(run(input, "excerpt", scope, "notes").status, 0);
});

test("withholds the approved excerpt when storage is disputed again without leaking notes", (t) => {
  const run = workspace(t);
  const source = resolvedSource();
  const before = JSON.parse(run(stringify([source])).stdout)[0].permissions;
  source.decisions.push({
    id: "reopened",
    use: "storage",
    result: "open",
    termsRef: "storage-conflict",
    supersedes: "resolved",
    reason: "PRIVATE SENTINEL",
    next: "PRIVATE SENTINEL",
  });
  source.excerptApproval.ref = "PRIVATE SENTINEL";
  const input = stringify([source]);
  const check = run(input, "excerpt", scope, "table");
  assert.deepEqual(check, {
    status: 1,
    stdout: "",
    stderr:
      file + ": " + scope + ".table (p. 9): storage open (disputed terms)\n",
  });
  assert.deepEqual(run(input, "excerpt", scope, "table"), check);
  const after = JSON.parse(run(input).stdout)[0].permissions;
  assert.deepEqual(after.inventory, before.inventory);
  for (const decisions of [before, after]) {
    assert.equal(decisions.translation.result, "open");
    assert.equal(decisions.redistribution.result, "excluded");
  }
});

test("blocks both missing prerequisites separately for a saved excerpt", (t) => {
  const source = parse(fixture).find((s: { id: string }) => s.id === scope);
  delete source.excerptApproval;
  const check = workspace(t)(stringify([source]), "excerpt", scope, "notes");
  assert.equal(check.status, 1);
  assert.equal(check.stdout, "");
  assert.match(check.stderr, /storage open .*approval missing/);
});

test("rejects a saved excerpt approval without its decision reference", (t) => {
  const source = resolvedSource();
  delete source.excerptApproval.ref;
  const check = workspace(t)(stringify([source]), "excerpt", scope, "table");
  assert.equal(check.status, 1);
  assert.equal(check.stdout, "");
  assert.match(check.stderr, /sources\[0\]\.excerptApproval\.ref/);
});

test("blocks an ambiguous excerpt without blocking the clear part on the same page", (t) => {
  const run = workspace(t);
  const source = resolvedSource();
  source.excerptParts.find((p: { id: string }) => p.id === "notes").boundary =
    "uncertain";
  const input = stringify([source]);
  const both = run(input, "excerpt", scope, "table", "notes");
  assert.deepEqual(both, {
    status: 1,
    stdout: "",
    stderr: file + ": " + scope + ".notes (p. 9): uncertain boundary\n",
  });
  assert.equal(run(input, "excerpt", scope, "table").status, 0);
});

for (const args of [
  [scope],
  [scope, "table", "beacon"],
  ["guide-v1-en-beacon", "opening"],
  ["guide-v1-de-lantern", "table"],
  ["guide-v2-en-lantern", "notes"],
  [scope, "PRIVATE SENTINEL"],
]) {
  test("rejects an unmatched excerpt request for " + args.join(" "), (t) => {
    const check = workspace(t)(
      stringify([resolvedSource()]),
      "excerpt",
      ...args,
    );
    assert.equal(check.status, 1);
    assert.equal(check.stdout, "");
    assert.match(check.stderr, /excerpt/);
    assert.doesNotMatch(check.stderr, /PRIVATE SENTINEL/);
  });
}

const duplicate =
  "editorial/sources.yaml:sources[0].evidence[6].id: duplicate of sources[0].evidence[5].id";
const missing =
  "editorial/sources.yaml:sources[0].captures[2].from: expected non-empty text";
for (const errors of [[duplicate], [missing], [missing, duplicate]]) {
  test("reports only unrepaired errors: " + errors.join(", "), (t) => {
    const run = workspace(t);
    const source = parse(fixture).find(
      (s: { id: string }) => s.id === "guide-v1-en-lantern",
    );
    source.location = "PRIVATE SENTINEL";
    if (errors.includes(duplicate))
      source.evidence[6].id = source.evidence[5].id;
    if (errors.includes(missing)) delete source.captures[2].from;
    const input = stringify([source]);
    const result = run(input);
    assert.deepEqual(result, {
      status: 1,
      stdout: "",
      stderr: errors.join("\n") + "\n",
    });
    assert.deepEqual(run(input), result);
  });
}

test("rejects malformed input without parser excerpts", (t) => {
  const result = workspace(t)("- publication: [PRIVATE SENTINEL");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /sources.yaml:1/);
  assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE SENTINEL/);
});

test("locates unsupported aliases without exposing their names or values", (t) => {
  const result = workspace(t)(
    "- issuer: &private PRIVATE SENTINEL\n  revision: *private\n",
  );
  assert.deepEqual(result, {
    status: 1,
    stdout: "",
    stderr: "editorial/sources.yaml:2: unsupported YAML alias\n",
  });
});

function draftWorkspace(t: TestContext, source = resolvedSource()) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-drafts-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const directory = join(cwd, "editorial");
  mkdirSync(directory);
  const save = () => writeFileSync(join(cwd, file), stringify([source]));
  save();
  const run = (script: string, args: string[], input?: string) => {
    const original = readFileSync(join(cwd, file), "utf8");
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(import.meta.dirname, script), ...args],
      { cwd, input, encoding: "utf8" },
    );
    assert.equal(readFileSync(join(cwd, file), "utf8"), original);
    return { status, stdout, stderr };
  };
  return {
    source,
    save,
    files: () => readdirSync(directory, { recursive: true }),
    path: join(directory, "drafts", scope + ".opening.json"),
    capture: (
      part = "opening",
      item = "ward",
      id = scope,
      input = JSON.stringify({
        wording: "PRIVATE SENTINEL",
        changes: "No changes",
      }),
    ) => run("capture.ts", [id, item, part], input),
    read: () => run("check.ts", ["draft", scope, "ward"]),
    check: () => run("check.ts", []),
  };
}

for (const [label, change, reason] of [
  ["open inventory", (s) => delete s.inventory.comparison, /inventory.*open/],
  ["storage conflict", (s) => s.decisions.pop(), /storage open/],
  [
    "excluded purpose",
    (s) => {
      s.decisions.at(-1).result = "excluded";
    },
    /storage excluded/,
  ],
  ["missing approval", (s) => delete s.excerptApproval, /approval missing/],
] as const satisfies readonly [
  string,
  (s: ReturnType<typeof resolvedSource>) => unknown,
  RegExp,
][]) {
  test("creates no draft for " + label, (t) => {
    const source = resolvedSource();
    change(source);
    const workspace = draftWorkspace(t, source);
    const result = workspace.capture();
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, reason);
    assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL/);
    assert.deepEqual(workspace.files(), ["sources.yaml"]);
  });
}

test("reopens a partial draft in reading order and withholds the restricted note", (t) => {
  const source = resolvedSource();
  source.excerptApproval.parts.pop();
  const workspace = draftWorkspace(t, source);
  const result = workspace.capture(
    "opening",
    "ward",
    scope,
    JSON.stringify({ wording: "The lantern shines.", changes: "No changes" }),
  );
  assert.equal(result.status, 0, result.stderr);
  const original = readFileSync(workspace.path, "utf8");
  const first = workspace.read();
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(workspace.read(), first);
  const { entries, completeness } = JSON.parse(first.stdout);
  assert.equal(completeness, "open");
  assert.equal(entries.length, 10);
  assert.equal(entries[0].locator, "Chapter 2");
  assert.equal(entries[1].status, "open");
  assert.equal(entries[2].status, "draft");
  assert.equal(entries[2].draft.wording, "The lantern shines.");
  assert.equal(entries[2].draft.copy.publication, "Field Guide");
  assert.equal(entries[2].draft.copy.version, "1");
  assert.equal(entries[2].draft.entry.page, "8");
  assert.equal(entries[4].status, "open");
  assert.equal(entries[9].part, "notes");
  assert.ok(entries[9].blockers.includes("outside approval"));
  for (const [part, item, id, reason] of [
    ["notes", "ward", scope, /notes.*p. 9.*outside approval/],
    ["table", "ward", scope, /context/],
    ["opening", "beacon", scope, /outside assessed item/],
    ["beacon", "ward", scope, /outside assessed scope/],
    ["opening", "ward", "guide-v2-en-lantern", /unknown scope/],
    ["opening", "ward", scope, /duplicate/],
  ] as const) {
    const failure = workspace.capture(part, item, id);
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, "");
    assert.match(failure.stderr, reason);
    assert.doesNotMatch(failure.stderr, /PRIVATE SENTINEL/);
    assert.equal(readFileSync(workspace.path, "utf8"), original);
    assert.equal(workspace.files().length, 3);
  }
  assert.deepEqual(workspace.read(), first);
  const full = workspace.check();
  assert.equal(full.status, 0, full.stderr);
  assert.doesNotMatch(full.stdout, /The lantern shines/);
});

test("rechecks saved draft evidence and current permission before disclosing wording", (t) => {
  const workspace = draftWorkspace(t);
  const result = workspace.capture();
  assert.equal(result.status, 0, result.stderr);
  const original = readFileSync(workspace.path, "utf8");
  const draft = JSON.parse(original);
  for (const [key, change] of [
    ["credit", { credit: "" }],
    ["changes", { changes: null }],
    ["copy", { copy: { ...draft.copy, language: "de" } }],
    ["entry", { entry: { ...draft.entry, page: "9" } }],
  ] as const) {
    writeFileSync(workspace.path, JSON.stringify({ ...draft, ...change }));
    const failure = workspace.check();
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, "");
    assert.match(failure.stderr, new RegExp("opening.*" + key));
    assert.doesNotMatch(failure.stderr, /PRIVATE SENTINEL/);
    writeFileSync(workspace.path, original);
    assert.equal(workspace.check().status, 0);
  }
  workspace.source.decisions.pop();
  workspace.save();
  const blocked = workspace.read();
  assert.equal(blocked.status, 1);
  assert.equal(blocked.stdout, "");
  assert.match(blocked.stderr, /opening.*storage open/);
  assert.doesNotMatch(blocked.stderr, /PRIVATE SENTINEL/);
  assert.equal(readFileSync(workspace.path, "utf8"), original);
});
