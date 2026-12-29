import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { parse, stringify } from "yaml";
import { assess } from "./assessment.ts";
import { capture, draftRange, type DraftFile } from "./drafts.ts";
import { compareWording, wordingRange } from "./wording.ts";

const fixture = readFileSync(
  new URL("../../editorial/sources.yaml", import.meta.url),
  "utf8",
);
const scope = "guide-v1-en-lantern";

function permittedSpell() {
  const [source] = parse(fixture);
  source.decisions.push({
    id: "resolved",
    use: "storage",
    result: "usable",
    supersedes: "disputed-storage",
    termsRef: "storage-notice",
    reason: "Simulated confirmation of private storage",
  });
  // Name each position explicitly under the same simulated approval.
  for (const [id, index] of [
    ["heading", 1],
    ["caption", 5],
    ["units", 6],
    ["condition", 7],
    ["duration", 8],
  ] as const) {
    const { parent, order, kind, locator, page, cell, qualifies } =
      source.inventory.entries[index];
    const entry = {
      parent,
      order,
      kind,
      locator,
      ...(cell && { cell }),
      ...(qualifies && { qualifies }),
    };
    source.excerptParts.push({
      id,
      appliesTo: scope,
      page,
      boundary: "clear",
      entry,
    });
    source.excerptApproval.parts.push({ part: id, page, entry: { ...entry } });
  }
  return source;
}

function report(source = permittedSpell()) {
  const { findings, reports } = assess([source]);
  assert.deepEqual(findings, []);
  return reports[0];
}

const duration = { wording: "3*", changes: "No changes" };

test("does not transfer approval to a neighboring cell in the same row", () => {
  const source = permittedSpell();
  for (const entries of [
    source.inventory.entries,
    source.inventory.comparison.examined,
  ]) {
    entries[8].cell = "r1c3";
    for (const index of [6, 7, 9]) entries[index].qualifies = "r1c3";
  }
  const result = capture(report(source), "ward", "duration", duration, true);
  assert.equal(result.draft, undefined);
  assert.match(result.findings.join("\n"), /inventory location/);
});

test("requires an independent cell assignment in the approval", () => {
  const source = permittedSpell();
  source.excerptApproval.parts.at(-1).entry.cell = "r1c3";
  const result = capture(report(source), "ward", "duration", duration, true);
  assert.equal(result.draft, undefined);
  assert.match(result.findings.join("\n"), /approval does not cover/);
});

test("does not transfer a footnote to a different target", () => {
  const source = permittedSpell();
  source.inventory.entries[9].qualifies = "all";
  source.inventory.comparison.examined[9].qualifies = "all";
  const result = capture(
    report(source),
    "ward",
    "notes",
    { wording: "Indoors only", changes: "None" },
    true,
  );
  assert.equal(result.draft, undefined);
  assert.match(result.findings.join("\n"), /inventory location/);
});

test("keeps a duration in its spell context and never offers the isolated value when the note is restricted", () => {
  const source = permittedSpell();
  source.excerptApproval.parts = source.excerptApproval.parts.filter(
    (p: { part: string }) => p.part !== "notes",
  );
  const r = report(source);
  assert.equal(capture(r, "ward", "duration", duration).draft, undefined);
  const result = capture(r, "ward", "duration", duration, true);
  assert.deepEqual(result.findings, []);
  assert.equal(result.draft?.entry.cell, "r1c2");
  const files: DraftFile[] = [{ scope, part: "duration", value: result.draft }];
  const range = draftRange(r, "ward", files);
  assert.ok(range && typeof range !== "string");
  assert.equal(range.completeness, "open");
  assert.match(JSON.stringify(range), /notes.*outside approval/);
  assert.doesNotMatch(JSON.stringify(range), /3\*/);
});

const original = {
  scope,
  ref: "Simulated comparison W1 of wording and structure, pp. 8–9",
  copyRef: "Lantern Press archive, FG-1-EN-A, print copy 17",
  examined: [
    {
      part: "heading",
      page: "8",
      kind: "spell",
      parent: "ch-b",
      wording: "# Lantern Ward",
    },
    {
      part: "opening",
      page: "8",
      kind: "paragraph",
      parent: "ward",
      wording:
        "Light a **single** lantern.\n\n- Choose a door.\n- Guard its threshold.\n\nExample: a cellar door. See Light. The ward fails in rain.",
    },
    {
      part: "scaling",
      page: "9",
      kind: "scaling",
      parent: "ward",
      wording: "At higher levels, choose one more door.",
    },
    {
      part: "table",
      page: "9",
      kind: "table",
      parent: "ward",
      wording: "Ward timing",
    },
    {
      part: "caption",
      page: "9",
      kind: "caption",
      parent: "progression",
      qualifies: "all",
      wording: "Duration by signal",
    },
    {
      part: "units",
      page: "9",
      kind: "unit",
      parent: "progression",
      qualifies: "r1c2",
      wording: "Signal | Duration (rounds)",
    },
    {
      part: "condition",
      page: "9",
      kind: "condition",
      parent: "progression",
      qualifies: "r1c2",
      wording: "Steady light",
    },
    {
      part: "duration",
      page: "9",
      kind: "row",
      parent: "progression",
      cell: "r1c2",
      wording: "3*",
    },
    {
      part: "notes",
      page: "9",
      kind: "footnote",
      parent: "progression",
      qualifies: "r1c2",
      wording: "* Indoors only.",
    },
  ],
};
function captured(r = report()) {
  return original.examined.map(({ part, wording }) => {
    const result = capture(
      r,
      "ward",
      part,
      {
        wording,
        changes: part === "scaling" ? "Joined at page break 8–9" : "No changes",
      },
      part !== "opening",
    );
    assert.deepEqual(result.findings, []);
    return { scope, part, value: result.draft! };
  });
}

test("requires a comparison with the original even after every draft passes", () => {
  const r = report();
  const files = captured(r);
  const open = draftRange(r, "ward", files);
  assert.ok(open && typeof open !== "string");
  assert.equal(open.completeness, "open");
  assert.equal(open.entries.length, 10);
  assert.equal(open.entries[9].status, "draft");
  const result = compareWording(r, "ward", files, original);
  assert.ok(typeof result !== "string", String(result));
  const verified = wordingRange(r, "ward", files, result);
  assert.ok(verified && typeof verified !== "string");
  assert.equal(verified.completeness, "verified");
  assert.equal(verified.entries[9].status, "verified");
});

function workspace(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-wording-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const directory = join(cwd, "editorial");
  mkdirSync(directory);
  const source = permittedSpell();
  const save = () =>
    writeFileSync(join(directory, "sources.yaml"), stringify([source]));
  save();
  const run = (script: string, args: string[], value?: unknown) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(import.meta.dirname, script + ".ts"), ...args],
      { cwd, encoding: "utf8", input: JSON.stringify(value) },
    );
    return { status, stdout, stderr };
  };
  const take = (part: string, wording: string, item = "ward", id = scope) =>
    run("capture", [id, item, part, "--in-range"], {
      wording,
      changes: part === "scaling" ? "Joined at page break 8–9" : "No changes",
    });
  return {
    cwd,
    directory,
    source,
    save,
    take,
    compare: () => run("compare", [scope, "ward"], original),
    read: () => run("check", ["draft", scope, "ward"]),
    check: () => run("check", []),
  };
}

test("supplies the missing note under extended approval before comparison in a fresh process", (t) => {
  const w = workspace(t);
  const approvals = w.source.excerptApproval.parts;
  const note = approvals.splice(3, 1)[0];
  w.save();
  for (const { part, wording } of original.examined.slice(0, -1)) {
    const result = w.take(part, wording);
    assert.equal(result.status, 0, result.stderr);
  }
  const rejected = w.take("notes", "PRIVATE SENTINEL");
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /notes.*outside approval/);
  assert.doesNotMatch(rejected.stderr, /PRIVATE SENTINEL/);
  assert.ok(
    !readdirSync(join(w.directory, "drafts")).includes(scope + ".notes.json"),
  );
  assert.equal(w.check().status, 0);
  const open = w.read();
  assert.match(open.stdout, /outside approval/);
  assert.doesNotMatch(open.stdout, /3\*/);
  assert.match(w.compare().stderr, /notes.*missing draft/);
  approvals.push(note);
  w.save();
  assert.equal(w.take("notes", "* Indoors only.").status, 0);
  assert.equal(JSON.parse(w.read().stdout).completeness, "open");
  const compared = w.compare();
  assert.equal(compared.status, 0, compared.stderr);
  assert.equal(JSON.parse(w.read().stdout).completeness, "verified");
});

for (const [label, change, reason] of [
  ["missing scaling", (files) => files.splice(2, 1), /scaling.*missing draft/],
  [
    "detached note",
    (files) => (files[8].value.entry.qualifies = "all"),
    /notes.*entry/,
  ],
  [
    "missing credit",
    (files) => (files[7].value.credit = ""),
    /duration.*credit/,
  ],
  [
    "German citation",
    (files) => (files[7].value.copy.language = "de"),
    /duration.*copy/,
  ],
  ["duplicate note", (files) => files.push(files[8]), /notes.*duplicate/],
  [
    "changed value",
    (files) => (files[7].value.wording = "8*"),
    /duration.*differs/,
  ],
  [
    "missing emphasis",
    (files) => (files[1].value.wording = "Light a single lantern."),
    /opening.*differs/,
  ],
] as const satisfies readonly [
  string,
  (files: ReturnType<typeof captured>) => unknown,
  RegExp,
][]) {
  test(
    "blocks comparison for " + label + " and accepts the repaired record",
    () => {
      const r = report();
      const files = captured(r);
      const broken = structuredClone(files);
      change(broken);
      assert.match(String(compareWording(r, "ward", broken, original)), reason);
      assert.equal(typeof compareWording(r, "ward", files, original), "object");
    },
  );
}

test("compares the reading order, original and cell association independently", () => {
  const r = report();
  const files = captured(r);
  const reordered = structuredClone(original);
  const parts = reordered.examined;
  [parts[1], parts[2]] = [parts[2], parts[1]];
  assert.match(
    String(compareWording(r, "ward", files, reordered)),
    /opening.*order/,
  );
  const detached = structuredClone(original);
  assert.ok(detached.examined[8].qualifies);
  detached.examined[8].qualifies = "all";
  assert.match(
    String(compareWording(r, "ward", files, detached)),
    /notes.*association/,
  );
  assert.match(
    String(compareWording(r, "ward", files, { ...original, copyRef: "Other" })),
    /different original/,
  );
  assert.match(
    String(
      compareWording(r, "ward", files, {
        ...original,
        scope: "guide-v2-en-lantern",
      }),
    ),
    /different original/,
  );
  assert.match(
    String(compareWording(r, "ward", files, { ...original, ref: "" })),
    /ref/,
  );
});

test("refuses a completion claim when an assessed note lacks an inventory position", () => {
  const source = permittedSpell();
  source.inventory.entries.pop();
  source.inventory.comparison.examined.pop();
  const r = report(source);
  const files = captured().slice(0, -1);
  const missing = { ...original, examined: original.examined.slice(0, -1) };
  assert.match(
    String(compareWording(r, "ward", files, missing)),
    /notes.*inventory/,
  );
  assert.doesNotMatch(JSON.stringify(draftRange(r, "ward", files)), /3\*/);
});

test("keeps a note attached to the preceding page's value", () => {
  const source = permittedSpell();
  for (const entries of [
    source.inventory.entries,
    source.inventory.comparison.examined,
  ]) {
    for (const entry of entries.slice(3, 9)) entry.page = "8";
    entries[4].pageTo = "9";
  }
  for (const part of source.excerptParts)
    if (part.id !== "notes") part.page = "8";
  for (const part of source.excerptApproval.parts)
    if (part.part !== "notes") part.page = "8";
  const observed = structuredClone(original);
  for (const part of observed.examined.slice(0, -1)) part.page = "8";
  const r = report(source);
  const files = captured(r);
  const review = compareWording(r, "ward", files, observed);
  assert.ok(typeof review !== "string", String(review));
  const range = wordingRange(r, "ward", files, review);
  assert.ok(range && typeof range !== "string");
  assert.equal(range.entries[8].page, "8");
  assert.equal(range.entries[9].page, "9");
  assert.equal(range.entries[9].qualifies, range.entries[8].cell);
});

test("invalidates the saved comparison after edits to the wording or evidence", () => {
  const source = permittedSpell();
  const r = report(source);
  const files = captured(r);
  const review = compareWording(r, "ward", files, original);
  assert.ok(typeof review !== "string");
  const changed = structuredClone(files);
  changed[7].value.wording = "PRIVATE SENTINEL";
  const failure = String(wordingRange(r, "ward", changed, review));
  assert.match(failure, /duration.*changed/);
  assert.doesNotMatch(failure, /PRIVATE SENTINEL/);
  source.evidence[0].ref = "Revised correction";
  assert.match(
    String(wordingRange(report(source), "ward", files, review)),
    /basis/,
  );
});

for (const [field, replacement] of [
  ["location", "Beacon, page 9 only"],
  ["rulesEdition", "2014"],
  ["published", "2025-03-15"],
  ["termsRef", "Different notice"],
]) {
  test(
    "invalidates the comparison after changing the original's " + field,
    () => {
      const source = permittedSpell();
      const r = report(source);
      const files = captured(r);
      const review = compareWording(r, "ward", files, original);
      assert.ok(typeof review !== "string");
      source[field] = replacement;
      const result = wordingRange(report(source), "ward", files, review);
      assert.match(String(result), /mismatched comparison basis/);
    },
  );
}

function isolatedBuilder(cwd: string) {
  const source = join(import.meta.dirname, "../../compendium");
  const builder = join(cwd, "compendium/builder");
  mkdirSync(builder, { recursive: true });
  // Keep the command's relative inputs and outputs isolated. Resolve the real
  // directory builder in its workspace so it uses the installed schema.
  cpSync(join(source, "builder/build.ts"), join(builder, "build.ts"));
  const moduleUrl = new URL(
    "../../compendium/builder/directory.ts",
    import.meta.url,
  );
  writeFileSync(
    join(builder, "directory.ts"),
    "export { buildDirectory } from " + JSON.stringify(moduleUrl.href) + ";",
  );
  cpSync(join(source, "sources/core"), join(cwd, "compendium/sources/core"), {
    recursive: true,
  });
  return () => {
    const result = spawnSync(
      process.execPath,
      [join(builder, "build.ts"), "A"],
      { cwd, encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
    return readFileSync(join(cwd, "compendium/dist/core-A.json"));
  };
}

test("reopens the credited English spell after one approval and leaves package A byte-identical", (t) => {
  const w = workspace(t);
  const build = isolatedBuilder(w.cwd);
  const before = build();
  for (const { part, wording } of original.examined) {
    const result = w.take(part, wording);
    assert.equal(result.status, 0, result.stderr);
  }
  const comparison = w.compare();
  assert.equal(comparison.status, 0, comparison.stderr);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  const range = JSON.parse(first.stdout);
  assert.equal(range.completeness, "verified");
  assert.equal(range.review.ref, original.ref);
  const drafts = range.entries
    .slice(1)
    .map((entry: { draft: Record<string, any> }) => entry.draft);
  assert.deepEqual(
    drafts.map((d: { wording: string }) => d.wording),
    original.examined.map((e) => e.wording),
  );
  for (const [index, draft] of drafts.entries()) {
    assert.equal(draft.approval.id, "lantern-approval");
    assert.equal(
      draft.credit,
      "Lantern Press, Field Guide (1, en, First printing), p. " +
        original.examined[index].page,
    );
  }
  assert.equal(drafts[2].changes, "Joined at page break 8–9");
  assert.equal(drafts[3].correction, "e1");
  assert.equal(drafts[7].entry.cell, "r1c2");
  assert.equal(drafts[7].wording, "3*");
  assert.equal(drafts[8].entry.qualifies, "r1c2");
  assert.equal(drafts[8].wording, "* Indoors only.");
  const general = w.check();
  assert.equal(general.status, 0, general.stderr);
  assert.doesNotMatch(general.stdout, /Indoors only/);
  assert.equal(w.compare().status, 1);
  for (const [item, id] of [
    ["beacon", scope],
    ["ward", "guide-v2-en-lantern"],
    ["ward", "guide-v1-de-lantern"],
  ]) {
    const failure = w.take("heading", "PRIVATE SENTINEL", item, id);
    assert.equal(failure.status, 1);
    assert.match(failure.stderr, /outside assessed item|unknown scope/);
    assert.doesNotMatch(failure.stderr, /PRIVATE SENTINEL/);
  }
  assert.deepEqual(w.read(), first);
  const after = build();
  assert.deepEqual(after, before);
  assert.doesNotMatch(after.toString(), /Lantern Ward|guide-v1|Indoors only/);
  const path = join(w.directory, "drafts", scope + ".duration.json");
  const draft = JSON.parse(readFileSync(path, "utf8"));
  writeFileSync(path, JSON.stringify({ ...draft, wording: "8*" }));
  for (const failed of [w.read(), w.check()]) {
    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /duration.*changed/);
    assert.equal(failed.stdout, "");
  }
});
