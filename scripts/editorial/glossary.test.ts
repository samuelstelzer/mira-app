import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { parse, stringify } from "yaml";
import { assess } from "./assessment.ts";
import { englishName } from "./english-name.fixture.ts";
import { originalCatalogue } from "./original-catalogue.fixture.ts";
import { permittedSpell } from "./permitted-spell.fixture.ts";
import { reviewName } from "./glossary.ts";
import { checkVariants } from "./variants.ts";

function compare(input: unknown) {
  const { reports, findings } = assess([permittedSpell()]);
  assert.deepEqual(findings, []);
  const drafts = (): never => assert.fail("direct comparison opened drafts");
  const catalogue = checkVariants(originalCatalogue(), reports, drafts);
  assert.deepEqual(catalogue.findings, []);
  return reviewName({ variants: catalogue.variants, reports, drafts }, input);
}

test("refuses an approved paragraph as evidence for a copied heading", () => {
  const result = compare({
    ...englishName,
    part: "opening",
    spelling: "PRIVATE SENTINEL",
  });
  assert.match(String(result), /expected the spell heading/);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE SENTINEL/);
});

for (const [field, value] of [
  ["language", "de"],
  ["concept", "c-other"],
  ["occurrence", "o-ward-reprint"],
] as const) {
  test("rejects a mismatched " + field, () => {
    assert.match(
      String(compare({ ...englishName, [field]: value })),
      new RegExp("name\\." + field),
    );
  });
}

for (const [field, value, reason] of [
  ["corrections", [], /corrections/],
  ["copyRef", "Other printing", /copyRef/],
  ["approval", "other", /approval/],
  ["decision", "initial-storage", /storage decision/],
  ["targetReason", " ", /targetReason/],
  ["usageReason", " ", /usageReason/],
] as const) {
  test("requires a matching review field " + field, () => {
    const review = { ...englishName.review, [field]: value };
    assert.match(String(compare({ ...englishName, review })), reason);
  });
}

function workspace(t: TestContext, source = permittedSpell()) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-glossary-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const directory = join(cwd, "editorial");
  mkdirSync(directory);
  const path = join(directory, "glossary.json");
  const catalogue = originalCatalogue();
  const save = () => {
    writeFileSync(join(directory, "sources.yaml"), stringify([source]));
    writeFileSync(join(directory, "variants.yaml"), stringify(catalogue));
  };
  save();
  const run = (script: string, args: string[], input?: unknown) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(import.meta.dirname, script + ".ts"), ...args],
      { cwd, encoding: "utf8", input: JSON.stringify(input) },
    );
    return { status, stdout, stderr };
  };
  return {
    path,
    source,
    save,
    catalogue,
    record: (input: unknown = englishName, ...args: string[]) =>
      run("review-name", args, input),
    check: (...args: string[]) => run("check", args),
    find: () => run("check", ["term"], englishName.spelling),
    read: () => JSON.parse(readFileSync(path, "utf8")),
    write: (records: unknown) => writeFileSync(path, JSON.stringify(records)),
  };
}

function blocked(
  result: { status: number | null; stdout: string; stderr: string },
  reason: RegExp,
) {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, reason);
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL|Lantern Ward/);
}

test("does not copy the existing identification into a glossary in the disputed example", (t) => {
  const [source] = parse(
    readFileSync(
      new URL("../../editorial/sources.yaml", import.meta.url),
      "utf8",
    ),
  );
  const w = workspace(t, source);
  blocked(w.record(), /storage open.*disputed/);
  assert.equal(existsSync(w.path), false);
  blocked(w.find(), /no verified name/);
});

for (const [condition, reason] of [
  ["disputed storage", /storage open.*disputed/],
  ["only a paragraph approved", /outside approval/],
  ["no approval", /approval missing/],
  ["uncertain heading", /uncertain boundary/],
] as const) {
  test("blocks both capture and disclosure with " + condition, (t) => {
    const w = workspace(t);
    assert.equal(w.record().status, 0);
    const records = w.read();
    if (condition === "disputed storage") w.source.decisions.pop();
    if (condition === "only a paragraph approved")
      w.source.excerptApproval.parts.length = 1;
    if (condition === "no approval") delete w.source.excerptApproval;
    if (condition === "uncertain heading")
      w.source.excerptParts.find(
        (p: { id: string }) => p.id === "heading",
      ).boundary = "uncertain";
    w.save();
    blocked(w.find(), reason);
    blocked(w.check("names", englishName.variant), reason);
    blocked(
      w.record({ ...englishName, spelling: "PRIVATE SENTINEL" }, "--recheck"),
      reason,
    );
    assert.deepEqual(w.read(), records);
  });
}

for (const [field, replacement, reason] of [
  ["variant", "missing", /records\[0\].name.variant/],
  ["scope", "guide-v1-de-wacht", /records\[0\].name.scope/],
  ["review", undefined, /records\[0\].name.review/],
  ["spelling", "PRIVATE SENTINEL", /records\[0\].basis/],
] as const) {
  test("locates a broken " + field + " without disclosing the name", (t) => {
    const w = workspace(t);
    assert.equal(w.record().status, 0);
    const [record] = w.read();
    record.name[field] = replacement;
    w.write([record]);
    blocked(w.check(), reason);
    blocked(w.find(), reason);
  });
}

test("rejects both a repeated ID and a second current name for one occurrence", (t) => {
  const w = workspace(t);
  assert.equal(w.record().status, 0);
  blocked(w.record(), /records\[1\].name.id: duplicate/);
  blocked(
    w.record({ ...englishName, id: "another" }),
    /duplicate current heading/,
  );
  const [record] = w.read();
  w.write([record, record]);
  blocked(w.check(), /records\[1\].name.id: duplicate/);
});

test("requires renewed assignment and name review after E1 changes", (t) => {
  const w = workspace(t);
  assert.equal(w.record().status, 0);
  w.source.evidence[0].ref = "Revised E1";
  w.save();
  blocked(w.find(), /evidence changed/);
  const updated = w.check("identity", englishName.scope, englishName.item);
  w.catalogue.occurrences[0].comparison.basis = JSON.parse(
    updated.stdout,
  ).basis;
  w.save();
  blocked(w.find(), /repeat name comparison/);
  blocked(w.record(englishName, "--recheck"), /fresh comparison/);
  const review = { ...englishName.review, ref: "N2 after E1 review" };
  assert.equal(w.record({ ...englishName, review }, "--recheck").status, 0);
  const [result] = JSON.parse(w.find().stdout);
  assert.equal(result.errata[0].ref, "Revised E1");
  assert.deepEqual(result.review, review);
});
