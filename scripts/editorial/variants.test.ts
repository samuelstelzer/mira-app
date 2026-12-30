import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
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
import { originalCatalogue } from "./original-catalogue.fixture.ts";
import { checkVariants, type Selection } from "./variants.ts";

const scope = "guide-v1-en-lantern";
const variant = "v-lantern-ward";
const assignment = ["assignment", scope, "ward"];

function fixture(name: string) {
  return readFileSync(
    new URL("../../editorial/" + name + ".yaml", import.meta.url),
    "utf8",
  );
}

function workspace(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-variant-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, "editorial"));
  const save = (name: string, input: string) =>
    writeFileSync(join(cwd, "editorial", name + ".yaml"), input);
  save("sources", fixture("sources"));
  const run = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(import.meta.dirname, "check.ts"), ...args],
      { cwd, encoding: "utf8" },
    );
    return { status, stdout, stderr };
  };
  return { save, run, directory: join(cwd, "editorial") };
}

const questionId = "q-ward-third";
const third = "beacon-v1-en-ward";

test("reopens a disputed reprint without treating the only known match as support", (t) => {
  const { save, run } = workspace(t);
  const records = originalCatalogue();
  records.questions = parse(fixture("variants")).questions;
  save("variants", stringify(records));
  const audit = run();
  assert.equal(audit.status, 0, audit.stderr);
  const first = run("question", questionId);
  assert.equal(first.status, 0, first.stderr);
  const question = JSON.parse(first.stdout);
  assert.equal(question.status, "open");
  assert.deepEqual(question.candidates, [variant]);
  assert.match(question.reason, /correction or a separate alternative/);
  assert.match(question.needed, /publisher notice/);
  assert.match(question.locator, /page 40/);
  assert.deepEqual(run("question", questionId), first);
  const choice = JSON.parse(run("variant", variant).stdout);
  assert.deepEqual(choice.questions, [question]);
  assert.deepEqual(choice.alternatives, []);
  assert.equal(choice.occurrences.length, 1);
  assert.equal(run("assignment", third, "ward").status, 1);
});

test("holds the previous question until reviewed under a renewed local permission", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  const sources = parse(fixture("sources"));
  const source = sources.find((s: { id: string }) => s.id === third);
  const question = records.questions[0];
  question.reason = "PRIVATE SENTINEL";
  save("variants", stringify(records));
  source.decisions.push({
    id: "withdrawn",
    use: "identity",
    result: "excluded",
    supersedes: "record-identity",
    reason: "Withdrawn",
  });
  save("sources", stringify(sources));
  assert.equal(run("question", questionId).status, 1);
  source.terms.push({
    ...source.terms[1],
    id: "new-notice",
    restrictions: "Omit earlier timing details",
  });
  source.decisions.push({
    id: "renewed",
    use: "identity",
    result: "usable",
    termsRef: "new-notice",
    supersedes: "withdrawn",
    reason: "Limited notes",
  });
  save("sources", stringify(sources));
  const blocked = run("question", questionId);
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /permissionBasis/);
  assert.equal(run().status, 1);
  const independent = run(...assignment);
  assert.equal(independent.status, 0);
  assert.doesNotMatch(
    blocked.stdout + blocked.stderr + independent.stdout,
    /PRIVATE SENTINEL/,
  );
  question.reason = "Publisher identification still missing";
  question.permissionBasis = JSON.parse(
    run("identity", third, "ward").stdout,
  ).permissionBasis;
  save("variants", stringify(records));
  assert.equal(run().status, 0);
  assert.equal(
    JSON.parse(run("question", questionId).stdout).reason,
    question.reason,
  );
});

test("reports invalid occurrence text without coercing the submitted object", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  records.occurrences[0].name = { toString: "PRIVATE SENTINEL" };
  save("variants", stringify(records));
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /occurrences\[0\].name: expected non-empty text/);
  assert.doesNotMatch(result.stderr, /TypeError|PRIVATE SENTINEL/);
});

test("retains a supported concept while the translation target stays open", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  const [german] = records.occurrences.splice(1, 1);
  const concept = {
    id: "c-lantern-ward",
    ref: "German index, p. 12, against FG entry 2.1",
    reason: "The index identifies the ward family without naming the option.",
    basis: "pending",
  };
  records.questions.push({
    id: "q-german",
    scope: german.scope,
    permissionBasis: JSON.parse(
      run("identity", german.scope, german.item).stdout,
    ).permissionBasis,
    item: german.item,
    name: german.name,
    locator: "Page 12, second paragraph",
    candidates: [variant, "v-ward-expedition"],
    reason: "The translated target may be a tent or a door.",
    needed: "A concordance identifying the protected entrance.",
    concept,
  });
  save("variants", stringify(records));
  const pending = run();
  assert.match(pending.stderr, /questions\[1\].*concept.basis/);
  concept.basis = pending.stderr.match(/concept.basis: .*?([a-f0-9]{64})/)![1];
  save("variants", stringify(records));
  const checked = run();
  assert.equal(checked.status, 0, checked.stderr);
  const question = JSON.parse(run("question", "q-german").stdout);
  assert.deepEqual(question.concept, concept);
  assert.equal(question.status, "open");
  assert.equal(run("assignment", german.scope, german.item).status, 1);
  const other = JSON.parse(run("variant", "v-ward-expedition").stdout);
  assert.deepEqual(other.questions, [question]);
  assert.equal(other.occurrences.length, 1);
  records.occurrences[0].comparison.ref += " corrected";
  save("variants", stringify(records));
  const stale = run("question", "q-german");
  assert.match(stale.stderr, /concept.basis/);
  assert.equal(JSON.parse(stale.stdout).concept, undefined);
});

test("keeps both originals identifiable when their relationship is open", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  const open = {
    id: "q-expedition",
    reference: variant,
    subject: "v-ward-expedition",
    result: "open",
    ref: "FG p. 8 and EA p. 24",
    reason: "The hook may indicate a different family.",
    needed: "Publisher family register",
  };
  records.relationships[1] = open;
  save("variants", stringify(records));
  const audit = run();
  assert.equal(audit.status, 0, audit.stderr);
  const first = JSON.parse(run("variant", variant).stdout);
  const second = JSON.parse(run("variant", open.subject).stdout);
  assert.deepEqual(first.openRelationships, [open]);
  assert.deepEqual(second.openRelationships, [open]);
  assert.equal(second.concept, undefined);
  assert.equal(second.variant.concept, undefined);
  assert.equal(second.original, "o-ward-expedition");
  assert.deepEqual(second.alternatives, []);
  assert.equal(first.alternatives.length, 1);
  assert.equal(first.comparisons.length, 2);
});

function correctedReprint(t: TestContext) {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  const sources = parse(fixture("sources"));
  const source = sources.find((s: { id: string }) => s.id === third);
  source.evidence.push({
    id: "e3",
    kind: "erratum",
    appliesTo: third,
    ref: "Lantern Press, BM-1-EN-C errata, page 40, paragraph 2",
    contribution:
      "Restore the corrected indoor duration of FG 2.1 for this printing only.",
  });
  save("sources", stringify(sources));
  const evidence = JSON.parse(run("identity", third, "ward").stdout);
  const reprint = structuredClone(records.occurrences[2]);
  const revision = {
    ...reprint,
    id: "o-third",
    name: "Lantern Ward",
    scope: third,
    item: "ward",
    observations: {
      ...reprint.observations,
      publisherRef: "BM-1-EN-C 5.1 to FG 2.1 via E3",
    },
    printing: {
      ...reprint.printing,
      scope: third,
      fidelity: "revision",
      question: questionId,
      reason: "E3 restores the duration under the original option.",
      observed: "The third printing gives a shorter duration indoors.",
      change:
        "E3 corrects only the second paragraph on page 40 to agree with E1.",
      correction: "e3",
      localBasis: "pending",
    },
    comparison: {
      ...reprint.comparison,
      basis: evidence.basis,
      copyRef: evidence.copy.copyRef,
      ref: "Log I8, page 40 with E3 against FG 2.1 with E1",
      role: "English reprint of the 2024 door ward",
      differences: "After E3, only the presentation of the timing differs.",
      reason:
        "E3 identifies the same door spell, with matching conditions and exceptions.",
      corrections: ["e3"],
    },
  };
  const revisionIndex = records.occurrences.push(revision) - 1;
  save("variants", stringify(records));
  const audit = run();
  assert.match(audit.stderr, /beacon-v1-en-ward.*printing.localBasis/);
  revision.printing.localBasis = audit.stderr.match(
    /printing.localBasis: .*?([a-f0-9]{64})/,
  )![1];
  save("variants", stringify(records));
  return { save, run, records, sources, source, revision, revisionIndex };
}

test("resolves only the disputed printing as a revision and retains its question", (t) => {
  const { run } = correctedReprint(t);
  const audit = run();
  assert.equal(audit.status, 0, audit.stderr);
  const result = run("question", questionId);
  const question = JSON.parse(result.stdout);
  assert.equal(question.status, "resolved");
  assert.match(question.reason, /separate alternative/);
  assert.deepEqual(question.resolution, {
    occurrence: "o-third",
    variant,
    correction: "e3",
    reason: "E3 restores the duration under the original option.",
  });
  const selected = run("assignment", third, "ward");
  assert.deepEqual(run("variant", variant), selected);
  const choice = JSON.parse(selected.stdout);
  assert.deepEqual(choice.questions, [question]);
  assert.equal(choice.occurrences.length, 4);
  assert.equal(choice.alternatives.length, 2);
  assert.equal(choice.original, "o-ward-first");
  assert.equal(choice.discrepancies.length, 1);
  assert.equal(choice.revisions[0].occurrence, "o-third");
  assert.match(choice.revisions[0].change, /E3 corrects only/);
  assert.deepEqual(run("question", questionId), result);
});

for (const change of ["local evidence", "withdrawal", "reason"]) {
  test("withholds just the resolved link after a change to " + change, (t) => {
    const { save, run, sources, records, source, revision, revisionIndex } =
      correctedReprint(t);
    if (change === "withdrawal")
      source.decisions.push({
        id: "withdrawn",
        use: "identity",
        result: "excluded",
        supersedes: "record-identity",
        reason: "PRIVATE SENTINEL",
      });
    if (change === "local evidence")
      source.evidence[0].contribution = "PRIVATE SENTINEL";
    if (change === "reason") revision.printing.reason = "PRIVATE SENTINEL";
    save("sources", stringify(sources));
    save("variants", stringify(records));
    const audit = run();
    assert.equal(audit.status, 1);
    assert.match(
      audit.stderr,
      new RegExp(`occurrences\\[${revisionIndex}\\].*beacon-v1-en-ward`),
    );
    const independent = run(...assignment);
    assert.equal(independent.status, 0, independent.stderr);
    assert.doesNotMatch(
      independent.stdout + independent.stderr + audit.stderr,
      /PRIVATE SENTINEL|E3 restores/,
    );
    const choice = JSON.parse(independent.stdout);
    assert.equal(choice.occurrences.length, 3);
    assert.equal(choice.alternatives.length, 2);
    assert.deepEqual(choice.revisions, []);
    if (change === "withdrawal") {
      assert.deepEqual(choice.questions, []);
      assert.equal(run("question", questionId).status, 1);
    } else {
      assert.equal(choice.questions[0].status, "review");
      assert.equal(choice.questions[0].resolution, undefined);
    }
    assert.equal(run("assignment", third, "ward").status, 1);
  });
}

for (const [label, change, reason] of [
  ["missing evidence request", (q) => delete q.needed, /needed/],
  ["no candidates", (q) => (q.candidates = []), /candidates/],
  ["an unknown candidate", (q) => q.candidates.push("absent"), /candidates/],
  ["a repeated candidate", (q) => q.candidates.push(variant), /candidates/],
  ["a foreign item", (q) => (q.item = "wacht"), /item.*bounded/],
  ["a confirmed assignment", (q) => (q.scope = scope), /conflicts/],
  ["an asserted target", (q) => (q.variant = variant), /unexpected field/],
] as const satisfies readonly [
  string,
  (q: ReturnType<typeof parse>) => unknown,
  RegExp,
][]) {
  test("locates a question with " + label, () => {
    const records = parse(fixture("variants"));
    change(records.questions[0]);
    const { reports } = assess(parse(fixture("sources")));
    const result = checkVariants(records, reports, () => assert.fail());
    assert.match(result.findings.join("\n"), /questions\[0\]/);
    assert.match(result.findings.join("\n"), reason);
    assert.deepEqual(result.variants, []);
    assert.deepEqual(result.questions, []);
  });
}

test("rejects a foreign correction or question on the revision", (t) => {
  const { records, sources, revision, revisionIndex } = correctedReprint(t);
  const { reports } = assess(sources);
  revision.printing.correction = "e1";
  revision.printing.question = "q-other";
  const result = checkVariants(records, reports, () => assert.fail());
  assert.match(
    result.findings.join("\n"),
    new RegExp(`occurrences\\[${revisionIndex}\\].*correction.*this printing`),
  );
  assert.match(
    result.findings.join("\n"),
    new RegExp(`occurrences\\[${revisionIndex}\\].*question.*this printing`),
  );
  assert.deepEqual(result.variants, []);
});

test("rechecks the resolution after a change to the original question", (t) => {
  const { records, sources, revisionIndex } = correctedReprint(t);
  records.questions[0].reason = "The difference concerns another exception.";
  const { reports } = assess(sources);
  const result = checkVariants(records, reports, () => assert.fail());
  assert.match(
    result.withheld.join("\n"),
    new RegExp(`occurrences\\[${revisionIndex}\\].*localBasis`),
  );
  assert.equal(result.questions[0].status, "review");
});

for (const change of ["changed erratum", "withdrawn permission"]) {
  test(
    "keeps the permitted question when its only candidate loses support through " +
      change,
    (t) => {
      const { save, run } = workspace(t);
      const records = originalCatalogue();
      records.questions = parse(fixture("variants")).questions;
      save("variants", stringify(records));
      const sources = parse(fixture("sources"));
      if (change === "changed erratum")
        sources[0].evidence[0].contribution = "PRIVATE SENTINEL";
      else
        sources[0].decisions.push({
          id: "withdrawn",
          use: "identity",
          result: "excluded",
          supersedes: "identify-spell",
          reason: "PRIVATE SENTINEL",
        });
      save("sources", stringify(sources));
      const result = run("question", questionId);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(JSON.parse(result.stdout), {
        ...records.questions[0],
        status: "open",
      });
      assert.match(result.stderr, /guide-v1-en-lantern/);
      assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE SENTINEL/);
      assert.equal(run(...assignment).status, 1);
      assert.equal(run("variant", variant).status, 1);
      assert.equal(run("assignment", third, "ward").status, 1);
      assert.equal(run().status, 1);
    },
  );
}

test("reopens exactly two related alternatives alongside the corrected original", (t) => {
  const { save, run } = workspace(t);
  save("variants", fixture("variants"));
  const result = run("variant", variant);
  assert.equal(result.status, 0, result.stderr);
  const choice = JSON.parse(result.stdout);
  assert.equal(choice.variant.id, variant);
  assert.equal(choice.concept.id, "c-lantern-ward");
  assert.deepEqual(choice.occurrences[0].comparison.corrections, ["e1"]);
  assert.deepEqual(choice.alternatives, [
    {
      id: "v-ward-expedition",
      label: "Lantern Ward (Expedition)",
      rulesEdition: "2024",
      publication: "Expedition Almanac",
    },
    {
      id: "v-ward-legacy",
      label: "Lantern Ward",
      rulesEdition: "2014",
      publication: "Threshold Handbook",
    },
  ]);
  assert.deepEqual(run(...assignment), result);
  const expedition = JSON.parse(run("variant", "v-ward-expedition").stdout);
  assert.match(
    expedition.occurrences[0].observations.requirements,
    /brass hook/,
  );
  assert.deepEqual(
    expedition.alternatives.map((a: { id: string }) => a.id),
    [variant, "v-ward-legacy"],
  );
});

test("keeps a namesake separate with the evidence for and against grouping", (t) => {
  const { save, run } = workspace(t);
  save("variants", fixture("variants"));
  const other = run("assignment", "harbour-v1-en-signal", "signal");
  assert.equal(other.status, 0, other.stderr);
  const choice = JSON.parse(other.stdout);
  assert.equal(choice.concept.id, "c-harbour-signal");
  assert.equal(choice.variant.label, "Lantern Ward");
  assert.equal(choice.variant.rulesEdition, "2024");
  assert.equal(choice.occurrences[0].evidence.copy.issuer, "Tide Press");
  assert.deepEqual(choice.alternatives, []);
  assert.equal(choice.comparisons.length, 1);
  const [comparison] = choice.comparisons;
  assert.equal(comparison.result, "separate");
  assert.match(comparison.reason, /Tide Press/);
  assert.match(comparison.differences, /vessel/);
  assert.match(comparison.counterevidence, /lantern/);
  const original = JSON.parse(run(...assignment).stdout);
  assert.deepEqual(
    original.comparisons.find(
      (c: { result: string }) => c.result === "separate",
    ),
    comparison,
  );
});

test("preserves every choice and its local names through renaming and reordering", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  save("variants", fixture("variants"));
  const before = records.variants.map(({ id }: { id: string }) => {
    const result = run("variant", id);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  });
  const label = "Ward of the Door";
  records.variants[0].label = label;
  for (const list of Object.values(records) as unknown[][]) list.reverse();
  save("variants", stringify(records));
  save("sources", stringify(parse(fixture("sources")).reverse()));
  for (const expected of before) {
    if (expected.variant.id === variant) expected.variant.label = label;
    for (const option of expected.alternatives)
      if (option.id === variant) option.label = label;
    const result = run("variant", expected.variant.id);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), expected);
  }
});

test("withholds only the expedition option after withdrawal of its identity permission", (t) => {
  const { save, run } = workspace(t);
  const sources = parse(fixture("sources"));
  const source = sources.find(
    (s: { id: string }) => s.id === "expedition-v1-en-ward",
  );
  source.decisions.push({
    id: "withdrawn",
    use: "identity",
    result: "excluded",
    supersedes: "record-identity",
    reason: "PRIVATE SENTINEL",
  });
  save("sources", stringify(sources));
  save("variants", fixture("variants"));
  const result = run("variant", variant);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /expedition-v1-en-ward.*permission excluded/);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /PRIVATE SENTINEL|brass hook|Almanac/,
  );
  const choice = JSON.parse(result.stdout);
  assert.deepEqual(
    choice.alternatives.map((a: { id: string }) => a.id),
    ["v-ward-legacy"],
  );
  assert.equal(choice.occurrences.length, 3);
  assert.equal(choice.comparisons.length, 2);
  assert.equal(run("variant", "v-ward-expedition").status, 1);
  assert.equal(run().status, 1);
});

test("locates an incomplete comparison on the original side of a relationship", () => {
  const sources = parse(fixture("sources"));
  const source = sources.find(
    (s: { id: string }) => s.id === "harbour-v1-en-signal",
  );
  delete source.inventory.comparison;
  const { reports, findings } = assess(sources);
  assert.deepEqual(findings, []);
  const result = checkVariants(parse(fixture("variants")), reports, () =>
    assert.fail(),
  );
  assert.deepEqual(result.findings, []);
  assert.match(
    result.withheld.join("\n"),
    /relationships\[2\].*harbour-v1-en-signal.*inventory comparison/,
  );
  const choice = result.variants.find((s) => s.variant.id === variant)!;
  assert.equal(choice.alternatives.length, 2);
  assert.equal(choice.comparisons.length, 2);
});

test("withholds a stale comparison but retains the independently identified spell", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  records.occurrences[4].observations.requirements += " Revised.";
  save("variants", stringify(records));
  const audit = run();
  assert.equal(audit.status, 1);
  const basis = audit.stderr.match(
    /relationships\[1\].basis: .*?([a-f0-9]{64})/,
  );
  assert.ok(basis);
  const standalone = JSON.parse(run("variant", "v-ward-expedition").stdout);
  assert.equal(standalone.original, "o-ward-expedition");
  assert.equal(standalone.concept, undefined);
  assert.equal(standalone.variant.concept, undefined);
  assert.deepEqual(standalone.alternatives, []);
  const independent = JSON.parse(run(...assignment).stdout);
  assert.equal(independent.alternatives.length, 1);
  assert.equal(independent.comparisons.length, 2);
  records.relationships[1].basis = basis[1];
  save("variants", stringify(records));
  assert.equal(run().status, 0);
  assert.equal(JSON.parse(run(...assignment).stdout).alternatives.length, 2);
});

for (const [label, change, reason] of [
  [
    "no membership evidence",
    (v) => v.relationships.shift(),
    /variants\[1\].concept.*missing alternative/,
  ],
  [
    "unknown subject",
    (v) => (v.relationships[0].subject = "missing"),
    /relationships\[0\].*distinct known/,
  ],
  [
    "self comparison",
    (v) => (v.relationships[0].subject = variant),
    /relationships\[0\].*distinct known/,
  ],
  [
    "wrong reference",
    (v) => (v.concepts[0].reference = "v-harbour-signal"),
    /concepts\[0\].reference/,
  ],
  [
    "repeated pair",
    (v) => v.relationships.splice(1, 0, { ...v.relationships[0], id: "again" }),
    /relationships\[1\].*duplicate comparison/,
  ],
  [
    "unrelated alternative",
    (v) => (v.relationships[2].result = "alternative"),
    /relationships\[2\].result.*separate/,
  ],
  [
    "unjustified separation",
    (v) => delete v.relationships[2].counterevidence,
    /relationships\[2\].counterevidence/,
  ],
  [
    "missing differences",
    (v) => delete v.relationships[0].differences,
    /relationships\[0\].differences/,
  ],
  [
    "contradictory separation",
    (v) => (v.relationships[1].result = "separate"),
    /relationships\[1\].result.*alternative/,
  ],
] as const satisfies readonly [
  string,
  (data: ReturnType<typeof parse>) => unknown,
  RegExp,
][]) {
  test("rejects an option comparison with " + label, () => {
    const records = parse(fixture("variants"));
    change(records);
    const { reports } = assess(parse(fixture("sources")));
    const invalid = checkVariants(records, reports, () => assert.fail());
    assert.match(invalid.findings.join("\n"), reason);
    assert.deepEqual(invalid.variants, []);
  });
}

test("reopens three printings as one choice from each locator in either order", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  save("variants", fixture("variants"));
  const result = run("variant", variant);
  assert.equal(result.status, 0, result.stderr);
  const { occurrences }: Selection = JSON.parse(result.stdout);
  assert.deepEqual(
    occurrences.map(({ id, name, evidence: e }) => [
      id,
      name,
      e.copy.language,
      e.copy.publication,
      e.item.id,
      e.item.page,
    ]),
    [
      ["o-ward-first", "Lantern Ward", "en", "Field Guide", "ward", "8"],
      ["o-ward-german", "Laternenwacht", "de", "Field Guide", "wacht", "12"],
      ["o-ward-reprint", "Beacon Guard", "en", "Beacon Manual", "guard", "40"],
    ],
  );
  const sources = parse(fixture("sources"));
  assert.equal(
    sources.find((s: { id: string }) => s.id === "beacon-v1-en-guard").captures
      .length,
    2,
  );
  records.occurrences.reverse();
  save("variants", stringify(records));
  save("sources", stringify(sources.reverse()));
  for (const occurrence of records.occurrences)
    if (occurrence.variant === variant)
      assert.deepEqual(
        run("assignment", occurrence.scope, occurrence.item),
        result,
      );
});

test("keeps the earlier observation and the governing correction at both locators", (t) => {
  const { save, run, directory } = workspace(t);
  save("variants", fixture("variants"));
  mkdirSync(join(directory, "durations"));
  const file = "durations/" + variant + ".json";
  writeFileSync(
    join(directory, file),
    readFileSync(new URL("../../editorial/" + file, import.meta.url)),
  );
  const fromGerman = run("assignment", "guide-v1-de-wacht", "wacht");
  assert.equal(fromGerman.status, 0, fromGerman.stderr);
  assert.deepEqual(run(...assignment), fromGerman);
  const choice = JSON.parse(fromGerman.stdout);
  assert.equal(choice.original, "o-ward-first");
  const [discrepancy] = choice.discrepancies;
  assert.equal(discrepancy.occurrence, "o-ward-german");
  assert.equal(discrepancy.correction, "e1");
  assert.match(discrepancy.observed, /two rounds/);
  assert.match(discrepancy.change, /duration/);
  const [original, german, reprint] = choice.occurrences;
  assert.equal(german.printing.fidelity, "earlier");
  assert.equal(reprint.printing.fidelity, "matches");
  assert.deepEqual(german.comparison.corrections, []);
  assert.deepEqual(reprint.comparison.corrections, []);
  const checked = run("duration", choice.variant.id);
  assert.equal(checked.status, 0, checked.stderr);
  const corrected = JSON.parse(checked.stdout);
  assert.equal(corrected.review.occurrence, original.id);
  assert.equal(corrected.review.correction, discrepancy.correction);
  assert.equal(corrected.fact.amount, 3);
  assert.equal(corrected.evidence.row.page, "9");
  assert.equal(fromGerman.stdout.match(/two rounds/g)?.length, 1);
});

for (const [label, change, reason] of [
  [
    "wrong language's inventory",
    (v) => (v.occurrences[1].item = "ward"),
    /item.*bounded spell/,
  ],
  [
    "missing comparison",
    (v) => delete v.occurrences[1].comparison,
    /comparison: expected/,
  ],
  [
    "missing publisher reference",
    (v) => delete v.occurrences[1].observations.publisherRef,
    /publisherRef/,
  ],
  [
    "unchecked exception",
    (v) => delete v.occurrences[0].observations.exceptions,
    /exceptions/,
  ],
  [
    "later printing as correction",
    (v) => (v.occurrences[1].printing.correction = "o-ward-reprint"),
    /correction/,
  ],
  [
    "erratum applied to reprint",
    (v) => (v.occurrences[2].comparison.corrections = ["e1"]),
    /applicable errata/,
  ],
  [
    "uncited fidelity",
    (v) => delete v.occurrences[1].printing.reason,
    /printing.reason/,
  ],
  [
    "different original",
    (v) => (v.occurrences[2].printing.original = "o-ward-german"),
    /printing.original/,
  ],
  [
    "fidelity copied to a foreign printing",
    (v) => (v.occurrences[2].printing = v.occurrences[1].printing),
    /printing.scope/,
  ],
  ["translation alone", (v) => v.occurrences.splice(0, 1), /English original/],
] as const satisfies readonly [
  string,
  (data: ReturnType<typeof parse>) => unknown,
  RegExp,
][]) {
  test("rejects a printing comparison with " + label, () => {
    const records = parse(fixture("variants"));
    change(records);
    const { reports } = assess(parse(fixture("sources")));
    const invalid = checkVariants(records, reports, () => assert.fail());
    assert.match(invalid.findings.join("\n"), reason);
    assert.doesNotMatch(invalid.findings.join("\n"), /PRIVATE SENTINEL/);
    assert.deepEqual(invalid.variants, []);
  });
}

test("rechecks the local publisher reference before restoring the discrepancy", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  const german = records.occurrences[1];
  german.observations.publisherRef = "PRIVATE SENTINEL";
  save("variants", stringify(records));
  const audit = run();
  assert.equal(audit.status, 1);
  assert.doesNotMatch(audit.stderr, /PRIVATE SENTINEL/);
  const current = run(...assignment);
  assert.equal(current.status, 0, current.stderr);
  assert.deepEqual(JSON.parse(current.stdout).discrepancies, []);
  assert.doesNotMatch(current.stdout, /PRIVATE SENTINEL/);
  const basis = audit.stderr.match(/printing.localBasis: .*?([a-f0-9]{64})/);
  assert.ok(basis);
  german.printing.localBasis = basis[1];
  save("variants", stringify(records));
  assert.equal(run().status, 0);
  assert.equal(JSON.parse(run(...assignment).stdout).discrepancies.length, 1);
});

test("keeps a revised original available while dependent comparisons await rechecking", (t) => {
  const { save, run } = workspace(t);
  const records = parse(fixture("variants"));
  records.occurrences[0].comparison.meaning += " Checked again.";
  save("variants", stringify(records));
  const audit = run();
  assert.equal(audit.status, 1);
  assert.match(audit.stderr, /originalBasis/);
  const result = run(...assignment);
  assert.equal(result.status, 0, result.stderr);
  const original = JSON.parse(result.stdout);
  assert.equal(original.occurrences.length, 1);
  assert.deepEqual(original.alternatives, []);
  assert.deepEqual(original.comparisons, []);
  assert.deepEqual(original.discrepancies, []);
  records.occurrences[1].printing.originalBasis = original.originalBasis;
  save("variants", stringify(records));
  const renewed = run("variant", variant);
  assert.equal(JSON.parse(renewed.stdout).occurrences.length, 2);
  assert.match(renewed.stderr, /beacon-v1-en-guard.*originalBasis/);
});

test("withholds the translation after losing the local inventory comparison", (t) => {
  const { save, run } = workspace(t);
  const sources = parse(fixture("sources"));
  delete sources.find((s: { id: string }) => s.id === "guide-v1-de-wacht")
    .inventory.comparison;
  save("sources", stringify(sources));
  save("variants", fixture("variants"));
  const result = run(...assignment);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /guide-v1-de-wacht.*inventory comparison/);
  assert.equal(JSON.parse(result.stdout).occurrences.length, 2);
});

for (const part of ["duration paragraph", "heading", "new erratum"]) {
  test(
    "isolates a stale German comparison after a change to the " + part,
    (t) => {
      const { save, run } = workspace(t);
      const sources = parse(fixture("sources"));
      const german = sources.find(
        (s: { id: string }) => s.id === "guide-v1-de-wacht",
      );
      if (part === "new erratum") {
        german.evidence.push({
          id: "e2",
          kind: "erratum",
          appliesTo: german.id,
          ref: "Simulated E2, page 12",
          contribution: "PRIVATE SENTINEL",
        });
      } else {
        const review = german.inventory.comparison;
        review.result = "open";
        review.examined.splice(part === "heading" ? 1 : -1, 1);
        review.gaps = [
          {
            part: part === "heading" ? "heading" : "position",
            status: "restricted",
            locator: "p. 12",
            reason: "PRIVATE SENTINEL",
          },
        ];
      }
      save("sources", stringify(sources));
      save("variants", fixture("variants"));
      const audit = run();
      assert.equal(audit.status, 1);
      assert.match(audit.stderr, /guide-v1-de-wacht/);
      const independent = run(...assignment);
      assert.equal(independent.status, 0, independent.stderr);
      assert.doesNotMatch(
        independent.stdout + independent.stderr,
        /PRIVATE SENTINEL|two rounds|Laternenwacht/,
      );
      assert.equal(JSON.parse(independent.stdout).occurrences.length, 2);
      assert.equal(run("assignment", german.id, "wacht").status, 1);
    },
  );
}

test("withdraws only the unsupported printing and reports it without its contents", (t) => {
  const { save, run } = workspace(t);
  const sources = parse(fixture("sources"));
  const german = sources.find(
    (s: { id: string }) => s.id === "guide-v1-de-wacht",
  );
  german.decisions.push({
    id: "withdrawn",
    use: "identity",
    result: "excluded",
    supersedes: "record-identity",
    reason: "PRIVATE SENTINEL",
  });
  save("variants", fixture("variants"));
  save("sources", stringify(sources));
  const original = run(...assignment);
  assert.equal(original.status, 0, original.stderr);
  assert.deepEqual(run("variant", variant), original);
  assert.deepEqual(
    JSON.parse(original.stdout).occurrences.map((o: { id: string }) => o.id),
    ["o-ward-first", "o-ward-reprint"],
  );
  assert.deepEqual(JSON.parse(original.stdout).discrepancies, []);
  for (const result of [run(), run("assignment", german.id, "wacht")]) {
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(
      result.stderr,
      /guide-v1-de-wacht.*identity permission excluded/,
    );
  }
  assert.doesNotMatch(
    original.stdout + original.stderr,
    /PRIVATE SENTINEL|Laternenwacht|two rounds/,
  );
  german.decisions.push({
    ...german.decisions.find((d: { id: string }) => d.id === "record-identity"),
    id: "reinstated",
    supersedes: "withdrawn",
  });
  save("sources", stringify(sources));
  const stale = run(...assignment);
  assert.equal(stale.status, 0, stale.stderr);
  assert.match(stale.stderr, /comparison.decision/);
  assert.equal(JSON.parse(stale.stdout).occurrences.length, 2);
  save("sources", fixture("sources"));
  assert.equal(JSON.parse(run(...assignment).stdout).occurrences.length, 3);
});

test("blocks both printings when the English comparison loses permission", (t) => {
  const { save, run } = workspace(t);
  const sources = parse(fixture("sources"));
  sources[0].decisions = sources[0].decisions.filter(
    (decision: { use: string }) => decision.use !== "identity",
  );
  save("variants", fixture("variants"));
  save("sources", stringify(sources));
  const german = run("assignment", "guide-v1-de-wacht", "wacht");
  assert.equal(german.status, 1);
  assert.match(german.stderr, /guide-v1-en-lantern.*identity permission open/);
  assert.equal(german.stdout, "");
});

test("reopens one corrected original from its inventory item and variant", (t) => {
  const { save, run } = workspace(t);
  save("variants", stringify(originalCatalogue()));
  const first = run(...assignment);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(run("variant", variant), first);
  const result = JSON.parse(first.stdout);
  assert.equal(result.concept.id, "c-lantern-ward");
  assert.equal(result.variant.id, variant);
  assert.equal(result.variant.rulesEdition, "2024");
  assert.equal(result.occurrences.length, 1);
  const [{ id, evidence, comparison }] = result.occurrences;
  assert.equal(id, "o-ward-first");
  assert.equal(evidence.origin, scope);
  assert.equal(evidence.chapter.locator, "Chapter 2");
  assert.equal(evidence.item.id, "ward");
  assert.equal(evidence.item.page, "8");
  assert.equal(evidence.item.pageTo, "9");
  assert.equal(evidence.item.endBefore, "Next spell on page 9");
  assert.equal(evidence.copy.revision, "First printing");
  assert.equal(evidence.source.published, "2025-03-14");
  assert.deepEqual(comparison.corrections, ["e1"]);
  assert.equal(evidence.correctionLocations[0].entry.kind, "table");
  assert.equal(evidence.correctionLocations[0].page, "9");
  assert.match(comparison.reason, /same spell/);
  assert.match(comparison.meaning, /rain/i);
  assert.equal(run().status, 0);
  assert.deepEqual(run(...assignment), first);
});

test("preserves identities and locations across renamed labels and reordered records", (t) => {
  const { save, run } = workspace(t);
  const records = originalCatalogue();
  const sources = parse(fixture("sources"));
  const spell = sources[0];
  records.variants[0].label = "Ward, Lantern";
  spell.inventory.entries[1].label = "First option";
  spell.inventory.entries.reverse();
  spell.evidence.reverse();
  spell.excerptParts.reverse();
  save("sources", stringify(sources.reverse()));
  save("variants", stringify(records));
  const result = run("variant", variant);
  assert.equal(result.status, 0, result.stderr);
  const reopened = JSON.parse(result.stdout);
  assert.equal(reopened.variant.label, "Ward, Lantern");
  assert.equal(reopened.occurrences.length, 1);
  assert.equal(
    reopened.occurrences[0].evidence.item.locator,
    "First spell in left column",
  );
  assert.deepEqual(run(...assignment), result);
  for (const item of ["scaling", "light", "beacon"]) {
    const failure = run("assignment", scope, item);
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, "");
  }
});

test("locates conflicting variants even with a second occurrence ID and reopens after repair", (t) => {
  const { save, run } = workspace(t);
  const records = originalCatalogue();
  records.variants.push({ ...records.variants[0], id: "second" });
  records.occurrences.push({
    ...structuredClone(records.occurrences[0]),
    id: "duplicate",
    variant: "second",
  });
  save("variants", stringify(records));
  const failure = run();
  assert.equal(failure.status, 1);
  assert.equal(failure.stdout, "");
  assert.match(failure.stderr, /occurrences\[1\].*conflict.*occurrences\[0\]/);
  assert.deepEqual(run(...assignment), failure);
  save("variants", stringify(originalCatalogue()));
  assert.equal(JSON.parse(run(...assignment).stdout).occurrences.length, 1);
});

test("withholds the saved link after a changed correction and locates the comparison without exposing text", (t) => {
  const { save, run } = workspace(t);
  const sources = parse(fixture("sources"));
  sources[0].evidence[0].contribution = "PRIVATE SENTINEL";
  save("variants", stringify(originalCatalogue()));
  save("sources", stringify(sources));
  const failure = run("variant", variant);
  assert.equal(failure.status, 1);
  assert.equal(failure.stdout, "");
  assert.match(
    failure.stderr,
    /variants.yaml:occurrences\[0\].*guide-v1-en-lantern.*comparison.basis/,
  );
  assert.doesNotMatch(failure.stderr, /PRIVATE SENTINEL/);
  assert.deepEqual(run(), failure);
  save("sources", fixture("sources"));
  assert.equal(run("variant", variant).status, 0);
});

for (const [label, mutate, reason] of [
  ["missing identity", (v) => delete v.concepts[0].id, /concepts\[0\].id/],
  [
    "duplicate identity",
    (v) => v.variants.push({ ...v.variants[0] }),
    /variants\[1\].id: duplicate/,
  ],
  [
    "broken concept",
    (v) => (v.variants[0].concept = "missing"),
    /variants\[0\].concept/,
  ],
  [
    "broken variant",
    (v) => (v.occurrences[0].variant = "missing"),
    /occurrences\[0\].variant/,
  ],
  [
    "incompatible kind",
    (v) => (v.variants[0].kind = "item"),
    /variants\[0\].kind/,
  ],
  [
    "different edition",
    (v) => (v.variants[0].rulesEdition = "2014"),
    /occurrences\[0\].*different rules edition/,
  ],
  [
    "foreign scope",
    (v) => (v.occurrences[0].scope = "guide-v1-de-lantern"),
    /occurrences\[0\].scope/,
  ],
  [
    "dependent part",
    (v) => (v.occurrences[0].item = "scaling"),
    /expected the bounded spell/,
  ],
  [
    "missing comparison",
    (v) => delete v.occurrences[0].comparison,
    /comparison: expected a record/,
  ],
  [
    "missing finding",
    (v) => delete v.occurrences[0].comparison.meaning,
    /comparison.meaning/,
  ],
  [
    "missing explanation",
    (v) => delete v.occurrences[0].comparison.reason,
    /comparison.reason/,
  ],
  [
    "uncorrected original",
    (v) => (v.occurrences[0].comparison.corrections = []),
    /comparison.corrections/,
  ],
  [
    "different printing",
    (v) => (v.occurrences[0].comparison.copyRef = "copy 18"),
    /comparison.copyRef/,
  ],
  [
    "unverified text",
    (v) => (v.occurrences[0].comparison.wordingRef = "draft"),
    /verified wording/,
  ],
  [
    "inventory alone",
    (v) => (v.occurrences[0].comparison.decision = "record-structure"),
    /comparison.decision/,
  ],
] as const satisfies readonly [
  string,
  (data: ReturnType<typeof parse>) => unknown,
  RegExp,
][]) {
  test("locates " + label + " and accepts the repaired assignment", () => {
    const { reports } = assess(parse(fixture("sources")));
    const saved = () => ({ drafts: [], reviews: new Map(), findings: [] });
    const input = originalCatalogue();
    const broken = structuredClone(input);
    mutate(broken);
    const invalid = checkVariants(broken, reports, saved);
    assert.deepEqual(invalid.variants, []);
    assert.match(invalid.findings.join("\n"), reason);
    const repaired = checkVariants(input, reports, saved);
    assert.deepEqual(repaired.findings, []);
    assert.equal(repaired.variants.length, 1);
    assert.equal(repaired.variants[0].occurrences.length, 1);
  });
}

test("requires a current identity permission independently of inventory and storage", (t) => {
  const { run, save } = workspace(t);
  save("variants", stringify(originalCatalogue()));
  const [source] = parse(fixture("sources"));
  const decision = source.decisions.find(
    (entry: { use: string }) => entry.use === "identity",
  );
  source.decisions = source.decisions.filter(
    (entry: unknown) => entry !== decision,
  );
  assert.equal(decision.id, "identify-spell");
  save("sources", stringify([source]));
  assert.match(run(...assignment).stderr, /identity permission open/);
  source.decisions.push(decision, {
    id: "withdrawn",
    use: "identity",
    supersedes: decision.id,
    result: "excluded",
    reason: "Withdrawn",
  });
  save("sources", stringify([source]));
  assert.equal(run("inventory", scope).status, 0);
  const withheld = run("variant", variant);
  assert.match(withheld.stderr, /identity permission excluded/);
  assert.equal(withheld.stdout, "");
  source.decisions.push({
    ...decision,
    id: "renewed",
    supersedes: "withdrawn",
  });
  save("sources", stringify([source]));
  assert.match(run(...assignment).stderr, /comparison.decision/);
});

for (const part of ["start", "ward", "position", "end"]) {
  test(
    "withholds the previous assignment for an ambiguous boundary at " + part,
    () => {
      const [source] = parse(fixture("sources"));
      const review = source.inventory.comparison;
      review.result = "open";
      if (part === "position") review.examined.splice(1, 1);
      review.gaps = [
        {
          part,
          status: "ambiguous",
          locator: "p. 8–9",
          reason: "Uncertain boundary",
        },
      ];
      const { reports, findings } = assess([source]);
      assert.deepEqual(findings, []);
      const result = checkVariants(originalCatalogue(), reports, () =>
        assert.fail(),
      );
      assert.match(result.findings.join("\n"), /unresolved inventory/);
      assert.deepEqual(result.variants, []);
    },
  );
}

for (const kind of ["row", "footnote"]) {
  test("rejects a correction with a mismatched " + kind + " cell", (t) => {
    const { run, save } = workspace(t);
    const [source] = parse(fixture("sources"));
    const { page, id, ...entry } = source.inventory.entries.find(
      (part: { kind: string }) => part.kind === kind,
    );
    delete source.excerptParts[2].correction;
    const part = source.excerptParts[3];
    part.correction = "e1";
    part.entry = entry;
    part.page = page;
    save("sources", stringify([source]));
    assert.equal(run("identity", scope, "ward").status, 0);
    entry[kind === "row" ? "cell" : "qualifies"] = "r9c9";
    save("sources", stringify([source]));
    const result = run("identity", scope, "ward");
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /correction outside inventory position/);
  });
}

for (const part of ["progression", "position", "scaling"]) {
  test(
    "checks the correction against an open inventory gap at " + part,
    (t) => {
      const { run, save } = workspace(t);
      const [source] = parse(fixture("sources"));
      const review = source.inventory.comparison;
      review.result = "open";
      review.gaps = [
        {
          part,
          status: "ambiguous",
          locator: "p. 9",
          reason: "Check location",
        },
      ];
      if (part === "position") review.examined.splice(4, 1);
      if (part === "scaling") review.examined.splice(3, 1);
      save("sources", stringify([source]));
      const result = run("identity", scope, "ward");
      if (part === "scaling") assert.equal(result.status, 0, result.stderr);
      else {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /unresolved inventory correction/);
      }
    },
  );
}

test("rejects a correction target outside the inventory even before assigning a variant", (t) => {
  const { run, save } = workspace(t);
  const [source] = parse(fixture("sources"));
  source.excerptParts[2].entry.locator = "PRIVATE SENTINEL";
  save("sources", stringify([source]));
  const result = run("identity", scope, "ward");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /correction outside inventory position/);
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL/);
});

test("requires a fresh comparison after moving an erratum to another position", () => {
  const [source] = parse(fixture("sources"));
  delete source.excerptParts[2].correction;
  source.excerptParts[0].correction = "e1";
  const { reports, findings } = assess([source]);
  assert.deepEqual(findings, []);
  const result = checkVariants(originalCatalogue(), reports, () =>
    assert.fail(),
  );
  assert.match(result.findings.join("\n"), /comparison.basis/);
  assert.deepEqual(result.variants, []);
});

test("locates unreadable draft files when a comparison cites wording", (t) => {
  const { save, run, directory } = workspace(t);
  const records = originalCatalogue();
  records.occurrences[0].comparison.wordingRef = "W1";
  save("variants", stringify(records));
  mkdirSync(join(directory, "drafts"));
  writeFileSync(
    join(directory, "drafts", scope + ".opening.json"),
    "PRIVATE SENTINEL",
  );
  for (const failure of [run(), run(...assignment)]) {
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, "");
    assert.match(
      failure.stderr,
      /editorial\/drafts.*guide-v1-en-lantern.opening.json: cannot read draft JSON/,
    );
    assert.doesNotMatch(failure.stderr, /PRIVATE SENTINEL/);
  }
});
