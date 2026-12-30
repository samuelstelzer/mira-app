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
import { checkCoverage, checkSelections } from "./coverage.ts";
import { coverageFile, readEditorialFile } from "./source-file.ts";
import { originalCatalogue } from "./original-catalogue.fixture.ts";
import { capture, draftRange, revise, type DraftFile } from "./drafts.ts";
import { compareWording, resumeWording, wordingRange } from "./wording.ts";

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
    const { parent, order, kind, locator, page } =
      source.inventory.entries[index];
    const entry = { parent, order, kind, locator };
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

const unreadable = {
  part: "duration",
  reason: "Blurred digit in the scan",
  needed: "Clear image of the same printing, page 9",
};
const partial = {
  ...original,
  examined: original.examined.filter((entry) => entry.part !== "duration"),
  gaps: [unreadable],
  workPackage: "closed",
};

test("closes work with a located gap and retains the checked paragraphs on resumption", () => {
  const r = report();
  const files = captured(r);
  const readable = files.filter((f) => f.part !== "duration");
  const first = compareWording(r, "ward", readable, partial);
  assert.ok(typeof first !== "string", String(first));
  const open = wordingRange(r, "ward", readable, first);
  assert.ok(typeof open !== "string", String(open));
  assert.equal(open.completeness, "open");
  assert.equal(open.workPackage, "closed");
  assert.equal(open.entries[2].status, "verified");
  const gap = open.entries[8];
  assert.equal(gap.status, "gap");
  assert.equal(gap.page, "9");
  assert.equal(gap.cell, "r1c2");
  assert.equal(gap.draft, undefined);
  assert.deepEqual(gap.gap, unreadable);
  const retry = {
    ...original,
    ref: "Clear scan of copy 17",
    examined: [original.examined[7]],
  };
  const next = compareWording(r, "ward", files, retry, first);
  assert.ok(typeof next !== "string", String(next));
  const final = wordingRange(r, "ward", files, next);
  assert.ok(typeof final !== "string", String(final));
  assert.equal(final.completeness, "verified");
  assert.equal(final.entries[2].reviewRef, original.ref);
  assert.equal(final.entries[8].reviewRef, retry.ref);
  assert.equal(final.entries[8].draft?.wording, "3*");
  assert.equal(final.entries[9].draft?.wording, "* Indoors only.");
  assert.equal(final.entries[9].qualifies, final.entries[8].cell);
});

for (const [label, gaps, error] of [
  ["missing evidence", [{ ...unreadable, needed: " " }], /needed/],
  ["missing reason", [{ ...unreadable, reason: "" }], /reason/],
  ["guessed value", [{ ...unreadable, wording: "8*" }], /unexpected/],
  ["claimed absence", [{ ...unreadable, absent: true }], /unexpected/],
  ["duplicate cell", [unreadable, unreadable], /duplicate/],
  ["another spell", [unreadable, { ...unreadable, part: "beacon" }], /extra/],
  ["undocumented gap", [], /duration.*missing/],
] as const) {
  test("rejects a partial review with " + label, () => {
    const r = report();
    const files = captured(r).filter((f) => f.part !== "duration");
    const failed = compareWording(r, "ward", files, { ...partial, gaps });
    assert.match(String(failed), error);
    assert.doesNotMatch(String(failed), /8\*/);
  });
}

test("rechecks the table and its qualifications when the linked erratum changes", () => {
  const source = permittedSpell();
  const r = report(source);
  const files = captured(r);
  const first = compareWording(r, "ward", files, original);
  source.evidence[0].ref = "Amended table erratum";
  const revised = report(source);
  const pending = resumeWording(revised, "ward", files, first);
  assert.ok(typeof pending !== "string", String(pending));
  assert.deepEqual(
    pending.entries.slice(1).map((e) => e.status),
    [
      "verified",
      "verified",
      "verified",
      "stale",
      "stale",
      "stale",
      "stale",
      "stale",
      "stale",
    ],
  );
  const retry = {
    ...original,
    ref: "Updated correction",
    examined: original.examined.slice(3),
  };
  const updated = compareWording(revised, "ward", files, retry, first);
  assert.ok(typeof updated !== "string", String(updated));
  const verified = wordingRange(revised, "ward", files, updated);
  assert.ok(typeof verified !== "string");
  assert.equal(verified.completeness, "verified");
  assert.equal(verified.entries[3].reviewRef, original.ref);
  assert.equal(verified.entries[4].reviewRef, retry.ref);
});

test("retains checked paragraphs across chapter and paragraph label edits while filling a gap", () => {
  const source = permittedSpell();
  const r = report(source);
  const files = captured(r);
  const readable = files.filter((f) => f.part !== "duration");
  const first = compareWording(r, "ward", readable, partial);
  assert.ok(typeof first !== "string", String(first));
  source.inventory.entries[0].label = "Updated navigation label";
  source.inventory.entries[2].label = "Updated paragraph label";
  const renamed = report(source);
  const pending = resumeWording(renamed, "ward", readable, first);
  assert.ok(typeof pending !== "string", String(pending));
  assert.equal(pending.entries[2].status, "verified");
  assert.equal(pending.entries[8].status, "gap");
  const retry = {
    ...original,
    ref: "Clear copy",
    examined: [original.examined[7]],
  };
  const updated = compareWording(renamed, "ward", files, retry, first);
  assert.ok(typeof updated !== "string", String(updated));
  const final = wordingRange(renamed, "ward", files, updated);
  assert.ok(typeof final !== "string");
  assert.equal(final.completeness, "verified");
  assert.equal(final.entries[2].reviewRef, original.ref);
});

for (const status of ["stale", "blocked"]) {
  test("retains the unresolved gap when the position becomes " + status, () => {
    const source = permittedSpell();
    const r = report(source);
    const readable = captured(r).filter((f) => f.part !== "duration");
    const first = compareWording(r, "ward", readable, partial);
    if (status === "stale") source.evidence[0].ref = "Revised table correction";
    else
      source.excerptApproval.parts = source.excerptApproval.parts.filter(
        (p: { part: string }) => p.part !== "duration",
      );
    const pending = resumeWording(report(source), "ward", readable, first);
    assert.ok(typeof pending !== "string", String(pending));
    const cell = pending.entries[8];
    assert.equal(cell.status, status);
    assert.match(
      String(cell.reason),
      status === "stale" ? /basis/ : /outside approval/,
    );
    assert.deepEqual(cell.gap, unreadable);
    assert.equal(cell.draft, undefined);
    assert.equal(pending.completeness, "open");
  });
}

test("can replace an outdated whole-spell comparison only after rechecking the entire original", () => {
  const r = report();
  const files = captured(r);
  const legacy = {
    ref: "Earlier comparison",
    scope,
    item: "ward",
    basis: "0".repeat(64),
    examined: files.map(({ part }) => ({ part, digest: "0".repeat(64) })),
  };
  const pending = resumeWording(r, "ward", files, legacy);
  assert.ok(typeof pending !== "string", String(pending));
  assert.ok(pending.entries.slice(1).every((e) => e.status === "stale"));
  assert.match(
    String(
      compareWording(
        r,
        "ward",
        files,
        { ...original, examined: original.examined.slice(1) },
        legacy,
      ),
    ),
    /heading.*differs/,
  );
  const renewed = compareWording(r, "ward", files, original, legacy);
  assert.ok(typeof renewed !== "string", String(renewed));
});

test("requires renewed evidence after the editor replaces the approval", () => {
  const source = permittedSpell();
  const r = report(source);
  const files = captured(r);
  const first = compareWording(r, "ward", files, original);
  source.excerptApproval.ref = "Fresh decision";
  const renewed = report(source);
  const pending = resumeWording(renewed, "ward", files, first);
  assert.ok(typeof pending !== "string");
  assert.equal(pending.entries[2].status, "blocked");
  assert.match(String(pending.entries[2].reason), /approval/);
  const revised = files.map(({ part, value }) => {
    const result = revise(renewed, "ward", part, value, {
      wording: value.wording,
      changes: value.changes,
    });
    assert.deepEqual(result.findings, []);
    return { scope, part, value: result.draft };
  });
  assert.match(
    String(wordingRange(renewed, "ward", revised, first)),
    /changed|basis/,
  );
  const next = compareWording(
    renewed,
    "ward",
    revised,
    { ...original, ref: "Recheck" },
    first,
  );
  assert.ok(typeof next !== "string", String(next));
  assert.equal(
    revise(renewed, "ward", "notes", files[7].value, duration).draft,
    undefined,
  );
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
    revise: (part: string, wording: string) =>
      run("capture", [scope, "ward", part, "--revise"], {
        wording,
        changes: "No changes",
      }),
    compare: (input: unknown = original) =>
      run("compare", [scope, "ward"], input),
    reviewDuration: (input: unknown) =>
      run("review-duration", ["v-lantern-ward"], input),
    resume: () => run("check", ["resume", scope, "ward"]),
    read: () => run("check", ["draft", scope, "ward"]),
    check: (...args: string[]) => run("check", args),
  };
}

test("resumes only the unreadable value across sessions and checks corrections even after restoring the original text", (t) => {
  const w = workspace(t);
  for (const { part, wording } of partial.examined)
    assert.equal(w.take(part, wording).status, 0);
  const first = w.compare(partial);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(w.check().status, 0);
  const open = w.resume();
  assert.equal(open.status, 0, open.stderr);
  assert.deepEqual(w.resume(), open);
  assert.deepEqual(JSON.parse(open.stdout).entries[8].gap, unreadable);
  assert.equal(w.take("duration", "3*").status, 0);
  assert.equal(w.take("duration", "3*").status, 1);
  assert.equal(JSON.parse(w.read().stdout).completeness, "open");
  const clear = {
    ...original,
    ref: "Clear copy",
    examined: [original.examined[7]],
  };
  assert.equal(w.compare({ ...clear, copyRef: "Other version" }).status, 1);
  const filled = w.compare(clear);
  assert.equal(filled.status, 0, filled.stderr);
  assert.equal(w.compare(clear).status, 1);
  assert.equal(JSON.parse(w.read().stdout).completeness, "verified");
  for (const [index, error] of [
    [7, "8*"],
    [8, "* Not indoors."],
  ] as const) {
    const observation = original.examined[index];
    const retry = {
      ...original,
      ref: "Rechecked " + observation.part,
      examined: [observation],
    };
    const edit = w.revise(observation.part, error);
    assert.equal(edit.status, 0, edit.stderr);
    const changed = w.resume();
    assert.equal(changed.status, 0, changed.stderr);
    assert.doesNotMatch(changed.stdout, /8\*|Not indoors/);
    const pending = JSON.parse(changed.stdout);
    assert.equal(pending.entries[index + 1].status, "stale");
    assert.equal(pending.entries[2].status, "verified");
    assert.equal(pending.completeness, "open");
    assert.match(w.compare(retry).stderr, /differs/);
    assert.equal(w.revise(observation.part, observation.wording).status, 0);
    assert.equal(w.read().status, 1);
    assert.equal(
      JSON.parse(w.resume().stdout).entries[index + 1].status,
      "stale",
    );
    const verified = w.compare(retry);
    assert.equal(verified.status, 0, verified.stderr);
  }
  const final = JSON.parse(w.read().stdout);
  assert.equal(final.completeness, "verified");
  assert.equal(final.language, "en");
  assert.equal(final.publicationCompleteness, "open");
  assert.equal(final.entries[2].reviewRef, original.ref);
  assert.deepEqual(
    final.review.examined.map((e: { part: string }) => e.part),
    original.examined.map((e) => e.part),
  );
  assert.equal(readdirSync(join(w.directory, "drafts")).length, 10);
  assert.equal(w.check().status, 0);
});

test("reopens a restricted position and disputed storage without exposing or replacing the saved text", (t) => {
  const w = workspace(t);
  for (const { part, wording } of original.examined)
    assert.equal(w.take(part, wording).status, 0);
  assert.equal(w.compare().status, 0);
  const before = w.read();
  const approvals = w.source.excerptApproval.parts;
  const note = approvals.splice(3, 1)[0];
  w.save();
  const restricted = w.resume();
  const range = JSON.parse(restricted.stdout);
  assert.equal(range.completeness, "open");
  assert.equal(range.entries[2].status, "verified");
  assert.equal(range.entries[9].status, "blocked");
  assert.match(range.entries[9].reason, /notes.*p. 9.*outside approval/);
  assert.doesNotMatch(restricted.stdout, /3\*|Indoors only/);
  assert.equal(w.read().stdout, "");
  assert.match(
    w.revise("notes", "PRIVATE SENTINEL").stderr,
    /outside approval/,
  );
  approvals.splice(3, 0, note);
  const decision = w.source.decisions.pop();
  w.save();
  const disputed = w.resume();
  assert.doesNotMatch(disputed.stdout, /Light a|3\*|Indoors only/);
  const opening = JSON.parse(disputed.stdout).entries[2];
  assert.equal(opening.status, "blocked");
  assert.match(opening.reason, /storage open.*disputed/);
  assert.match(w.compare({ ...original, ref: "Retry" }).stderr, /storage open/);
  assert.equal(w.check().status, 1);
  w.source.decisions.push(decision);
  w.save();
  assert.deepEqual(w.read(), before);
});

test("rejects edited proof, a gap with a draft and unsupported completion", () => {
  const r = report();
  const files = captured(r);
  assert.match(
    String(compareWording(r, "ward", files, partial)),
    /duration.*conflicts/,
  );
  const readable = files.filter((f) => f.part !== "duration");
  assert.match(
    String(
      compareWording(r, "ward", readable, {
        ...partial,
        completeness: "verified",
      }),
    ),
    /unexpected/,
  );
  const first = compareWording(r, "ward", readable, partial);
  assert.ok(typeof first !== "string");
  first.examined[1].ref = "Other version";
  assert.match(String(wordingRange(r, "ward", readable, first)), /basis/);
});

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

test("counts only a current wording comparison without disclosing the transcription", () => {
  const { reports, findings } = assess([permittedSpell(), parse(fixture)[1]]);
  assert.deepEqual(findings, []);
  const drafts = captured(reports[0]);
  const review = compareWording(reports[0], "ward", drafts, original);
  assert.ok(typeof review !== "string");
  const [selection] = readEditorialFile(coverageFile).value as unknown[];
  const read = () =>
    checkCoverage(selection, reports, {
      drafts,
      reviews: new Map([[scope, review]]),
      findings: [],
    });
  const verified = read();
  assert.deepEqual(verified.issues, []);
  assert.deepEqual(verified.result?.combined.officialWording.met, ["ward"]);
  assert.doesNotMatch(JSON.stringify(verified), /Indoors only/);
  drafts[7].value.wording = "PRIVATE SENTINEL";
  const changed = read();
  assert.deepEqual(changed.result?.combined.officialWording.met, []);
  assert.deepEqual(
    changed.result?.combined.inventory,
    verified.result?.combined.inventory,
  );
  assert.doesNotMatch(JSON.stringify(changed), /PRIVATE SENTINEL|Indoors only/);
});

function permitSharing(source: ReturnType<typeof permittedSpell>) {
  const terms = {
    ...source.terms[1],
    id: "share",
    use: "redistribution",
    material: "Full spell",
    restrictions: "Only this printing",
    credit: "Name the issuer",
    changes: "Mark changes",
  };
  source.terms.push(terms);
  source.decisions.push({
    id: "share-test",
    use: "redistribution",
    result: "usable",
    supersedes: "no-distribution",
    termsRef: "share",
    reason: "Simulation only",
  });
  return {
    scope,
    language: "en",
    use: "redistribution",
    decision: "share-test",
    ref: "wording-test",
    support: "supported",
    changes: terms.changes,
    restrictions: terms.restrictions,
    credit: terms.credit,
  };
}

test("requires a credited presentation even after full wording verification", () => {
  const source = permittedSpell();
  const selections = parse(readFileSync(coverageFile, "utf8"));
  const selected = selections.find(
    (s: { id: string }) => s.id === "use-limits",
  );
  const [range] = selected.ranges;
  selected.ranges = [range];
  const { credit, ...presentation } = permitSharing(source);
  range.wording = presentation;
  const r = report(source);
  const drafts = captured(r);
  const review = compareWording(r, "ward", drafts, original);
  assert.ok(typeof review !== "string");
  function read() {
    const checked = checkSelections(
      [selected],
      [r],
      { drafts, reviews: new Map([[scope, review]]), findings: [] },
      "use-limits",
    );
    assert.deepEqual(checked.issues, []);
    const result = JSON.stringify(checked.result);
    assert.doesNotMatch(result, /Indoors only|Lantern Ward|SENTINEL/);
    return JSON.parse(result).ranges[0].wording;
  }
  assert.deepEqual(read().gaps, ["check credit"]);
  range.wording.credit = credit;
  assert.deepEqual(read().met, ["ward"]);
  drafts[7].value.wording = "SENTINEL";
  assert.deepEqual(read().open, ["ward"]);
});

function saveWording(directory: string, drafts: DraftFile[], review: unknown) {
  const dir = join(directory, "drafts");
  mkdirSync(dir);
  for (const draft of drafts)
    writeFileSync(
      join(dir, scope + "." + draft.part + ".json"),
      JSON.stringify(draft.value),
    );
  writeFileSync(join(dir, scope + ".json"), JSON.stringify(review));
}

test("withholds gap notes and free decisions on both channels after storage withdrawal", (t) => {
  const w = workspace(t);
  const r = report(w.source);
  const drafts = captured(r).filter((d) => d.part !== "duration");
  const review = compareWording(r, "ward", drafts, {
    ...partial,
    ref: "REF-SENTINEL",
    gaps: [
      { part: "duration", reason: "WHY-SENTINEL", needed: "NEXT-SENTINEL" },
    ],
  });
  assert.ok(typeof review !== "string");
  saveWording(w.directory, drafts, review);
  cpSync(coverageFile, join(w.directory, "coverage.yaml"));
  const chapter = parse(fixture)[1];
  function read() {
    writeFileSync(
      join(w.directory, "sources.yaml"),
      stringify([w.source, chapter]),
    );
    const result = w.check("coverage", "open-chapter");
    assert.equal(result.status, 0, result.stderr);
    return result;
  }
  assert.match(read().stdout, /WHY-SENTINEL/);
  w.source.decisions.push({
    id: "withdrawn",
    use: "storage",
    supersedes: "resolved",
    result: "excluded",
    reason: "DECISION-SENTINEL",
  });
  const result = read();
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /SENTINEL|Indoors only|Lantern Ward/,
  );
  const { members, combined } = JSON.parse(result.stdout);
  assert.deepEqual(combined.inventory.met, ["ward"]);
  const text = members[0].wording;
  assert.equal(text.storage.result, "excluded");
  assert.equal(
    text.parts.find((p: { part: string }) => p.part === "duration").status,
    "blocked",
  );
  assert.equal(text.verified, false);
});

function readingWorkspace(t: TestContext, selectionId = "ward-reading") {
  const w = workspace(t);
  const selection = parse(readFileSync(coverageFile, "utf8")).find(
    (s: { id: string }) => s.id === selectionId,
  );
  assert.ok(selection, "expected the saved reading selection");
  selection.presentation = permitSharing(w.source);
  w.save();
  writeFileSync(
    join(w.directory, "variants.yaml"),
    stringify(originalCatalogue()),
  );
  const r = report(w.source);
  const drafts = captured(r);
  const review = compareWording(r, "ward", drafts, original);
  assert.ok(typeof review !== "string");
  saveWording(w.directory, drafts, review);
  function run() {
    w.save();
    writeFileSync(
      join(w.directory, "coverage.yaml"),
      stringify([selection], { aliasDuplicateObjects: false }),
    );
    return w.check("coverage", selectionId);
  }
  function read() {
    const checked = run();
    assert.equal(checked.status, 0, checked.stderr);
    assert.equal(checked.stderr, "");
    assert.doesNotMatch(checked.stdout, /Indoors only|Lantern Ward|SENTINEL/);
    return JSON.parse(checked.stdout);
  }
  return { ...w, selection, run, read };
}

test("counts supported effects independently of a readable spell and its example", (t) => {
  const w = readingWorkspace(t, "ward-effects");
  const first = w.read();
  assert.equal(first.reading.complete, true);
  assert.equal(first.inventory.complete, true);
  const { application } = first;
  assert.equal(application.unit, "effect");
  assert.equal(application.expected, 2);
  assert.deepEqual(application.met, ["ward-door"]);
  assert.deepEqual(application.open, ["extra-door"]);
  assert.deepEqual(application.inapplicable, ["illustration"]);
  assert.equal(application.examples[0].reason, "explanation-only");
  assert.equal(application.examples[0].position, 2);
  assert.equal(application.examples[0].page, "8");
  const manual = application.effects[1];
  assert.equal(manual.status, "manual");
  assert.deepEqual(manual.gaps, ["support extend-protection"]);
  assert.equal(manual.page, "9");
  assert.equal(application.complete, false);
  assert.deepEqual(w.read(), first);
  w.selection.application.checks[1].capability = {
    id: "extend-protection",
    support: "supported",
    ref: "simulation-three",
  };
  const second = w.read();
  assert.deepEqual(second.application.met, ["ward-door", "extra-door"]);
  assert.equal(second.application.complete, true);
  assert.deepEqual(second.application.counts, {
    met: 2,
    open: 0,
    inapplicable: 1,
  });
  assert.deepEqual(second.application.effects[0], application.effects[0]);
  assert.deepEqual(second.reading, first.reading);
  assert.deepEqual(second.original, first.original);
  assert.deepEqual(second.inventory, first.inventory);
  w.selection.readingLanguage = "de";
  const german = w.read();
  assert.equal(german.offered.kind, "fallback");
  assert.deepEqual(german.application, second.application);
  assert.deepEqual(german.governing, first.governing);
});

function closedPass(t: TestContext) {
  const w = readingWorkspace(t);
  const selection = parse(readFileSync(coverageFile, "utf8")).find(
    (s: { id: string }) => s.id === "ward-reassessment",
  );
  assert.ok(selection, "expected the saved closed review");
  const [passage] = selection.passages;
  passage.wording = w.selection.presentation;
  const sources = parse(fixture);
  sources[0] = w.source;
  for (const name of ["variants", "weight"])
    cpSync(
      new URL("../../editorial/" + name + ".yaml", import.meta.url),
      join(w.directory, name + ".yaml"),
    );
  function run() {
    writeFileSync(join(w.directory, "sources.yaml"), stringify(sources));
    writeFileSync(
      join(w.directory, "coverage.yaml"),
      stringify([selection], { aliasDuplicateObjects: false }),
    );
    return w.check("coverage", selection.id);
  }
  function read() {
    const checked = run();
    assert.equal(checked.status, 0, checked.stderr);
    assert.equal(checked.stderr, "");
    assert.doesNotMatch(checked.stdout, /SENTINEL|Indoors only|Lantern Ward/);
    return JSON.parse(checked.stdout);
  }
  return { ...w, selection, passage, run, read };
}

test("reopens a closed pass and counts a restored display only after a fresh check", (t) => {
  const w = closedPass(t);
  const pending = w.read();
  assert.ok(pending.passages[0].basis);
  w.passage.basis = pending.passages[0].basis;
  const first = w.read();
  assert.deepEqual(w.read(), first);
  assert.equal(first.status, "closed");
  assert.deepEqual(first.passages[0].wording.met, ["ward"]);
  assert.deepEqual(first.passages[0].inventory.met, ["ward"]);
  assert.deepEqual(first.weight.settled.met, ["v-signal-rods"]);
  assert.equal(first.weight.finding.withCase.amount, 3);
  w.source.decisions.push({
    id: "withdrawn",
    use: "redistribution",
    supersedes: "share-test",
    result: "excluded",
    reason: "SENTINEL",
  });
  const revoked = w.read();
  assert.deepEqual(revoked.passages[0].wording.open, ["ward"]);
  assert.ok(
    revoked.passages[0].wording.gaps.includes("redistribution excluded"),
  );
  assert.equal(revoked.passages[0].basis, undefined);
  assert.deepEqual(revoked.weight, first.weight);
  assert.deepEqual(revoked.passages[0].inventory, first.passages[0].inventory);
  w.source.decisions.push({
    id: "restored",
    use: "redistribution",
    supersedes: "withdrawn",
    result: "usable",
    termsRef: "share",
    reason: "Simulated renewal",
  });
  const stale = w.read();
  assert.deepEqual(stale.passages[0].wording.met, []);
  assert.ok(
    stale.passages[0].wording.gaps.includes("recheck current decision"),
  );
  w.passage.wording.decision = "restored";
  w.passage.wording.ref = "fresh-check";
  const renewed = w.read();
  assert.deepEqual(renewed.passages[0].wording.met, []);
  assert.ok(renewed.passages[0].wording.gaps.includes("renew display review"));
  w.passage.basis = renewed.passages[0].basis;
  const final = w.read();
  assert.deepEqual(final.passages[0].wording.met, ["ward"]);
  assert.deepEqual(final.weight, first.weight);
  assert.deepEqual(final.passages[0].inventory, first.passages[0].inventory);
});

test("locates a changed note in a closed pass and requires a display reassessment after comparison", (t) => {
  const w = closedPass(t);
  w.passage.basis = w.read().passages[0].basis;
  const first = w.read();
  const changedNote = { ...original.examined[8], wording: "* SENTINEL." };
  assert.equal(w.revise("notes", changedNote.wording).status, 0);
  const stale = w.read();
  assert.deepEqual(stale.passages[0].wording.open, ["ward"]);
  assert.deepEqual(stale.passages[0].wording.pendingVerificationPositions, [9]);
  assert.deepEqual(stale.weight, first.weight);
  assert.deepEqual(stale.passages[0].inventory, first.passages[0].inventory);
  assert.equal(
    w.compare({ ...original, ref: "W2", examined: [changedNote] }).status,
    0,
  );
  const fresh = w.read();
  assert.deepEqual(fresh.passages[0].wording.gaps, ["renew display review"]);
  assert.deepEqual(fresh.weight, first.weight);
  w.passage.basis = fresh.passages[0].basis;
  assert.deepEqual(w.read().passages[0].wording.met, ["ward"]);
});

test("rejects each defective closed selection at its own record without disclosing wording or totals", (t) => {
  const w = closedPass(t);
  w.source.decisions.push({
    id: "withdrawn",
    use: "redistribution",
    supersedes: "share-test",
    result: "excluded",
    reason: "SENTINEL",
  });
  const { passage, selection } = w;
  const originalPassage = structuredClone(passage);
  for (const [edit, expected] of [
    [() => selection.passages.push(passage), /passages\[1\]\.scope: duplicate/],
    [
      () => (passage.wording.scope = "beacon-v1-en-guard"),
      /passages\[0\]\.wording: expected a presentation review/,
    ],
    [
      () => (passage.scope = "broken-link"),
      /passages\[0\]\.scope: unknown source/,
    ],
    [() => (passage.complete = true), /passages\[0\]\.complete:.*claim/],
    [() => (selection.counts = { met: 42 }), /coverage\.counts:.*totals/],
    [
      () => (passage.wording.SENTINEL = true),
      /passages\[0\]\.wording: unexpected field/,
    ],
    [
      () => (selection.weight = "v-lantern-ward"),
      /coverage\.weight: expected a confirmed equipment/,
    ],
  ] as const) {
    selection.passages = [passage];
    delete selection.counts;
    selection.weight = "v-signal-rods";
    delete passage.complete;
    Object.assign(passage, structuredClone(originalPassage));
    edit();
    const failed = w.run();
    assert.equal(failed.status, 1);
    assert.equal(failed.stdout, "");
    assert.match(failed.stderr, /coverage.yaml:selections\[0\]/);
    assert.match(failed.stderr, expected);
    assert.doesNotMatch(
      failed.stderr,
      /SENTINEL|Indoors only|Lantern Ward|broken-link/,
    );
  }
});

test("a closed pass with unavailable inventory keeps only the permitted limit beside independent weight", (t) => {
  const w = closedPass(t);
  const first = w.read();
  w.source.decisions.push({
    id: "restricted",
    use: "inventory",
    supersedes: "record-structure",
    result: "excluded",
    reason: "SENTINEL",
  });
  const hidden = w.read();
  assert.deepEqual(hidden.passages, [
    { expected: null, reason: "inventory excluded" },
  ]);
  assert.deepEqual(hidden.weight, first.weight);
  for (const claim of ["complete", "counts", "expected", "total"]) {
    w.passage[claim] = claim === "complete" ? true : 42;
    const invalid = w.run();
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, "");
    assert.ok(invalid.stderr.includes("passages[0]." + claim));
    assert.doesNotMatch(
      invalid.stderr,
      /SENTINEL|42|Lantern Ward|guide-v1-en-lantern/,
    );
    delete w.passage[claim];
  }
});

test("offers verified English as fallback without counting either German outcome", (t) => {
  const w = readingWorkspace(t);
  const first = w.read();
  assert.deepEqual(first.offered, { kind: "fallback", language: "en", scope });
  assert.equal(first.expected, 1);
  assert.deepEqual(first.reading.open, ["v-lantern-ward"]);
  assert.deepEqual(first.officialWording.open, ["v-lantern-ward"]);
  assert.equal(first.original.occurrence, "o-ward-first");
  assert.equal(first.original.language, "en");
  assert.deepEqual(w.read(), first);
  w.selection.readingLanguage = "en";
  const english = w.read();
  assert.deepEqual(english.offered, {
    kind: "official",
    language: "en",
    scope,
  });
  assert.deepEqual(english.officialWording.met, ["v-lantern-ward"]);
  assert.deepEqual(english.reading.met, ["v-lantern-ward"]);
  assert.deepEqual(english.governing, first.governing);
});

function translatedReading(t: TestContext) {
  const w = readingWorkspace(t);
  const { source, selection } = w;
  const notices = {
    credit: "Name the original issuer",
    changes: "Mark editorial changes",
    restrictions: "Simulated German reading only",
  };
  source.terms.push({
    ...source.terms[1],
    ...notices,
    id: "translate",
    use: "translation",
    material: "Full spell",
  });
  source.decisions.push({
    id: "translate-test",
    use: "translation",
    result: "usable",
    termsRef: "translate",
    reason: "Simulation only",
  });
  const before = w.read();
  const id = "test-reading";
  selection.translation = {
    id,
    scope,
    variant: "v-lantern-ward",
    language: "de",
    label: "editorial",
    review: {
      ref: "review-test",
      translation: id,
      basis: before.original.basis,
    },
    permission: { decision: "translate-test", ...notices },
    presentation: {
      ...selection.presentation,
      language: "de",
      ref: "display-test",
      translation: id,
    },
  };
  return { ...w, before, translation: selection.translation };
}

test("closes only the German reading after an independent translation review", (t) => {
  const w = translatedReading(t);
  const current = w.read();
  assert.deepEqual(current.offered, {
    kind: "editorial",
    language: "de",
    scope,
    translation: "test-reading",
  });
  assert.deepEqual(current.reading.met, ["v-lantern-ward"]);
  assert.deepEqual(current.reading.gaps, []);
  assert.deepEqual(current.officialWording, w.before.officialWording);
  assert.deepEqual(current.original, w.before.original);
  assert.deepEqual(current.governing, w.before.governing);
  assert.equal(current.governing.effects.occurrence, "o-ward-first");
  assert.equal(current.translation.review, "review-test");
  assert.deepEqual(w.read(), current);
  assert.equal(w.check().status, 0);
  delete w.selection.presentation;
  const germanOnly = w.read();
  assert.deepEqual(germanOnly.offered, current.offered);
  assert.equal(germanOnly.original.wording.complete, false);
});

test("keeps the German reading open for each missing prerequisite", (t) => {
  const w = translatedReading(t);
  const { translation, selection } = w;
  for (const [key, gap] of [
    ["review", "translation review missing"],
    ["label", "editorial label missing"],
    ["permission", "translation obligations unverified"],
    ["presentation", "presentation unverified"],
  ] as const) {
    selection.translation = { ...translation };
    delete selection.translation[key];
    const open = w.read();
    assert.deepEqual(open.reading.open, ["v-lantern-ward"]);
    assert.ok(open.reading.gaps.includes(gap), gap);
    assert.deepEqual(open.offered, w.before.offered);
    assert.deepEqual(open.governing, w.before.governing);
  }
  selection.translation = translation;
  translation.presentation.support = "unsupported";
  assert.ok(w.read().reading.gaps.includes("presentation unsupported"));
  translation.presentation.support = "supported";
  w.source.decisions.push({
    use: "translation",
    id: "withdrawn",
    supersedes: "translate-test",
    result: "excluded",
    reason: "SENTINEL",
  });
  const withheld = w.read();
  assert.deepEqual(withheld.offered, w.before.offered);
  assert.ok(withheld.reading.gaps.includes("translation excluded"));
  assert.deepEqual(withheld.officialWording, w.before.officialWording);
});

test("identifies which German reading permission lacks credit", (t) => {
  const w = translatedReading(t);
  const { permission, presentation } = w.translation;
  const credit = permission.credit;
  delete permission.credit;
  const first = w.read();
  permission.credit = credit;
  delete presentation.credit;
  const second = w.read();
  assert.deepEqual(first.reading.gaps, ["translation: check credit"]);
  assert.deepEqual(second.reading.gaps, ["redistribution: check credit"]);
  assert.deepEqual(first.offered, w.before.offered);
  assert.deepEqual(second.offered, w.before.offered);
});

test("reopens the German reading after changing only a verified English note", (t) => {
  const w = translatedReading(t);
  const current = w.read();
  const note = { ...original.examined[8], wording: "* Only indoors." };
  assert.equal(w.revise("notes", note.wording).status, 0);
  const changed = w.read();
  assert.equal(changed.offered, undefined);
  assert.equal(changed.original.wording.verified, false);
  assert.deepEqual(changed.governing, current.governing);
  assert.deepEqual(changed.officialWording, current.officialWording);
  assert.equal(
    w.compare({ ...original, ref: "W2", examined: [note] }).status,
    0,
  );
  const renewed = w.read();
  assert.deepEqual(renewed.offered, w.before.offered);
  assert.ok(
    renewed.reading.gaps.includes(
      "renew translation review against current wording",
    ),
  );
  w.translation.review = {
    ...w.translation.review,
    ref: "review-two",
    basis: renewed.original.basis,
  };
  assert.deepEqual(w.read().offered, current.offered);
});

test("rejects mismatched reading selection evidence without exposing submitted text", (t) => {
  const w = translatedReading(t);
  for (const [record, key, value] of [
    [w.selection, "variant", "v-harbour-signal"],
    [w.selection, "evidenceLanguage", "de"],
    [w.translation, "scope", "guide-v1-de-wacht"],
    [w.translation, "variant", "v-ward-legacy"],
    [w.translation, "label", "official"],
    [w.translation.review, "translation", "another-reading"],
    [w.translation.presentation, "translation", "another-reading"],
    [w.translation.presentation, "language", "en"],
    [w.translation, "wording", "SENTINEL"],
  ] as const) {
    const prior = record[key];
    record[key] = value;
    const failed = w.run();
    assert.equal(failed.status, 1, key);
    assert.equal(failed.stdout, "");
    assert.match(failed.stderr, /coverage\./);
    if (record === w.translation.presentation)
      assert.match(failed.stderr, /coverage\.translation\.presentation/);
    assert.doesNotMatch(failed.stderr, /SENTINEL|Indoors only|Lantern Ward/);
    if (prior === undefined) delete record[key];
    else record[key] = prior;
  }
});

test("withdraws both German reading and fallback when redistribution is excluded", (t) => {
  const w = translatedReading(t);
  w.source.decisions.push({
    use: "redistribution",
    id: "withdrawn",
    supersedes: "share-test",
    result: "excluded",
    reason: "SENTINEL",
  });
  const current = w.read();
  assert.equal(current.offered, undefined);
  assert.ok(current.reading.gaps.includes("redistribution excluded"));
  assert.equal(current.original.wording.verified, true);
  assert.deepEqual(current.governing, w.before.governing);
});

test("withholds the reading selection when inventory or identity permission is lost", (t) => {
  const w = translatedReading(t);
  for (const [use, supersedes] of [
    ["inventory", "record-structure"],
    ["identity", "identify-spell"],
  ]) {
    w.source.decisions.push({
      use,
      id: "withdrawn",
      supersedes,
      result: "excluded",
      reason: "SENTINEL",
    });
    assert.deepEqual(w.read(), {
      id: "ward-reading",
      unit: "variant",
      expected: null,
      reason: use + " excluded",
    });
    w.source.decisions.pop();
  }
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

function durationInput() {
  const { fact, review } = JSON.parse(
    readFileSync(
      new URL("../../editorial/durations/v-lantern-ward.json", import.meta.url),
      "utf8",
    ),
  );
  return { fact, review: { ...review, wordingRef: original.ref } };
}

test("rechecks the duration after a note revision without invalidating the direct assignment or opening", (t) => {
  const w = workspace(t);
  writeFileSync(
    join(w.directory, "variants.yaml"),
    stringify(originalCatalogue()),
  );
  const read = () => w.check("duration", "v-lantern-ward");
  const comparison = durationInput();
  for (const { part, wording } of original.examined)
    assert.equal(w.take(part, wording).status, 0);
  assert.equal(w.compare().status, 0);
  assert.equal(w.reviewDuration(comparison).status, 0);
  const first = read();
  assert.equal(first.status, 0, first.stderr);
  assert.doesNotMatch(first.stdout, /Indoors only/);
  const note = { ...original.examined[8], wording: "* Only indoors." };
  assert.equal(w.revise("notes", note.wording).status, 0);
  const stale = read();
  assert.equal(stale.stdout, "");
  assert.match(stale.stderr, /notes.*changed/);
  assert.doesNotMatch(stale.stderr, /Only indoors/);
  assert.equal(w.check("variant", "v-lantern-ward").status, 0);
  assert.equal(JSON.parse(w.resume().stdout).entries[2].status, "verified");
  assert.equal(
    w.compare({ ...original, ref: "W2", examined: [note] }).status,
    0,
  );
  assert.match(read().stderr, /wordingRef/);
  comparison.review.wordingRef = "W2";
  comparison.review.ref = "D3";
  const renewed = w.reviewDuration(comparison);
  assert.equal(renewed.status, 0, renewed.stderr);
  assert.equal(JSON.parse(read().stdout).fact.amount, 3);
});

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
  const identity = w.check("identity", scope, "ward", "--wording");
  assert.equal(identity.status, 0, identity.stderr);
  assert.doesNotMatch(identity.stdout, /Indoors only/);
  const records = originalCatalogue();
  const comparisonEvidence = records.occurrences[0].comparison;
  comparisonEvidence.wordingRef = original.ref;
  comparisonEvidence.basis = JSON.parse(identity.stdout).basis;
  writeFileSync(join(w.directory, "variants.yaml"), stringify(records));
  const assigned = w.check("assignment", scope, "ward");
  assert.equal(assigned.status, 0, assigned.stderr);
  assert.equal(
    JSON.parse(assigned.stdout).occurrences[0].evidence.wording.ref,
    original.ref,
  );
  assert.doesNotMatch(assigned.stdout, /Indoors only/);
  const durationReview = w.reviewDuration(durationInput());
  assert.equal(durationReview.status, 0, durationReview.stderr);
  assert.equal(
    JSON.parse(w.check("duration", "v-lantern-ward").stdout).fact.amount,
    3,
  );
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
  assert.doesNotMatch(
    after.toString(),
    /Lantern Ward|guide-v1|Indoors only|v-lantern-ward/,
  );
  const path = join(w.directory, "drafts", scope + ".duration.json");
  const draft = JSON.parse(readFileSync(path, "utf8"));
  writeFileSync(path, JSON.stringify({ ...draft, wording: "8*" }));
  for (const failed of [
    w.read(),
    w.check(),
    w.check("assignment", scope, "ward"),
  ]) {
    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /duration.*changed/);
    assert.equal(failed.stdout, "");
  }
});

test("keeps all assessed printings outside package A", (t) => {
  const w = workspace(t);
  const build = isolatedBuilder(w.cwd);
  const before = build();
  cpSync(new URL("../../editorial/", import.meta.url), w.directory, {
    recursive: true,
  });
  const result = w.check("variant", "v-lantern-ward");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).occurrences.length, 3);
  const requirements = w.check("requirements", "v-lantern-ward");
  assert.equal(requirements.status, 0, requirements.stderr);
  assert.equal(
    JSON.parse(requirements.stdout).components.materials.lens.minimum.value
      .amount,
    7,
  );
  const weight = w.check("weight", "v-signal-rods");
  assert.equal(weight.status, 0, weight.stderr);
  assert.equal(JSON.parse(weight.stdout).withCase.amount, 3);
  const review = w.check("material-review", "signal-kit");
  assert.equal(review.status, 0, review.stderr);
  assert.equal(JSON.parse(review.stdout).counts.settled, 2);
  const materials = w.check("coverage", "signal-kit");
  assert.equal(materials.status, 0, materials.stderr);
  assert.equal(JSON.parse(materials.stdout).combined.minimum.expected, 3);
  const coverage = w.check("coverage", "open-chapter");
  assert.equal(coverage.status, 0, coverage.stderr);
  assert.equal(JSON.parse(coverage.stdout).combined.inventory.counts.met, 1);
  const tables = w.check("coverage", "expected-tables");
  assert.equal(tables.status, 0, tables.stderr);
  assert.equal(JSON.parse(tables.stdout).ranges[0].inventory.counts.met, 2);
  assert.deepEqual(build(), before);
});
