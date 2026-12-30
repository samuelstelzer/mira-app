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
import {
  disputedUsage,
  reprintExample,
  reprintName,
  replacement,
  settledUsage,
} from "./reprint-name.fixture.ts";
import { bilingualExample, germanName } from "./german-name.fixture.ts";
import {
  doorName,
  harbourName,
  legacyName,
  namesakeExample,
} from "./namesakes.fixture.ts";
import { originalCatalogue } from "./original-catalogue.fixture.ts";
import { permittedSpell } from "./permitted-spell.fixture.ts";
import { reviewName } from "./glossary.ts";
import { checkNameUsages } from "./name-usages.ts";
import { checkVariants } from "./variants.ts";

test("accepts the independently reviewed English reprint heading on page 40", () => {
  const { sources, catalogue } = reprintExample();
  const { reports, findings } = assess(sources);
  assert.deepEqual(findings, []);
  const drafts = (): never => assert.fail("direct comparison opened drafts");
  const checked = checkVariants(catalogue, reports, drafts);
  assert.deepEqual([...checked.findings, ...checked.withheld], []);
  const match = reviewName(
    { variants: checked.variants, reports, drafts },
    reprintName,
  );
  if (typeof match === "string") assert.fail(match);
  assert.equal(match.result.entry.page, "40");
  assert.equal(match.result.usage, "current");
});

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

test("records an independently reviewed purpose with the heading", () => {
  const review = { ...englishName.review, purpose: "door-protection" };
  const checked = compare({ ...englishName, review });
  if (typeof checked === "string") assert.fail(checked);
  assert.equal(checked.result.review.purpose, "door-protection");
});

test("rejects a free-text purpose as a context identifier", () => {
  const review = { ...englishName.review, purpose: "PRIVATE SENTINEL" };
  const issue = String(compare({ ...englishName, review }));
  assert.match(issue, /name.review.purpose/);
  assert.doesNotMatch(issue, /PRIVATE SENTINEL/);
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
    find: (term: unknown = englishName.spelling) =>
      run("check", ["term"], term),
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

function namesakeWorkspace(t: TestContext) {
  const { sources, catalogue, harbour } = namesakeExample();
  const w = workspace(t, sources, catalogue);
  for (const name of [doorName, germanName, legacyName, harbourName]) {
    const saved = w.record(name);
    assert.equal(saved.status, 0, saved.stderr);
  }
  return { ...w, harbour };
}

function meanings(result: CommandResult) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout)
    .map(
      (n: {
        variant: string;
        concept: string;
        kind: string;
        rulesEdition: string;
        copy: { publication: string };
        entry: { page: string };
        review: { purpose: string };
      }) => [
        n.variant,
        n.concept,
        n.kind,
        n.rulesEdition,
        n.copy.publication,
        n.entry.page,
        n.review.purpose,
      ],
    )
    .sort();
}

const door = [
  "v-lantern-ward",
  "c-lantern-ward",
  "spell",
  "2024",
  "Field Guide",
  "8",
  "door-protection",
];
const legacyDoor = [
  "v-ward-legacy",
  "c-lantern-ward",
  "spell",
  "2014",
  "Threshold Handbook",
  "16",
  "door-protection",
];
const signal = [
  "v-harbour-signal",
  "c-harbour-signal",
  "spell",
  "2024",
  "Harbour Signals",
  "32",
  "navigation",
];

test("reopens all three namesakes despite an unresolved mention and a second index", (t) => {
  const w = namesakeWorkspace(t);
  const expected = [signal, door, legacyDoor];
  assert.deepEqual(meanings(w.find()), expected);
  w.write(w.read().reverse());
  assert.deepEqual(meanings(w.find()), expected);
  w.harbour.captures.push({
    ...w.harbour.captures[0],
    id: "digital-index",
    method: "Publisher's digital entry index",
  });
  w.save();
  const audit = w.check();
  assert.equal(audit.status, 0, audit.stderr);
  assert.deepEqual(meanings(w.find()), expected);
  for (const name of [doorName, legacyName, harbourName]) {
    const match = singleName(w.check("names", name.variant, "en"));
    assert.deepEqual(match.review, name.review);
    assert.equal(match.approval.id, name.review.approval);
    assert.equal(match.occurrence, name.occurrence);
  }
  blocked(w.find("Lantern Wards"), /no verified name/);
});

test("limits namesakes to both meanings in the requested rules edition", (t) => {
  const w = namesakeWorkspace(t);
  const spelling = "Lantern Ward";
  assert.deepEqual(meanings(w.find({ spelling, rulesEdition: "2024" })), [
    signal,
    door,
  ]);
  assert.deepEqual(meanings(w.find({ spelling, rulesEdition: "2014" })), [
    legacyDoor,
  ]);
});

test("limits navigation to the harbour spell with no German counterpart", (t) => {
  const w = namesakeWorkspace(t);
  const query = { spelling: "Lantern Ward", purpose: "navigation" };
  const result = w.find(query);
  assert.deepEqual(meanings(result), [signal]);
  const match = singleName(result);
  assert.match(match.credit, /Tide Press, Harbour Signals/);
  assert.doesNotMatch(result.stdout, /Laternenwacht|c-lantern-ward/);
  blocked(w.check("names", match.variant, "de"), /no verified de/);
  assert.deepEqual(meanings(w.find({ ...query, rulesEdition: "2024" })), [
    signal,
  ]);
  blocked(w.find({ ...query, rulesEdition: "2014" }), /no verified name/);
  assert.equal(singleName(w.find("Laternenwacht")).variant, doorName.variant);
});

test("rejects a harbour heading linked to the door concept without redirecting either variant", (t) => {
  const w = namesakeWorkspace(t);
  const catalogue = join(w.directory, "variants.yaml");
  const before = readFileSync(catalogue, "utf8");
  const records = w.read();
  records[3].name.concept = doorName.concept;
  w.write(records);
  blocked(
    w.check(),
    /records\[3\].name.concept: expected the confirmed concept/,
  );
  assert.deepEqual(meanings(w.find()), [door, legacyDoor]);
  blocked(w.check("names", harbourName.variant), /name.concept/);
  for (const name of [doorName, harbourName]) {
    const selection = w.check("variant", name.variant);
    assert.equal(selection.status, 0, selection.stderr);
    assert.equal(JSON.parse(selection.stdout).concept.id, name.concept);
  }
  assert.equal(readFileSync(catalogue, "utf8"), before);
});

test("withholds only the harbour heading until its own approval is checked again", (t) => {
  const w = namesakeWorkspace(t);
  w.harbour.excerptApproval.ref =
    "Simulated revised HS-1-EN-A heading approval";
  w.save();
  const query = { spelling: "Lantern Ward", purpose: "navigation" };
  blocked(w.find(query), /records\[3\].basis: evidence changed/);
  assert.deepEqual(meanings(w.find()), [door, legacyDoor]);
  blocked(w.record(harbourName, "--recheck"), /fresh comparison/);
  const review = {
    ...harbourName.review,
    ref: "Simulated comparison N7 after approval review",
  };
  const renewed = w.record({ ...harbourName, review }, "--recheck");
  assert.equal(renewed.status, 0, renewed.stderr);
  assert.deepEqual(singleName(w.find(query)).review, review);
  assert.deepEqual(meanings(w.find()), [signal, door, legacyDoor]);
});

test("withholds a purpose edited after the heading review", (t) => {
  const w = workspace(t);
  const saved = w.record(doorName);
  assert.equal(saved.status, 0, saved.stderr);
  const records = w.read();
  records[0].name.review.purpose = "navigation";
  w.write(records);
  blocked(
    w.find({ spelling: "Lantern Ward", purpose: "navigation" }),
    /repeat name comparison/,
  );
});

test("rejects malformed term query filters without echoing the spelling", (t) => {
  const w = workspace(t);
  for (const filter of [
    { rulesEdition: 2024 },
    { purpose: " " },
    { year: "2024" },
  ])
    blocked(w.find({ spelling: "PRIVATE SENTINEL", ...filter }), /term[.:]/);
});

function reprintWorkspace(t: TestContext) {
  const { sources, reprint, catalogue } = reprintExample();
  const w = workspace(t, sources, catalogue);
  for (const name of [englishName, germanName, reprintName]) {
    const saved = w.record(name);
    assert.equal(saved.status, 0, saved.stderr);
  }
  const decisions = (...records: unknown[]) =>
    writeFileSync(join(w.directory, "name-usages.yaml"), stringify(records));
  const reviewed = <T extends { basis: string }>(decision: T) => {
    decisions(decision);
    const audit = w.check();
    blocked(audit, /repeat usage review/);
    const basis = audit.stderr.match(/repeat usage review ([a-f0-9]{64})/)?.[1];
    assert.ok(basis);
    return { ...decision, basis };
  };
  const second = () =>
    w.check("names", englishName.variant, "en", "2024", "Second printing");
  return { ...w, reprint, decisions, reviewed, second };
}

test("keeps both English headings current without a publisher notice", (t) => {
  const w = reprintWorkspace(t);
  const original = singleName(w.find());
  const reprint = singleName(w.second());
  assert.equal(original.usage, "current");
  assert.equal(original.copy.publication, "Field Guide");
  assert.equal(reprint.usage, "current");
  assert.equal(reprint.copy.publication, "Beacon Manual");
  assert.equal(reprint.entry.page, "40");
  assert.equal(reprint.variant, original.variant);
  assert.deepEqual(singleName(w.find("Beacon Guard")), reprint);
});

test("reopens one disputed replacement from either spelling and the second printing", (t) => {
  const w = reprintWorkspace(t);
  const original = singleName(w.find());
  const digital = w.reprint.captures.pop();
  w.save();
  w.decisions(w.reviewed(disputedUsage));
  const audit = w.check();
  assert.equal(audit.status, 0, audit.stderr);
  const disputed = singleName(w.second());
  assert.equal(disputed.usage, "unresolved");
  assert.equal(disputed.spelling, "Beacon Guard");
  assert.equal(disputed.entry.page, "40");
  assert.deepEqual(disputed.decision.question, disputedUsage.question);
  assert.equal(disputed.decision.earlier.spelling, "Lantern Ward");
  assert.equal(disputed.decision.earlier.entry.page, "8");
  assert.equal(disputed.decision.earlier.usage, undefined);
  w.reprint.captures.push(digital);
  w.save();
  w.write(w.read().reverse());
  assert.deepEqual(singleName(w.second()), disputed);
  assert.deepEqual(singleName(w.find("Beacon Guard")), disputed);
  assert.deepEqual(JSON.parse(w.find().stdout), [disputed, original]);
});

for (const [label, content, issue] of [
  ["invalid YAML", "broken: [", /invalid YAML/],
  ["a single object", stringify(disputedUsage), /expected a list/],
  ["an unreadable list item", "- broken", /expected a record/],
] as const) {
  test("withholds the role when name-usages.yaml contains " + label, (t) => {
    const w = reprintWorkspace(t);
    writeFileSync(join(w.directory, "name-usages.yaml"), content);
    blocked(w.check(), issue);
    const result = w.second();
    assert.match(result.stderr, issue);
    const observed = singleName(result);
    assert.equal(observed.spelling, "Beacon Guard");
    assert.equal(observed.usage, "unresolved");
    assert.equal(observed.decision, undefined);
  });
}

test("withholds the disputed replacement evidence when the earlier approval lapses", (t) => {
  const w = reprintWorkspace(t);
  w.decisions(w.reviewed(disputedUsage));
  delete w.source.excerptApproval;
  w.save();
  const result = w.second();
  const observed = singleName(result);
  assert.equal(observed.usage, "unresolved");
  assert.equal(observed.decision, undefined);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /Lantern Ward|bulletin L1/,
  );
});

test("settles a disputed replacement only after checking the first printing limitation", (t) => {
  const w = reprintWorkspace(t);
  const original = singleName(w.find());
  const open = w.reviewed(disputedUsage);
  w.decisions({ ...settledUsage, basis: open.basis });
  blocked(w.check(), /repeat usage review/);
  assert.equal(singleName(w.second()).usage, "unresolved");
  const settled = w.reviewed(settledUsage);
  w.decisions(settled);
  const audit = w.check();
  assert.equal(audit.status, 0, audit.stderr);
  const result = w.second();
  const [current, historical] = JSON.parse(result.stdout);
  assert.equal(current.usage, "current");
  assert.equal(current.spelling, "Beacon Guard");
  assert.deepEqual(singleName(w.find("Beacon Guard")), current);
  assert.equal(current.decision.id, settled.id);
  assert.deepEqual(current.decision.limitation, settled.limitation);
  assert.equal(current.decision.ref, settled.ref);
  assert.equal(historical.usage, "historical");
  assert.equal(historical.successor, current.id);
  assert.deepEqual(historical.decision, settled);
  assert.deepEqual(JSON.parse(w.find().stdout), [original, historical]);
  assert.deepEqual(JSON.parse(w.second().stdout), [current, historical]);
  w.decisions({
    ...settled,
    limitation: { ...settled.limitation, ref: "Revised list" },
  });
  blocked(w.check(), /repeat usage review/);
  assert.equal(singleName(w.second()).usage, "unresolved");
  assert.deepEqual(singleName(w.find()), original);
});

test("traces the former English name only in the revision covered by the notice", (t) => {
  const w = reprintWorkspace(t);
  const original = singleName(w.find());
  const german = singleName(w.find("Laternenwacht"));
  const reprint = singleName(w.second());
  const decision = w.reviewed(replacement);
  w.decisions(decision);
  w.write(w.read().reverse());
  const audit = w.check();
  assert.equal(audit.status, 0, audit.stderr);
  const old = JSON.parse(w.find().stdout);
  assert.equal(old.length, 2);
  const history = old.find((n: { usage: string }) => n.usage === "historical");
  assert.equal(history.id, original.id);
  assert.equal(history.concept, original.concept);
  assert.equal(history.occurrence, original.occurrence);
  assert.deepEqual(history.copy, original.copy);
  assert.deepEqual(history.decision, decision);
  assert.equal(history.successor, reprint.id);
  assert.deepEqual(history.appliesTo, reprint.copy);
  assert.deepEqual(JSON.parse(w.second().stdout), [reprint, history]);
  assert.deepEqual(
    singleName(
      w.check("names", original.variant, "en", "2024", "First printing"),
    ),
    original,
  );
  assert.deepEqual(singleName(w.find("Laternenwacht")), german);
  assert.deepEqual(JSON.parse(w.check("names", original.variant).stdout), [
    reprint,
    german,
    original,
    history,
  ]);
});

type CommandResult = { status: number | null; stdout: string; stderr: string };

function singleName(result: CommandResult) {
  assert.equal(result.status, 0, result.stderr);
  const matches = JSON.parse(result.stdout);
  assert.equal(matches.length, 1);
  return matches[0];
}

test("withholds only the changed usage until its notice has been rechecked", (t) => {
  const w = reprintWorkspace(t);
  const names = w.check("names", englishName.variant).stdout;
  const changed = {
    ...w.reviewed(replacement),
    noticeRef: "Simulated revised B2",
  };
  w.decisions(changed);
  blocked(w.check(), /decisions\[0\].basis: repeat usage review/);
  assert.equal(w.check("names", englishName.variant).stdout, names);
  const renewed = w.reviewed({ ...changed, ref: "Simulated review U2" });
  w.decisions(renewed);
  assert.deepEqual(JSON.parse(w.second().stdout)[1].decision, renewed);
  delete w.reprint.excerptApproval;
  w.save();
  const old = w.find();
  assert.doesNotMatch(
    old.stdout + old.stderr,
    /Beacon Guard|Simulated revised B2/,
  );
  assert.equal(singleName(old).usage, "current");
  blocked(w.second(), /missing verified name/);
});

test("rejects incompatible confirmed roles in either order and keeps the printing observations", (t) => {
  const w = reprintWorkspace(t);
  const historical = w.reviewed(replacement);
  const current = w.reviewed({
    ...replacement,
    id: "u-retained",
    noticeRef: "Simulated notice B3",
    ref: "Simulated review U3",
    reason: "B3 retains the previous name alongside the heading.",
    usage: "current",
  });
  for (const pair of [
    [current, historical],
    [historical, current],
  ]) {
    w.decisions(...pair);
    blocked(w.check(), /decisions\[1\].usage: incompatible confirmed roles/);
    assert.equal(singleName(w.second()).id, reprintName.id);
    assert.equal(singleName(w.find()).id, englishName.id);
  }
});

test("reopens the second printing separately and requires a fresh name comparison after resolution", (t) => {
  const w = reprintWorkspace(t);
  const original = singleName(w.find());
  const third = w.check("question", "q-ward-third").stdout;
  const question = {
    id: "q-ward-reprint",
    scope: reprintName.scope,
    item: "guard",
    name: "Beacon Guard",
    candidates: ["v-lantern-ward"],
    locator: "BM-1-EN-B, page 40",
    reason: "The revised heading may identify a separate option.",
    needed: "Publisher confirmation linking 5.1 to 2.1.",
  };
  const occurrences = w.catalogue.occurrences;
  const index = occurrences.findIndex(
    (o: { id: string }) => o.id === reprintName.occurrence,
  );
  const [printing] = occurrences.splice(index, 1);
  w.catalogue.questions.push(question);
  const records = w.read();
  records[2].question = question.id;
  w.write(records);
  w.save();
  const open = singleName(w.find("Beacon Guard"));
  assert.deepEqual(open, {
    question: question.id,
    candidates: question.candidates,
    reason: question.reason,
    needed: question.needed,
    locator: question.locator,
    status: "open",
  });
  assert.deepEqual(
    JSON.parse(w.check("names", englishName.variant).stdout).at(-1),
    open,
  );
  assert.deepEqual(singleName(w.find()), original);
  assert.equal(w.check("question", "q-ward-third").stdout, third);
  assert.equal(w.check().status, 0);
  blocked(w.record(reprintName, "--recheck"), /missing confirmed assignment/);
  const duplicate = structuredClone(records[2]);
  duplicate.name.id = "n-other";
  duplicate.name.occurrence = "o-other";
  w.write([...records, duplicate]);
  blocked(w.check(), /records\[3\].basis/);
  assert.deepEqual(singleName(w.find("Beacon Guard")), open);
  w.write(records);
  const approval = w.reprint.excerptApproval;
  delete w.reprint.excerptApproval;
  w.save();
  const restricted = w.find("Beacon Guard");
  blocked(restricted, /approval missing/);
  assert.doesNotMatch(restricted.stderr, /Beacon Guard|q-ward-reprint/);
  w.reprint.excerptApproval = approval;
  w.catalogue.questions.pop();
  occurrences.push(printing);
  w.save();
  blocked(w.find("Beacon Guard"), /repeat name comparison/);
  const premature = { ...reprintName.review, ref: "Simulated N4 before B4" };
  blocked(
    w.record({ ...reprintName, review: premature }, "--recheck"),
    /fresh assignment comparison/,
  );
  assert.deepEqual(w.read(), records);
  printing.comparison.ref = "Simulated B4 confirmation of the reprint";
  w.save();
  const stale = w.check("variant", englishName.variant);
  printing.printing.localBasis = stale.stderr.match(
    /local evidence ([a-f0-9]{64})/,
  )?.[1];
  w.save();
  blocked(w.find("Beacon Guard"), /repeat name comparison/);
  blocked(w.record(reprintName, "--recheck"), /fresh comparison/);
  const review = { ...reprintName.review, ref: "Simulated N4 after B4" };
  const saved = w.record({ ...reprintName, review }, "--recheck");
  assert.equal(saved.status, 0, saved.stderr);
  const restored = singleName(w.find("Beacon Guard"));
  assert.equal(restored.assignmentRef, printing.comparison.ref);
  assert.deepEqual(restored.review, review);
  assert.deepEqual(singleName(w.second()), restored);
  assert.deepEqual(singleName(w.find()), original);
  assert.equal(w.check().status, 0);
});

function reviewedHeadings() {
  const { sources, catalogue } = reprintExample();
  const { reports } = assess(sources);
  const drafts = (): never => assert.fail();
  const { variants } = checkVariants(catalogue, reports, drafts);
  return [englishName, germanName, reprintName].map((input) => {
    const match = reviewName({ variants, reports, drafts }, input);
    if (typeof match === "string") assert.fail(match);
    return match.result;
  });
}

test("accepts a disputed replacement as a question without confirming either role", () => {
  const names = reviewedHeadings();
  const pending = checkNameUsages([disputedUsage], names);
  assert.match(pending.issues.join(" "), /repeat usage review/);
  const basis = pending.issues[0].split(" ").at(-1);
  const checked = checkNameUsages([{ ...disputedUsage, basis }], names);
  assert.deepEqual(checked.issues, []);
  assert.deepEqual(checked.usages, []);
  const reprint = checked.headings.find((n) => n.id === reprintName.id);
  assert.equal(reprint?.usage, "unresolved");
  assert.deepEqual(reprint.decision?.question, disputedUsage.question);
});

for (const status of ["missing", "restricted", "deferred"]) {
  test(
    "keeps a closed usage pass unresolved for a " + status + " review",
    () => {
      const names = reviewedHeadings();
      const question = {
        status,
        workPackage: "closed",
        ref: "Simulated U2",
        reason: "Comparison unavailable",
        needed: "Editor to check the publisher archive",
      };
      const record = { ...disputedUsage, question };
      const pending = checkNameUsages([record], names);
      const basis = pending.issues[0].match(
        /repeat usage review ([a-f0-9]{64})/,
      )?.[1];
      const checked = checkNameUsages([{ ...record, basis }], names);
      assert.deepEqual(checked.issues, []);
      const heading = checked.headings.find((n) => n.id === reprintName.id);
      assert.equal(heading?.usage, "unresolved");
      assert.deepEqual(heading.decision?.question, question);
      assert.deepEqual(checked.usages, []);
    },
  );
}

for (const [field, value, reason] of [
  ["status", "confirmed", /status/],
  ["workPackage", "settled", /workPackage/],
  ["needed", " ", /needed/],
  ["retentionRef", "", /distinct/],
  ["retentionRef", disputedUsage.question.replacementRef, /distinct/],
  ["replacementRef", undefined, /distinct/],
] as const) {
  test(
    "rejects a disputed replacement with invalid " + field + " (" + value + ")",
    () => {
      const question = { ...disputedUsage.question, [field]: value };
      const checked = checkNameUsages(
        [{ ...disputedUsage, question }],
        reviewedHeadings(),
      );
      assert.match(checked.issues.join(" "), reason);
      assert.deepEqual(checked.usages, []);
      assert.equal(
        checked.headings.find((n) => n.id === reprintName.id)?.usage,
        "unresolved",
      );
    },
  );
}

for (const [label, change, reason] of [
  ["no limitation", { limitation: undefined }, /limitation/],
  [
    "wrong printing",
    { limitation: { ...settledUsage.limitation, scope: reprintName.scope } },
    /earlier printing/,
  ],
  [
    "wrong revision",
    { limitation: { ...settledUsage.limitation, revision: "Second printing" } },
    /earlier printing/,
  ],
  [
    "reused notice",
    {
      limitation: {
        ...settledUsage.limitation,
        ref: disputedUsage.question.retentionRef,
      },
    },
    /independent evidence/,
  ],
  ["reused review", { ref: disputedUsage.question.ref }, /fresh review/],
  ["different notice", { noticeRef: "Another notice" }, /replacement notice/],
  ["retained use", { usage: "current" }, /historical usage/],
] as const) {
  test("withholds a disputed replacement with " + label, () => {
    const checked = checkNameUsages(
      [{ ...settledUsage, ...change }],
      reviewedHeadings(),
    );
    assert.match(checked.issues.join(" "), reason);
    assert.doesNotMatch(checked.issues.join(" "), /repeat usage review/);
    assert.deepEqual(checked.usages, []);
    assert.equal(
      checked.headings.find((n) => n.id === reprintName.id)?.usage,
      "unresolved",
    );
  });
}

for (const heading of [englishName.id, germanName.id, "missing", undefined]) {
  test(
    "suspends only the disputed printing despite an invalid heading " + heading,
    () => {
      const names = reviewedHeadings();
      const checked = checkNameUsages([{ ...disputedUsage, heading }], names);
      assert.match(checked.issues.join(" "), /heading|printing/);
      assert.deepEqual(checked.usages, []);
      assert.deepEqual(
        checked.headings.map((n) => [n.id, n.usage]),
        [
          [englishName.id, "current"],
          [germanName.id, "current"],
          [reprintName.id, "unresolved"],
        ],
      );
    },
  );
}

test("keeps a disputed replacement open alongside a stale question in either order", () => {
  const names = reviewedHeadings();
  const pending = checkNameUsages([settledUsage], names);
  const basis = pending.issues[0].match(
    /repeat usage review ([a-f0-9]{64})/,
  )?.[1];
  const valid = { ...settledUsage, basis };
  const stale = { ...disputedUsage, id: "q-reopened" };
  for (const pair of [
    [valid, stale],
    [stale, valid],
  ]) {
    const checked = checkNameUsages(pair, names);
    assert.match(checked.issues.join(" "), /duplicate/);
    assert.deepEqual(checked.usages, []);
    assert.equal(
      checked.headings.find((n) => n.id === reprintName.id)?.usage,
      "unresolved",
    );
  }
});

test("checks notice evidence against the exact names and revision", () => {
  const names = reviewedHeadings();
  for (const [change, reason] of [
    [{ noticeRef: " " }, /noticeRef/],
    [{ ref: undefined }, /ref/],
    [{ revision: "Third printing" }, /printing and revision/],
    [{ scope: englishName.scope }, /printing and revision/],
    [{ name: germanName.id }, /variant and language/],
    [{ name: reprintName.id }, /different name/],
    [{ heading: "missing" }, /missing verified name/],
    [{ usage: "unverified" }, /usage/],
  ] as const) {
    const checked = checkNameUsages([{ ...replacement, ...change }], names);
    assert.deepEqual(checked.usages, []);
    assert.match(checked.issues.join(" "), reason);
  }
  const pending = checkNameUsages([replacement], names);
  const basis = pending.issues[0].match(
    /repeat usage review ([a-f0-9]{64})/,
  )?.[1];
  assert.ok(basis);
  const valid = { ...replacement, basis };
  const duplicate = checkNameUsages([valid, valid], names);
  assert.match(duplicate.issues[0], /duplicate/);
  assert.deepEqual(duplicate.usages, []);
});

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

const alias = {
  scope: "variant",
  id: "t-door",
  spelling: "Door Light",
  language: "en",
  concept: "c-lantern-ward",
  variant: "v-lantern-ward",
  rulesEdition: "2024",
  decision: "Simulated alias decision A1",
  evidence: "Door protection in corrected register entry 2.1",
  reason: "The short label identifies only the chosen door, not a camp.",
  ref: "Simulated review T1",
  basis: "pending",
};

function editorialWorkspace(t: TestContext, example = bilingualExample()) {
  const { sources, catalogue } = example;
  const w = workspace(t, sources, catalogue);
  const saved = w.record();
  assert.equal(saved.status, 0, saved.stderr);
  const writeTerms = (...terms: unknown[]) =>
    writeFileSync(join(w.directory, "editorial-terms.yaml"), stringify(terms));
  const reviewed = <T extends object>(term: T) => {
    writeTerms(term);
    const audit = w.check();
    blocked(audit, /repeat editorial term review/);
    const basis = audit.stderr.match(
      /repeat editorial term review ([a-f0-9]{64})/,
    )?.[1];
    assert.ok(basis);
    return { ...term, basis };
  };
  return { ...w, writeTerms, reviewed };
}

const doorProtection = {
  ...alias,
  id: "t-tuerschutz",
  language: "de",
  spelling: "Türschutz",
  decision: "Simulated German index decision A2",
  evidence: "Independent subject index for the corrected English entry 2.1",
  reason: "Describes the protected door in the 2024 option, excluding camps.",
  ref: "Simulated review T2 against the subject index",
};

function permissionWorkspace(t: TestContext) {
  const example = bilingualExample();
  const { german, catalogue } = example;
  const local = catalogue.occurrences.find(
    (o: { id: string }) => o.id === germanName.occurrence,
  );
  local.name = "Kapitel 2, erster Zauber auf Seite 12";
  german.decisions.push(
    {
      id: "no-translation",
      use: "translation",
      result: "excluded",
      reason: "Simulated private notes only",
    },
    {
      id: "no-distribution",
      use: "redistribution",
      result: "excluded",
      reason: "Simulated private notes only",
    },
  );
  const w = editorialWorkspace(t, example);
  w.writeTerms(w.reviewed(doorProtection));
  const names = () => w.check("names", germanName.variant, "de", "2024");
  const withdraw = () => {
    german.decisions.push({
      id: "withdrawn",
      use: "storage",
      supersedes: germanName.review.decision,
      result: "excluded",
      reason: "Simulated withdrawal of permission",
    });
    w.save();
  };
  return { ...w, german, names, withdraw };
}

for (const [field, value, reason] of [
  ["version", "2", /excerptApproval.version/],
  ["language", "en", /excerptApproval.language/],
  ["revision", "Second German printing", /excerptApproval.revision/],
  ["parts", [], /outside approval/],
  ["missing", undefined, /approval missing/],
] as const) {
  test("refuses German heading approval (" + field + ")", (t) => {
    const { sources, german, catalogue } = bilingualExample();
    const w = workspace(t, sources, catalogue);
    if (field === "parts") {
      const { parent, kind, locator, order, page } =
        german.inventory.entries[2];
      const entry = { parent, kind, locator, order };
      german.excerptParts.push({
        id: "paragraph",
        appliesTo: german.id,
        boundary: "clear",
        page,
        entry,
      });
      german.excerptApproval.parts = [
        { part: "paragraph", page, entry: { ...entry } },
      ];
    } else if (field === "missing") delete german.excerptApproval;
    else german.excerptApproval[field] = value;
    w.save();
    blocked(w.record(germanName), reason);
    assert.equal(existsSync(w.path), false);
    blocked(w.find(germanName.spelling), /no verified name|excerptApproval/);
  });
}

test("keeps German name permission separate from identification, translation and redistribution", (t) => {
  const w = permissionWorkspace(t);
  const before = singleName(w.names());
  assert.equal(before.origin, "editorial");
  assert.equal(before.usage, "alternative");
  assert.equal(before.evidence, doorProtection.evidence);
  assert.equal(before.reason, doorProtection.reason);
  const saved = w.record(germanName);
  assert.equal(saved.status, 0, saved.stderr);
  const report = JSON.parse(w.check().stdout).find(
    (r: { origin: string }) => r.origin === germanName.scope,
  );
  assert.equal(report.permissions.identity.result, "usable");
  assert.equal(report.permissions.storage.result, "usable");
  assert.equal(report.permissions.translation.result, "excluded");
  assert.equal(report.permissions.redistribution.result, "excluded");
  const publisher = singleName(w.find(germanName.spelling));
  assert.equal(publisher.origin, "publisher");
  assert.equal(publisher.usage, "current");
  assert.deepEqual(publisher.review, germanName.review);
  assert.match(
    publisher.credit,
    /Lantern Press, Field Guide .*First German printing.*p\. 12/,
  );
  assert.equal(
    publisher.terms.credit,
    "Cite Lantern Press, deposit copy and page",
  );
  assert.equal(publisher.terms.changes, "Mark changes separately");
  assert.equal(publisher.changes, germanName.changes);
  assert.deepEqual(JSON.parse(w.names().stdout), [publisher, before]);
});

test("withdraws a copied heading without retaining the spelling or old comparison", (t) => {
  const w = permissionWorkspace(t);
  const old = {
    ...germanName,
    review: {
      ...germanName.review,
      usageReason: "PRIVATE SENTINEL " + germanName.spelling,
    },
  };
  assert.equal(w.record(old).status, 0);
  w.withdraw();
  const reason = /guide-v1-de-wacht.*p\. 12.*storage excluded/;
  blocked(w.check(), reason);
  blocked(w.find(germanName.spelling), reason);
  assert.equal(singleName(w.names()).spelling, doorProtection.spelling);
  const removed = w.record(null, "--withdraw", germanName.id);
  assert.equal(removed.status, 0, removed.stderr);
  for (const file of [
    "glossary.json",
    "sources.yaml",
    "variants.yaml",
    "editorial-terms.yaml",
  ])
    assert.doesNotMatch(
      readFileSync(join(w.directory, file), "utf8"),
      /PRIVATE SENTINEL|Laternenwacht|comparison N2/,
    );
  assert.equal(w.check().status, 0);
  blocked(w.record(old, "--recheck"), reason);
  blocked(w.find(germanName.spelling), reason);
  const result = w.names();
  assert.match(result.stderr, reason);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /PRIVATE SENTINEL|Laternenwacht|comparison N2/,
  );
  assert.deepEqual(
    singleName(result),
    singleName(w.find(doorProtection.spelling)),
  );
  const english = w.find();
  assert.equal(singleName(english).language, "en");
  assert.equal(english.stderr, "");
  assert.equal(w.check("names", englishName.variant, "en").stderr, "");
});

test("rejects retained evidence and altered withdrawal history without echoing either", (t) => {
  const w = permissionWorkspace(t);
  assert.equal(w.record(germanName).status, 0);
  w.withdraw();
  assert.equal(w.record(null, "--withdraw", germanName.id).status, 0);
  const [original, gap] = w.read();
  for (const corrupted of [
    { ...gap, name: { ...gap.name, spelling: germanName.spelling } },
    { ...gap, printing: { ref: "PRIVATE SENTINEL" } },
    { ...gap, references: [] },
    { ...gap, name: { ...gap.name, occurrence: englishName.occurrence } },
  ]) {
    w.write([original, corrupted]);
    blocked(w.check(), /invalid withdrawn heading/);
    blocked(w.find(germanName.spelling), /invalid withdrawn heading/);
    assert.equal(singleName(w.names()).origin, "editorial");
  }
});

test("keeps a withdrawn heading out of display labels and stale usage decisions", (t) => {
  const w = permissionWorkspace(t);
  assert.equal(w.record(germanName).status, 0);
  w.withdraw();
  assert.equal(w.record(null, "--withdraw", germanName.id).status, 0);
  const local = w.catalogue.occurrences.find(
    (o: { id: string }) => o.id === germanName.occurrence,
  );
  local.name = germanName.spelling;
  w.catalogue.variants.find(
    (v: { id: string }) => v.id === germanName.variant,
  ).label = germanName.spelling;
  w.german.inventory.entries[1].label = "PRIVATE SENTINEL";
  w.save();
  for (const file of ["material-observations.yaml", "requirements.yaml"])
    copyFileSync(
      new URL("../../editorial/" + file, import.meta.url),
      join(w.directory, file),
    );
  const audit = w.check();
  assert.equal(audit.status, 0, audit.stderr);
  assert.doesNotMatch(audit.stdout, /PRIVATE SENTINEL|Laternenwacht/);
  writeFileSync(
    join(w.directory, "name-usages.yaml"),
    stringify([
      {
        ...replacement,
        name: germanName.id,
        reason: "PRIVATE SENTINEL " + germanName.spelling,
      },
    ]),
  );
  blocked(w.check(), /missing verified name/);
  blocked(w.find(germanName.spelling), /storage excluded/);
  for (const result of [
    w.names(),
    w.find(doorProtection.spelling),
    w.check("variant", germanName.variant),
    w.check("assignment", germanName.scope, germanName.item),
    w.check("identity", germanName.scope, germanName.item),
    w.check("range", germanName.scope, germanName.item),
    w.check("draft", germanName.scope, germanName.item),
    w.check("resume", germanName.scope, germanName.item),
    w.check("requirements", germanName.variant, "de"),
  ]) {
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      /PRIVATE SENTINEL|Laternenwacht/.test(result.stdout + result.stderr),
      false,
    );
  }
});

test("keeps a withdrawn heading hidden when its retained source ID is damaged", (t) => {
  const w = bilingualWorkspace(t);
  assert.equal(w.record(null, "--withdraw", germanName.id).status, 0);
  const records = w.read();
  for (const scope of ["missing", englishName.scope]) {
    records[1].name.scope = scope;
    w.write(records);
    blocked(w.check(), /invalid withdrawn heading/);
    const result = w.check("variant", germanName.variant);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.includes(germanName.spelling), false);
  }
});

test("keeps a withdrawn heading out of related choices after its printing comparison lapses", (t) => {
  const w = permissionWorkspace(t);
  assert.equal(w.record(germanName).status, 0);
  w.withdraw();
  assert.equal(w.record(null, "--withdraw", germanName.id).status, 0);
  const variant = w.catalogue.variants.find(
    (v: { id: string }) => v.id === germanName.variant,
  );
  variant.label = germanName.spelling;
  const local = w.catalogue.occurrences.find(
    (o: { id: string }) => o.id === germanName.occurrence,
  );
  local.comparison.ref = "A revised comparison of the German printing";
  w.save();
  for (const id of [germanName.variant, "v-ward-expedition"]) {
    const result = w.check("variant", id);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /repeat comparison against local evidence/);
    const { variant: selected, alternatives } = JSON.parse(result.stdout);
    const ward = [selected, ...alternatives].find(
      (v) => v.id === germanName.variant,
    );
    assert.ok(ward);
    assert.equal(ward.label, undefined);
  }
});

test("keeps a withdrawn heading out of an open assignment and its material observation", (t) => {
  const w = permissionWorkspace(t);
  assert.equal(w.record(germanName).status, 0);
  const question = {
    id: "q-german",
    scope: germanName.scope,
    item: germanName.item,
    name: germanName.spelling,
    candidates: [germanName.variant],
    locator: "PRIVATE SENTINEL",
    reason: "Recheck the German concordance",
    needed: "Confirmation for the first printing",
  };
  const { occurrences, variants, questions } = w.catalogue;
  const index = occurrences.findIndex(
    (o: { id: string }) => o.id === germanName.occurrence,
  );
  const [printing] = occurrences.splice(index, 1);
  questions.push(question);
  const variant = variants.find(
    (v: { id: string }) => v.id === germanName.variant,
  );
  variant.label = germanName.spelling;
  const records = w.read();
  records[1].question = question.id;
  w.write(records);
  copyFileSync(
    new URL("../../editorial/material-observations.yaml", import.meta.url),
    join(w.directory, "material-observations.yaml"),
  );
  w.withdraw();
  const checkQuestion = () => {
    const direct = w.check("question", question.id);
    const choice = w.check("variant", germanName.variant);
    const observation = w.check("observation", "german-lens");
    for (const result of [direct, choice, observation]) {
      assert.equal(result.status, 0, result.stderr);
      assert.equal(
        /PRIVATE SENTINEL|Laternenwacht/.test(result.stdout + result.stderr),
        false,
      );
    }
    const expected = {
      origin: germanName.scope,
      item: germanName.item,
      page: "12",
      reason: "heading unavailable",
    };
    assert.deepEqual(JSON.parse(direct.stdout), expected);
    assert.deepEqual(JSON.parse(observation.stdout).question, expected);
    assert.ok(
      JSON.parse(choice.stdout).questions.some(
        (q: { origin: string }) => q.origin === germanName.scope,
      ),
    );
  };
  checkQuestion();
  assert.equal(w.record(null, "--withdraw", germanName.id).status, 0);
  checkQuestion();
  questions.pop();
  occurrences.push(printing);
  w.german.decisions.push({
    id: "restored",
    use: "storage",
    supersedes: "withdrawn",
    result: "usable",
    termsRef: "heading-notice",
    reason: "Simulated restoration",
  });
  const approval = w.german.excerptApproval;
  approval.id = "new-approval";
  approval.ref = "Simulated new approval";
  w.save();
  const review = {
    ...germanName.review,
    decision: "restored",
    approval: approval.id,
    ref: "German comparison N8",
  };
  blocked(
    w.record({ ...germanName, review }, "--recheck"),
    /fresh assignment comparison/,
  );
});

test("keeps a withdrawn heading out of the parent chapter inventory", (t) => {
  const w = bilingualWorkspace(t);
  w.source.inventory.entries[1].label = "PRIVATE SENTINEL";
  w.source.decisions.pop();
  w.save();
  assert.equal(w.record(null, "--withdraw", englishName.id).status, 0);
  for (const result of [
    w.check(),
    w.check("parts", "guide-v1-en-chapter-two"),
  ]) {
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.includes("PRIVATE SENTINEL"), false);
  }
});

test("requires both fresh approval and fresh comparison for a restored heading", (t) => {
  const w = permissionWorkspace(t);
  assert.equal(w.record(germanName).status, 0);
  w.withdraw();
  assert.equal(w.record(null, "--withdraw", germanName.id).status, 0);
  const gap = w.read();
  w.german.decisions.push({
    id: "restored",
    use: "storage",
    supersedes: "withdrawn",
    result: "usable",
    termsRef: "heading-notice",
    reason: "New simulated permission for this heading",
  });
  const approval = w.german.excerptApproval;
  const withdrawnReference = approval.ref;
  delete w.german.excerptApproval;
  w.save();
  const review = {
    ...germanName.review,
    decision: "restored",
    ref: "German confirmation N7",
  };
  const recheck = () => w.record({ ...germanName, review }, "--recheck");
  blocked(recheck(), /approval missing/);
  blocked(w.find(germanName.spelling), /fresh approval/);
  assert.equal(singleName(w.names()).origin, "editorial");
  w.german.excerptApproval = approval;
  w.save();
  blocked(recheck(), /fresh approval/);
  approval.id = review.approval = "new-heading-approval";
  approval.ref = "  " + approval.ref.replaceAll(" ", "   ");
  w.save();
  blocked(recheck(), /fresh approval/);
  approval.ref = "Separate permission for the first heading on page 12";
  w.save();
  review.ref = germanName.review.ref.replaceAll(" ", "  ");
  blocked(recheck(), /fresh comparison/);
  blocked(w.record({ ...germanName, review }), /duplicate/);
  assert.deepEqual(w.read(), gap);
  assert.equal(singleName(w.names()).spelling, doorProtection.spelling);
  review.ref = "German confirmation N7";
  const renewed = recheck();
  assert.equal(renewed.status, 0, renewed.stderr);
  const publisher = singleName(w.find(germanName.spelling));
  assert.deepEqual(publisher.review, review);
  const alternative = singleName(w.find(doorProtection.spelling));
  assert.deepEqual(JSON.parse(w.names().stdout), [publisher, alternative]);
  blocked(recheck(), /fresh comparison/);
  assert.deepEqual(JSON.parse(w.names().stdout), [publisher, alternative]);
  assert.equal(w.check().status, 0);
  approval.ref = withdrawnReference;
  review.ref = "German comparison N9 after restoration";
  w.catalogue.occurrences.find(
    (o: { id: string }) => o.id === germanName.occurrence,
  ).name = germanName.spelling;
  w.save();
  blocked(recheck(), /fresh approval/);
  assert.equal(singleName(w.names()).origin, "editorial");
  const choice = w.check("variant", germanName.variant);
  assert.equal(choice.status, 0, choice.stderr);
  assert.equal(choice.stdout.includes(germanName.spelling), false);
});

test("editorial term adds an alternative to the same 2024 door ward", (t) => {
  const w = editorialWorkspace(t);
  w.writeTerms(w.reviewed(alias));
  const [publisher, alternative, ...others] = JSON.parse(
    w.check("names", alias.variant, "en", "2024").stdout,
  );
  assert.equal(publisher.origin, "publisher");
  assert.equal(publisher.spelling, "Lantern Ward");
  assert.deepEqual(others, []);
  assert.equal(alternative.variant, publisher.variant);
  assert.equal(alternative.origin, "editorial");
  assert.equal(alternative.usage, "alternative");
  assert.equal(alternative.reason, alias.reason);
  assert.deepEqual(JSON.parse(w.find("Door Light").stdout), [alternative]);
});

const familyTerm = {
  id: "t-family",
  scope: "concept",
  spelling: "Ward family",
  language: "en",
  concept: "c-lantern-ward",
  decision: "Simulated family label F1",
  evidence: "Shared ward concept in the option comparison",
  reason:
    "The register groups protections without choosing a door or campsite.",
  ref: "Simulated review T2",
  basis: "pending",
};

test("editorial term for a concept names neither the door nor the expedition", (t) => {
  const w = editorialWorkspace(t);
  w.writeTerms(w.reviewed(alias), w.reviewed(familyTerm));
  const byConcept = JSON.parse(
    w.check("names", familyTerm.concept, "en").stdout,
  );
  assert.deepEqual(byConcept, JSON.parse(w.find("Ward family").stdout));
  assert.equal(byConcept.length, 1);
  assert.equal(byConcept[0].target, familyTerm.concept);
  assert.equal(byConcept[0].variant, undefined);
  assert.equal(byConcept[0].reason, familyTerm.reason);
  blocked(
    w.check("names", "v-ward-expedition", "en", "2024"),
    /no verified en/,
  );
  blocked(w.check("names", alias.variant, "de"), /no verified de/);
  blocked(w.check("names", alias.variant, "en", "2014"), /no verified en/);
  assert.equal(JSON.parse(w.check("names", alias.variant).stdout).length, 2);
});

const question = {
  ...familyTerm,
  id: "t-open",
  scope: "open",
  spelling: "Ward Light",
  candidates: [alias.variant, "v-ward-expedition"],
  decision: "Simulated deferral Q1",
  reason: "The note does not identify a location.",
  needed: "Locate the annotated map.",
};

test("editorial term with unresolved target preserves the question in both directions", (t) => {
  const w = editorialWorkspace(t);
  w.writeTerms(w.reviewed(question));
  assert.equal(w.check().status, 0);
  const [open] = JSON.parse(w.find(question.spelling).stdout);
  assert.equal(open.status, "open");
  assert.equal(open.target, undefined);
  assert.deepEqual(open.candidates, question.candidates);
  assert.equal(open.reason, question.reason);
  assert.equal(open.needed, question.needed);
  const expedition = w.check("names", "v-ward-expedition", "en", "2024");
  assert.deepEqual(JSON.parse(expedition.stdout), [open]);
  assert.match(expedition.stderr, /no verified current publisher/);
});

test("editorial term decision change suspends only the alias until reviewed again", (t) => {
  const w = editorialWorkspace(t);
  const first = w.reviewed(alias);
  const family = w.reviewed(familyTerm);
  const changed = { ...first, decision: "Revised short label decision A2" };
  w.writeTerms(family, changed);
  blocked(w.check(), /repeat editorial term review/);
  blocked(w.find(alias.spelling), /no verified name/);
  assert.deepEqual(
    JSON.parse(w.check("names", alias.variant).stdout).map(
      (n: { origin: string }) => n.origin,
    ),
    ["publisher"],
  );
  assert.equal(JSON.parse(w.find(family.spelling).stdout)[0].id, family.id);
  w.writeTerms(w.reviewed({ ...changed, ref: "Fresh comparison T3" }), family);
  assert.equal(w.check().status, 0);
  assert.equal(
    JSON.parse(w.find(alias.spelling).stdout)[0].decision,
    changed.decision,
  );
});

test("editorial term retains its origin even with identical spelling", (t) => {
  const w = editorialWorkspace(t);
  w.writeTerms(w.reviewed({ ...alias, spelling: englishName.spelling }));
  assert.deepEqual(
    JSON.parse(w.find().stdout).map((n: { origin: string }) => n.origin),
    ["publisher", "editorial"],
  );
});

for (const [change, reason] of [
  [{ concept: "c-harbour-signal" }, /confirmed variant/],
  [{ rulesEdition: "2014" }, /confirmed variant/],
  [{ scope: "concept" }, /without a variant/],
  [{ language: "fr" }, /language/],
  [{ decision: "" }, /decision/],
  [{ ref: "" }, /ref/],
  [{ evidence: "" }, /evidence/],
  [
    {
      scope: "open",
      variant: undefined,
      rulesEdition: undefined,
      candidates: ["v-harbour-signal"],
      needed: "Map",
    },
    /candidates/,
  ],
  [
    {
      scope: "open",
      variant: undefined,
      rulesEdition: undefined,
      candidates: [alias.variant],
    },
    /missing evidence/,
  ],
] as const) {
  test("editorial term rejects " + JSON.stringify(change), (t) => {
    const w = editorialWorkspace(t);
    w.writeTerms({ ...alias, ...change, spelling: "PRIVATE SENTINEL" });
    blocked(w.check(), reason);
  });
}

for (const sameId of [true, false]) {
  test(
    "editorial term with duplicate " +
      (sameId ? "identity" : "association") +
      " has no winner",
    (t) => {
      const w = editorialWorkspace(t);
      const first = w.reviewed(alias);
      const second = sameId
        ? { ...first }
        : w.reviewed({ ...alias, id: "t-copy" });
      w.writeTerms(first, second);
      blocked(w.find(alias.spelling), /duplicate/);
    },
  );
}

test("editorial term keeps an open question when one candidate comparison lapses", (t) => {
  const w = editorialWorkspace(t);
  w.writeTerms(w.reviewed(question));
  const expedition = w.catalogue.occurrences.find(
    (o: { id: string }) => o.id === "o-ward-expedition",
  );
  expedition.comparison.ref = "Revised expedition comparison";
  w.save();
  const found = w.find(question.spelling);
  assert.equal(found.status, 0, found.stderr);
  const [open] = JSON.parse(found.stdout);
  assert.deepEqual(open.candidates, [alias.variant]);
  assert.equal(open.needed, question.needed);
  assert.equal(open.reason, question.reason);
  assert.deepEqual(
    JSON.parse(w.check("names", alias.variant).stdout).at(-1),
    open,
  );
  blocked(w.check("names", "v-ward-expedition"), /no verified name/);
  blocked(w.check(), /comparison|candidates/);
});
