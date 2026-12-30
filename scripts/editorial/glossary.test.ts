import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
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
import { bilingualExample, germanName } from "./german-name.fixture.ts";
import { originalCatalogue } from "./original-catalogue.fixture.ts";
import { permittedSpell } from "./permitted-spell.fixture.ts";
import { reviewName } from "./glossary.ts";
import { checkVariants } from "./variants.ts";

test("accepts a separately reviewed German heading despite an earlier duration", () => {
  const { sources, catalogue } = bilingualExample();
  const { reports, findings } = assess(sources);
  assert.deepEqual(findings, []);
  const drafts = (): never => assert.fail("direct comparison opened drafts");
  const checked = checkVariants(catalogue, reports, drafts);
  assert.deepEqual([...checked.findings, ...checked.withheld], []);
  const match = reviewName(
    { variants: checked.variants, reports, drafts },
    germanName,
  );
  if (typeof match === "string") assert.fail(match);
  assert.equal(match.result.entry.page, "12");
  assert.equal(match.result.discrepancy?.original, "o-ward-first");
  assert.match(String(match.result.discrepancy?.observed), /two rounds/);
});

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

function workspace(
  t: TestContext,
  sources = [permittedSpell()],
  catalogue = originalCatalogue(),
) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-glossary-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const directory = join(cwd, "editorial");
  mkdirSync(directory);
  const path = join(directory, "glossary.json");
  const save = () => {
    writeFileSync(join(directory, "sources.yaml"), stringify(sources));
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
    directory,
    path,
    source: sources[0],
    save,
    catalogue,
    record: (input: unknown = englishName, ...args: string[]) =>
      run("review-name", args, input),
    check: (...args: string[]) => run("check", args),
    find: (term = englishName.spelling) => run("check", ["term"], term),
    read: () => JSON.parse(readFileSync(path, "utf8")),
    write: (records: unknown) => writeFileSync(path, JSON.stringify(records)),
  };
}

function bilingualWorkspace(t: TestContext) {
  const { sources, german, catalogue } = bilingualExample();
  const w = workspace(t, sources, catalogue);
  for (const name of [englishName, germanName]) {
    const saved = w.record(name);
    assert.equal(saved.status, 0, saved.stderr);
  }
  return { ...w, german };
}

type CommandResult = { status: number | null; stdout: string; stderr: string };

function singleName(result: CommandResult) {
  assert.equal(result.status, 0, result.stderr);
  const matches = JSON.parse(result.stdout);
  assert.equal(matches.length, 1);
  return matches[0];
}

test("follows each spelling to its independently cited counterpart after restart", (t) => {
  const w = bilingualWorkspace(t);
  w.write(w.read().reverse());
  const english = singleName(w.find("Lantern Ward"));
  const german = singleName(w.find("Laternenwacht"));
  assert.equal(
    JSON.parse(w.check("names", englishName.variant).stdout).length,
    2,
  );
  for (const [result, expected] of [
    [english, englishName],
    [german, germanName],
  ]) {
    assert.equal(result.variant, "v-lantern-ward");
    assert.equal(result.rulesEdition, "2024");
    assert.equal(result.occurrence, expected.occurrence);
    assert.equal(result.spelling, expected.spelling);
    assert.equal(result.origin, "publisher");
    assert.equal(result.usage, "current");
    assert.deepEqual(result.review, expected.review);
  }
  assert.equal(german.entry.page, "12");
  assert.equal(english.entry.page, "8");
  assert.equal(english.entry.pageTo, "9");
  assert.deepEqual(
    singleName(
      w.check("names", english.variant, "de", "2024", "First German printing"),
    ),
    german,
  );
  assert.deepEqual(
    singleName(
      w.check("names", german.variant, "en", "2024", "First printing"),
    ),
    english,
  );
  assert.equal(w.check().status, 0);
});

test("keeps the earlier German observation apart from the governing indoor duration", (t) => {
  const w = bilingualWorkspace(t);
  mkdirSync(join(w.directory, "durations"));
  const file = "durations/v-lantern-ward.json";
  copyFileSync(
    new URL("../../editorial/" + file, import.meta.url),
    join(w.directory, file),
  );
  const german = singleName(w.find("Laternenwacht"));
  assert.equal(german.discrepancy.occurrence, german.occurrence);
  assert.match(german.discrepancy.observed, /two rounds/);
  assert.deepEqual(german.review.corrections, []);
  const duration = w.check(
    "duration",
    german.variant,
    "steady-light",
    "indoors",
  );
  assert.equal(duration.status, 0, duration.stderr);
  const { fact, review } = JSON.parse(duration.stdout);
  assert.equal(review.occurrence, german.discrepancy.original);
  assert.equal(review.correction, german.discrepancy.correction);
  assert.equal(review.correction, "e1");
  assert.equal(fact.amount, 3);
  assert.equal(fact.unit, "round");
});

for (const [label, variant, ...context] of [
  ["predecessor", "v-ward-legacy", "2014"],
  ["expedition", "v-ward-expedition", "2024"],
  ["wrong edition", "v-lantern-ward", "2014"],
  ["unsupported revision", "v-lantern-ward", "2024", "Second printing"],
]) {
  test("reports a German gap for " + label, (t) => {
    const w = bilingualWorkspace(t);
    blocked(w.check("names", variant, "de", ...context), /no verified de name/);
  });
}

for (const [label, change, reason] of [
  [
    "English inventory",
    { scope: englishName.scope, item: englishName.item },
    /records\[1\].name.scope/,
  ],
  ["wrong item", { item: englishName.item }, /records\[1\].name.item/],
  ["wrong language", { language: "en" }, /records\[1\].name.language/],
  ["changed spelling", { spelling: "PRIVATE SENTINEL" }, /records\[1\].basis/],
] as const) {
  test("isolates a German record with " + label, (t) => {
    const w = bilingualWorkspace(t);
    const records = w.read();
    Object.assign(records[1].name, change);
    w.write(records);
    blocked(w.check(), reason);
    blocked(w.find("Laternenwacht"), reason);
    const original = w.find();
    assert.match(original.stderr, reason);
    assert.doesNotMatch(
      original.stdout + original.stderr,
      /PRIVATE SENTINEL|Laternenwacht/,
    );
    assert.equal(singleName(original).occurrence, "o-ward-first");
    assert.equal(
      singleName(w.check("names", englishName.variant)).language,
      "en",
    );
  });
}

for (const condition of ["permission", "approval"] as const) {
  test(
    "withholds the German heading independently without its " + condition,
    (t) => {
      const w = bilingualWorkspace(t);
      if (condition === "permission") w.german.decisions.pop();
      else delete w.german.excerptApproval;
      w.save();
      const reason =
        condition === "permission" ? /storage/ : /approval missing/;
      blocked(w.record(germanName, "--recheck"), reason);
      blocked(w.check("names", germanName.variant, "de"), reason);
      assert.equal(singleName(w.find()).language, "en");
    },
  );
}

test("renews both names together after a change to their common original", (t) => {
  const w = bilingualWorkspace(t);
  const before = w.read();
  const original = w.catalogue.occurrences.find(
    (o: { id: string }) => o.id === englishName.occurrence,
  );
  original.comparison.ref = "Simulated reassessment of the original";
  w.save();
  const variant = w.check("variant", englishName.variant);
  assert.equal(variant.status, 0, variant.stderr);
  const { originalBasis } = JSON.parse(variant.stdout);
  for (const o of w.catalogue.occurrences) {
    if (o.printing?.original === original.id)
      o.printing.originalBasis = originalBasis;
  }
  w.save();
  blocked(w.check("names", englishName.variant), /repeat name comparison/);
  const english = {
    ...englishName,
    review: { ...englishName.review, ref: "N4 English recheck" },
  };
  const german = {
    ...germanName,
    review: { ...germanName.review, ref: "N5 German recheck" },
  };
  blocked(w.record(english, "--recheck"), /repeat name comparison/);
  blocked(w.record([english, germanName], "--recheck"), /fresh comparison/);
  blocked(w.record([english, english], "--recheck"), /duplicate name/);
  blocked(w.record([], "--recheck"), /at least one/);
  assert.deepEqual(w.read(), before);
  const saved = w.record([german, english], "--recheck");
  assert.equal(saved.status, 0, saved.stderr);
  assert.deepEqual(singleName(w.find()).review, english.review);
  assert.deepEqual(singleName(w.find("Laternenwacht")).review, german.review);
});

test("requires a fresh German review after renewing the local assignment", (t) => {
  const w = bilingualWorkspace(t);
  const local = w.catalogue.occurrences.find(
    (o: { id: string }) => o.id === germanName.occurrence,
  );
  local.comparison.ref = "Simulated reassessment of the German printing";
  w.save();
  const stale = w.find("Laternenwacht");
  blocked(stale, /repeat comparison against local evidence/);
  local.printing.localBasis = stale.stderr.match(
    /local evidence ([a-f0-9]{64})/,
  )?.[1];
  w.save();
  blocked(w.find("Laternenwacht"), /repeat name comparison/);
  assert.equal(singleName(w.find()).language, "en");
  const review = { ...germanName.review, ref: "N3 after local reassessment" };
  const renewed = w.record({ ...germanName, review }, "--recheck");
  assert.equal(renewed.status, 0, renewed.stderr);
  assert.deepEqual(singleName(w.find("Laternenwacht")).review, review);
});

function blocked(result: CommandResult, reason: RegExp) {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, reason);
  assert.doesNotMatch(
    result.stderr,
    /PRIVATE SENTINEL|Lantern Ward|Laternenwacht/,
  );
}

test("does not copy the existing identification into a glossary in the disputed example", (t) => {
  const [source] = parse(
    readFileSync(
      new URL("../../editorial/sources.yaml", import.meta.url),
      "utf8",
    ),
  );
  const w = workspace(t, [source]);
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
  blocked(w.find(), /records\[1\].name.id: duplicate/);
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
