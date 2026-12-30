import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const en = "guide-v1-en-lantern";
const de = "guide-v1-de-wacht";
const splitEn = "guide-split-en";
const splitDe = "guide-split-de";
const timingEn = "guide-timing-en";
const timingDe = "guide-timing-de";
const revisedDe = "guide-v1-de-revised";

function withdraw(t: TestContext, origin = de, use = "alignment-facts") {
  const w = workspace(t);
  const sources = w.load("sources");
  const source = sources.find((s: Saved) => s.id === origin);
  const previous = source.decisions.find((d: Saved) => d.use === use);
  source.decisions.push({
    id: "withdrawn",
    use,
    result: "excluded",
    supersedes: previous.id,
    reason: "PRIVATE DECISION DETAIL",
  });
  w.save(sources, "sources");
  return { ...w, sources, source, previous };
}

test("treats every German order alike after locator withdrawal", (t) => {
  const w = withdraw(t, splitDe, "alignment-locators");
  const unknown = w.check("alignment", splitDe, "wacht", "5");
  assert.equal(unknown.status, 1);
  for (const order of ["1", "2", "3", "4"]) {
    const read = w.check("alignment", splitDe, "wacht", order);
    assert.equal(read.status, unknown.status);
    assert.equal(read.stdout, unknown.stdout);
    assert.equal(read.stderr, unknown.stderr);
  }
  const english = w.check("alignment", splitEn, "ward", "2");
  assert.equal(english.status, 0, english.stderr);
  assert.match(
    JSON.parse(english.stdout).original.parts[0].observation,
    /extra door/,
  );
});

for (const key of ["id", "translationItem", "originalItem"]) {
  test("rejects unsafe concordance " + key + " without echoing it", (t) => {
    const w = withdraw(t, de, "alignment-locators");
    const [entry] = w.load().concordances;
    delete entry.ref;
    entry[key] = "PRIVATE ENTRY";
    w.save({ concordances: [entry], pairs: [] });
    for (const result of [w.check(), w.check("alignment-range", en, "ward")]) {
      assert.equal(result.status, 1);
      assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE/);
      assert.match(result.stderr, /concordances\[0\]/);
    }
  });
}

test("does not echo an unknown item from a restricted concordance", (t) => {
  const w = withdraw(t, de, "alignment-locators");
  const [entry] = w.load().concordances;
  entry.translationItem = "private-entry";
  w.save({ concordances: [entry], pairs: [] });
  const result = w.check("alignment-range", en, "ward");
  assert.doesNotMatch(result.stdout + result.stderr, /private-entry/);
});

test("uses indexed diagnostics for restricted findings and disputes", (t) => {
  for (const scope of [timingDe, revisedDe]) {
    const w = withdraw(t, scope);
    for (const result of [
      w.check(),
      w.check(
        "alignment-range",
        scope,
        scope === timingDe ? "wacht" : "wacht-revised",
      ),
    ]) {
      assert.doesNotMatch(
        result.stdout + result.stderr,
        /watchkeeper-example|indoor-restriction|scaling-original|ward-revised-scaling/,
      );
      assert.match(result.stderr, /\.decisions.facts/);
    }
  }
});

test("checks stored concordance evidence without comparisons", (t) => {
  const w = withdraw(t, de, "alignment-evidence");
  const { concordances, pairs } = w.load();
  const { id, concordance, original, translation } = pairs[0];
  for (const side of [original, translation]) delete side.decisions.evidence;
  concordances[0].ref = "PRIVATE EVIDENCE";
  w.save({
    concordances: [concordances[0]],
    pairs: [],
    observations: [{ id, concordance, original, translation }],
  });
  const audit = w.check();
  assert.equal(audit.status, 1);
  assert.match(audit.stderr, /concordances\[0\].*alignment-evidence/);
  assert.doesNotMatch(audit.stderr, /PRIVATE/);
  assert.equal(w.pair().status, 0);
});

for (const use of [
  "alignment-facts",
  "alignment-locators",
  "alignment-evidence",
]) {
  test("checks standalone duration corrections after excluding " + use, (t) => {
    const w = withdraw(t, en, use);
    const { durationCorrections } = w.load();
    durationCorrections[0].ref = "PRIVATE CORRECTION";
    w.save({ concordances: [], pairs: [], durationCorrections });
    const audit = w.check();
    assert.equal(audit.status, 1);
    assert.match(
      audit.stderr,
      new RegExp("durationCorrections\\[0\\].*" + use),
    );
    assert.doesNotMatch(audit.stderr, /PRIVATE/);
  });
}

test("keeps the independent English observation after German withdrawal in both directions", (t) => {
  const w = withdraw(t);
  const saved = w.load();
  const pair = saved.pairs[0];
  pair.translation.name = "PRIVATE NAME";
  pair.translation.observation = "PRIVATE FACT";
  pair.translation.role = "PRIVATE ROLE";
  pair.comparison.reason = "PRIVATE CONCLUSION";
  saved.concordances[0].ref = "PRIVATE CONCORDANCE";
  w.save(saved);
  const first = w.pair();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(w.check("alignment", en, "ward").stdout, first.stdout);
  const result = JSON.parse(first.stdout);
  assert.equal(result.status, "restricted");
  assert.equal(
    result.original.observation,
    "Lighting one lantern and choosing one door protects that doorway.",
  );
  assert.deepEqual(result.translation, {
    restriction: "alignment-facts excluded",
    locators: [{ order: 1, page: "12", locator: "Protection and scaling" }],
  });
  assert.equal(result.comparison, undefined);
  assert.equal(result.variant, undefined);
  const range = w.check("alignment-range", de, "wacht");
  assert.equal(range.status, 0, range.stderr);
  assert.equal(
    w.check("alignment-range", en, "ward", "guide-ward").stdout,
    range.stdout,
  );
  const partial = JSON.parse(range.stdout);
  assert.deepEqual(partial.pairs, []);
  assert.equal(partial.status, "partial");
  assert.deepEqual(partial.observations[0], result);
  const audit = w.check();
  assert.equal(audit.status, 1);
  for (const read of [first, range, audit]) {
    assert.doesNotMatch(
      read.stdout + read.stderr,
      /PRIVATE|Laternenwacht|German opening|German concordance|translationRounds|translator's key|FG-1-DE-A/,
    );
  }
});

test("persists only the permitted German locator as a valid gap", (t) => {
  const w = withdraw(t);
  const saved = w.load();
  const pair = saved.pairs[0];
  const entry = saved.concordances[0];
  delete entry.ref;
  delete pair.original.decisions.evidence;
  const translation = {
    scope: de,
    item: "wacht",
    order: 1,
    decisions: { locators: "compare-locators" },
    restrictedBy: "withdrawn",
  };
  w.save({
    concordances: [entry],
    pairs: [],
    observations: [
      {
        id: pair.id,
        concordance: pair.concordance,
        original: pair.original,
        translation,
      },
    ],
  });
  const result = w.pair();
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    JSON.parse(result.stdout).original.observation,
    /Lighting one lantern/,
  );
  assert.equal(
    JSON.parse(result.stdout).translation.restriction,
    "alignment-facts excluded",
  );
  assert.doesNotMatch(
    JSON.stringify(w.load()) + result.stdout + result.stderr,
    /Laternenwacht|German opening|PRIVATE|fidelity|correspondence/,
  );
  assert.equal(w.check().status, 0);
});

test("keeps a revised English observation hidden during German withdrawal", (t) => {
  const w = withdraw(t);
  const saved = w.load();
  saved.pairs[0].original.observation = "UNREVIEWED SUBSTITUTE";
  w.save(saved);
  const result = w.pair();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /pairs\[0\].*original.*observationBasis/);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /UNREVIEWED|Laternenwacht|PRIVATE/,
  );
  assert.equal(JSON.parse(result.stdout).original.observation, undefined);
});

test("withholds the complete rain interpretation and any editorial substitute for the restricted original", (t) => {
  const w = withdraw(t, "guide-rain-de");
  const english = w.sources.find((s: Saved) => s.id === "guide-rain-en");
  english.terms.push({
    ...english.terms.find((term: Saved) => term.use === "alignment-facts"),
    id: "translation-notice",
    use: "translation",
    ref: "Simulated editorial translation notice T1",
    restrictions: "Private editorial translation only",
  });
  english.decisions.push({
    id: "editorial-translation",
    use: "translation",
    termsRef: "translation-notice",
    result: "usable",
    reason: "T1 allows the editor to prepare a translation",
  });
  w.save(w.sources, "sources");
  const saved = w.load();
  const pair = saved.pairs.find((p: Saved) => p.id === "rain-exception");
  pair.translation.observation = "PRIVATE reviewed editorial translation";
  pair.comparison.ref = "PRIVATE substitute";
  w.save(saved);
  const result = w.check("alignment-range", "guide-rain-en", "ward");
  assert.equal(result.status, 0, result.stderr);
  const range = JSON.parse(result.stdout);
  assert.equal(range.status, "partial");
  assert.equal(
    range.observations[0].original.observation,
    "Rain defeats the base protection and the increase.",
  );
  assert.deepEqual(range.pairs, []);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /PRIVATE|antecedent|closest|Laternenwacht|fidelity|interpretation/,
  );
});

test("hides disputed evidence after withdrawal without blocking an independent printing", (t) => {
  const w = withdraw(t, revisedDe);
  const result = w.check("alignment-range", revisedDe, "wacht-revised");
  assert.equal(result.status, 0, result.stderr);
  const range = JSON.parse(result.stdout);
  assert.deepEqual(range.open, []);
  assert.deepEqual(range.resolved, []);
  assert.deepEqual(range.pairs, []);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /PRIVATE|Laternenwacht|D3|D4|translationRounds|earlier|incorporated|translation ledger/,
  );
  assert.equal(w.pair().status, 0);
});

test("hides search results and positions without German locator permission", (t) => {
  const w = withdraw(t, timingDe, "alignment-locators");
  const result = w.check("alignment-range", timingEn, "ward");
  assert.equal(result.status, 0, result.stderr);
  const range = JSON.parse(result.stdout);
  assert.deepEqual(range.absences, []);
  assert.equal(range.translation.positions, undefined);
  assert.equal(range.translation.unchecked, undefined);
  for (const finding of range.observations)
    assert.deepEqual(finding.translation, {
      restriction: "alignment-locators excluded",
    });
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /PRIVATE DECISION DETAIL|Laternenwacht|German-only|illustration|watchkeeper counts/i,
  );
});

test("keeps local facts after withdrawal of comparison evidence alone", (t) => {
  const w = withdraw(t, de, "alignment-evidence");
  const result = w.pair();
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.status, "restricted");
  assert.ok(report.original.observation);
  assert.ok(report.translation.observation);
  assert.equal(report.comparison, undefined);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /PRIVATE|German concordance|fidelity/,
  );
});

test("does not reopen dependent questions on restoring permission for a candidate or a continuation", (t) => {
  for (const [origin, scope, item] of [
    [splitEn, revisedDe, "wacht-revised"],
    [splitDe, splitDe, "wacht"],
  ]) {
    const w = withdraw(t, origin);
    w.source.decisions.push({
      ...w.previous,
      id: "restored",
      supersedes: "withdrawn",
      reason: "Renewed permission",
    });
    w.save(w.sources, "sources");
    const result = w.check("alignment-range", scope, item);
    assert.equal(result.status, 0, result.stderr);
    const range = JSON.parse(result.stdout);
    assert.deepEqual(range.open, []);
    assert.deepEqual(range.resolved, []);
    assert.doesNotMatch(
      result.stdout + result.stderr,
      /PRIVATE DECISION DETAIL|translation ledger|first view obscured/i,
    );
  }
});

function acceptReviews(pair: Saved, diagnostics: string) {
  for (const side of ["original", "translation"]) {
    const marker =
      "(" +
      pair.id +
      ")." +
      side +
      " (" +
      pair[side].scope +
      ").observationBasis: repeat local review ";
    const repeat = diagnostics
      .split("\n")
      .find((line) => line.includes(marker));
    if (repeat) pair[side].observationBasis = repeat.split(marker)[1].trim();
  }
}

test("stores independent facts and locators with obligations but no wording or comparison evidence", (t) => {
  const w = workspace(t);
  const saved = w.load();
  const pair = saved.pairs[0];
  const sources = w.load("sources");
  const copies = sources.filter((s: Saved) => [en, de].includes(s.id));
  for (const source of copies) {
    source.decisions = source.decisions.filter(
      (d: Saved) => d.use !== "alignment-evidence",
    );
  }
  w.save(sources, "sources");
  for (const side of [pair.original, pair.translation])
    delete side.decisions.evidence;
  const facts = {
    id: pair.id,
    concordance: pair.concordance,
    original: pair.original,
    translation: pair.translation,
  };
  const locator = saved.concordances[0];
  delete locator.ref;
  const record = { concordances: [locator], pairs: [], observations: [facts] };
  w.save(record);
  const result = w.pair();
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.status, "observations");
  for (const side of [report.original, report.translation]) {
    assert.ok(side.observation);
    assert.equal(side.locators.length, 1);
    for (const use of ["facts", "locators"]) {
      assert.match(side.obligations[use].credit, /Lantern Press/);
      assert.match(side.obligations[use].restrictions, /no wording/);
      assert.ok(side.obligations[use].changes);
    }
  }
  assert.doesNotMatch(
    JSON.stringify(w.load()) + result.stdout + result.stderr,
    /"wording"|"approval"|"storage"|"fidelity"|"comparison"|"evidence"/,
  );
  assert.equal(w.check().status, 0);
  w.save({
    ...record,
    observations: [facts, { ...facts, id: "repeated-facts" }],
  });
  const duplicate = w.check();
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.stderr, /observations\[1\].*duplicate link/);
  assert.doesNotMatch(duplicate.stdout + duplicate.stderr, /repeated-facts/);
  w.save({
    ...record,
    observations: [
      { ...facts, original: { ...facts.original, wordingRef: "PRIVATE" } },
    ],
  });
  const unexpected = w.check();
  assert.equal(unexpected.status, 1);
  assert.match(unexpected.stderr, /original.*unexpected field/);
  assert.doesNotMatch(unexpected.stdout + unexpected.stderr, /PRIVATE/);
});

function restore(
  w: ReturnType<typeof withdraw>,
  id = "restored",
  supersedes = "withdrawn",
) {
  w.source.decisions.push({
    ...w.previous,
    id,
    supersedes,
    reason: "Renewed permission",
  });
  w.save(w.sources, "sources");
  return {
    ref: "Local review for " + id,
    reason: "Rechecked against the current printing",
    decisions: [w.source.id + "/" + id],
  };
}

for (const kind of ["continuation", "dispute"] as const) {
  test(
    "rechecks an open " +
      kind +
      " without settling it after permission changes",
    (t) => {
      const disputed = kind === "dispute";
      const w = withdraw(t, disputed ? splitEn : splitDe);
      const renewal = restore(w);
      const saved = w.load();
      const concordance = saved.concordances[disputed ? 3 : 1];
      const question = disputed
        ? saved.disputes[0]
        : saved.reviews[0].questions[0];
      delete question.resolution;
      const record = {
        concordances: [concordance],
        pairs: [],
        ...(disputed
          ? { disputes: [question] }
          : { reviews: [saved.reviews[0]] }),
      };
      w.save(record);
      const read = () =>
        w.check(
          "alignment-range",
          disputed ? revisedDe : splitDe,
          disputed ? "wacht-revised" : "wacht",
        );
      const stale = read();
      assert.deepEqual(JSON.parse(stale.stdout).open, []);
      assert.equal(w.check().status, 1);
      question.renewal = renewal;
      w.save(record);
      const current = read();
      assert.equal(current.status, 0, current.stderr);
      assert.deepEqual(JSON.parse(current.stdout).open, [question]);
      assert.deepEqual(JSON.parse(current.stdout).resolved, []);
      assert.equal(w.check().status, 0);
      question.renewal.decisions = ["another-scope/restored"];
      w.save(record);
      assert.deepEqual(JSON.parse(read().stdout).open, []);
      assert.equal(w.check().status, 1);
    },
  );
}

function restrictInventory(source: Saved, index: number) {
  const { comparison } = source.inventory;
  const [entry] = comparison.examined.splice(index, 1);
  comparison.result = "open";
  comparison.gaps = [
    {
      part: entry.kind,
      locator: entry.locator,
      status: "restricted",
      reason: "PRIVATE inventory gap",
    },
  ];
}

test("keeps English protection after German withdrawal with an inventory gap", (t) => {
  const w = withdraw(t);
  restrictInventory(w.source, 2);
  w.save(w.sources, "sources");
  const read = w.check("alignment", en, "ward");
  assert.equal(read.status, 0, read.stderr);
  assert.equal(w.pair().stdout, read.stdout);
  const result = JSON.parse(read.stdout);
  assert.match(result.original.observation, /Lighting one lantern/);
  assert.deepEqual(result.translation, {
    restriction: "alignment-facts excluded",
  });
  const range = JSON.parse(w.check("alignment-range", de, "wacht").stdout);
  assert.ok(!range.translation.positions.includes(1));
  assert.ok(!range.translation.unchecked.includes(1));
  assert.doesNotMatch(
    read.stdout + read.stderr,
    /PRIVATE|Laternenwacht|German opening/,
  );
});

for (const updated of [false, true]) {
  test(
    "keeps English protection after restoring German facts with an inventory gap " +
      (updated ? "after" : "before") +
      " updating the citation",
    (t) => {
      const w = withdraw(t);
      restrictInventory(w.source, 2);
      const renewal = restore(w);
      const { concordances, pairs } = w.load();
      const [pair] = pairs;
      if (updated) {
        pair.translation.decisions.facts = "restored";
        pair.comparison.renewal = renewal;
      }
      w.save({ concordances: [concordances[0]], pairs: [pair] });
      const result = w.check("alignment", en, "ward");
      assert.equal(result.status, 0, result.stderr);
      assert.equal(w.pair().stdout, result.stdout);
      const entry = JSON.parse(result.stdout);
      assert.match(entry.original.observation, /Lighting one lantern/);
      assert.deepEqual(entry.translation, {
        restriction: "observation requires review",
      });
      assert.equal(entry.comparison, undefined);
      const range = w.check("alignment-range", de, "wacht");
      assert.equal(range.status, 0, range.stderr);
      const reopened = JSON.parse(range.stdout);
      assert.deepEqual(reopened.observations, [entry]);
      assert.deepEqual(reopened.pairs, []);
      assert.ok(!reopened.translation.positions.includes(1));
      assert.ok(!reopened.translation.unchecked.includes(1));
      assert.equal(w.check("alignment", de, "wacht", "1").status, 1);
      assert.doesNotMatch(
        result.stdout + result.stderr + range.stdout + range.stderr,
        /PRIVATE|Laternenwacht|German opening|Protection and scaling/,
      );
      assert.equal(w.check().status, 1);
    },
  );
}

for (const evidence of ["translator key", "English erratum"]) {
  test("refuses a duration renewal using the " + evidence, (t) => {
    const w = withdraw(t);
    const renewal = restore(w);
    const { concordances, pairs, durationCorrections } = w.load();
    const pair = pairs.find((p: Saved) => p.id === "ward-duration-earlier");
    const english = w.sources.find((s: Saved) => s.id === en);
    const erratum = english.evidence.find(
      (e: Saved) => e.id === pair.duration.correction,
    );
    const ref = evidence === "translator key" ? pair.duration.ref : erratum.ref;
    const record = {
      concordances: [concordances[0]],
      pairs: [pair],
      durationCorrections,
    };
    pair.translation.decisions.facts = "restored";
    pair.comparison.renewal = { ...renewal, ref: "  " + ref + "  " };
    w.save(record);
    const read = () => w.check("alignment", de, "wacht", "2");
    const bad = read();
    assert.equal(bad.status, 0, bad.stderr);
    assert.doesNotMatch(bad.stderr, /ward-duration-earlier.*repeat comparison/);
    const audit = w.check();
    assert.equal(audit.status, 1);
    assert.match(audit.stderr, /ward-duration-earlier.*renewal.*distinct/);
    assert.ok(!audit.stderr.includes(ref));
    assert.equal(JSON.parse(bad.stdout).comparison, undefined);
    pair.comparison.renewal = renewal;
    w.save(record);
    const pending = read();
    acceptReviews(pair, pending.stderr);
    pair.basis = pending.stderr.match(
      /ward-duration-earlier.*\.basis: repeat comparison.* ([a-f0-9]{64})$/m,
    )?.[1];
    w.save(record);
    assert.equal(w.check().status, 0);
    assert.deepEqual(JSON.parse(read().stdout).comparison.renewal, renewal);
  });
}

test("reopens the dispute after losing the other candidate's inventory check", (t) => {
  const w = workspace(t);
  const saved = w.load();
  w.save({
    concordances: [saved.concordances[3]],
    pairs: saved.pairs.filter((p: Saved) => p.concordance === "guide-revised"),
    disputes: saved.disputes,
    durationCorrections: saved.durationCorrections,
  });
  const read = () => w.check("alignment-range", revisedDe, "wacht-revised");
  assert.equal(JSON.parse(read().stdout).resolved.length, 1);
  const sources = w.load("sources");
  restrictInventory(
    sources.find((s: Saved) => s.id === splitEn),
    3,
  );
  w.save(sources, "sources");
  const result = read();
  assert.equal(result.status, 0, result.stderr);
  const range = JSON.parse(result.stdout);
  assert.deepEqual(range.resolved, []);
  assert.deepEqual(
    range.pairs.map((p: Saved) => p.id),
    ["ward-duration-revised"],
  );
  assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE/);
  assert.match(w.check().stderr, /candidates\[1\].*checked/);
});

test("rejects a publisher reference as a renewal and prevents replay on later decisions", (t) => {
  const w = withdraw(t);
  const { pairs, concordances } = w.load();
  const [pair] = pairs;
  const record = { concordances: [concordances[0]], pairs: [pair] };
  const renewal = restore(w);
  pair.translation.decisions.facts = "restored";
  pair.comparison.renewal = {
    ...renewal,
    ref: "  " + concordances[0].ref + "  ",
  };
  w.save(record);
  assert.match(w.check().stderr, /renewal.*distinct/);
  pair.comparison.renewal = renewal;
  w.save(record);
  const pending = w.pair();
  acceptReviews(pair, pending.stderr);
  pair.basis = pending.stderr.match(
    /ward-protection.*\.basis: repeat comparison.* ([a-f0-9]{64})$/m,
  )?.[1];
  w.save(record);
  assert.equal(w.check().status, 0);
  w.source.decisions.push({
    ...w.source.decisions.find((d: Saved) => d.id === "withdrawn"),
    id: "withdrawn-again",
    supersedes: "restored",
  });
  const next = restore(w, "restored-again", "withdrawn-again");
  pair.translation.decisions.facts = "restored-again";
  w.save(record);
  assert.match(w.check().stderr, /renewal.*decisions/);
  pair.comparison.renewal = { ...next, ref: renewal.ref };
  w.save(record);
  assert.match(w.check().stderr, /renewal.*previous/);
  const previous = [{ decision: de + "/restored", ref: renewal.ref }];
  pair.comparison.renewal = {
    ...next,
    previous,
    ref: "  " + renewal.ref + " ",
  };
  w.save(record);
  assert.match(w.check().stderr, /renewal.*distinct/);
  pair.comparison.renewal = {
    ...next,
    previous: [{ decision: en + "/restored", ref: renewal.ref }],
  };
  w.save(record);
  assert.match(w.check().stderr, /renewal.*previous/);
  pair.comparison.renewal = {
    ...next,
    previous: [{ decision: de + "/restored", ref: concordances[0].ref }],
  };
  w.save(record);
  assert.match(w.check().stderr, /renewal.*previous.*distinct/);
  pair.comparison.renewal.previous = previous;
  w.save(record);
  const repeat = w.pair();
  acceptReviews(pair, repeat.stderr);
  pair.basis = repeat.stderr.match(
    /ward-protection.*\.basis: repeat comparison.* ([a-f0-9]{64})$/m,
  )?.[1];
  w.save(record);
  assert.equal(w.check().status, 0);
  assert.deepEqual(
    JSON.parse(w.pair().stdout).comparison.renewal.previous,
    previous,
  );
});

test("restoring permission requires a fresh observation and a separate comparison record", (t) => {
  const w = withdraw(t);
  w.source.decisions.push({
    ...w.previous,
    id: "restored",
    supersedes: "withdrawn",
    reason: "Renewed permission",
  });
  w.save(w.sources, "sources");
  const initial = w.pair();
  assert.equal(initial.status, 0, initial.stderr);
  assert.equal(
    JSON.parse(initial.stdout).translation.restriction,
    "alignment-facts requires review",
  );
  const saved = w.load();
  const pair = saved.pairs[0];
  pair.translation.decisions.facts = "restored";
  w.save(saved);
  const onlyPermission = w.pair();
  assert.equal(onlyPermission.status, 0, onlyPermission.stderr);
  assert.ok(JSON.parse(onlyPermission.stdout).original.observation);
  assert.match(onlyPermission.stderr, /ward-protection.*renewal/);
  assert.doesNotMatch(
    onlyPermission.stdout,
    /German opening|agrees|Laternenwacht/,
  );
  pair.comparison.renewal = {
    ref: pair.comparison.ref,
    reason: "Repeated the direct comparison",
  };
  w.save(saved);
  assert.match(w.pair().stderr, /ward-protection.*renewal.*distinct/);
  pair.comparison.renewal.ref = "New review L22 after reinstatement";
  pair.comparison.renewal.decisions = [de + "/restored"];
  w.save(saved);
  const pending = w.pair();
  pair.basis = pending.stderr.match(
    /ward-protection.*\.basis: repeat comparison.* ([a-f0-9]{64})$/m,
  )?.[1];
  w.save(saved);
  const localPending = w.pair();
  assert.equal(localPending.status, 0, localPending.stderr);
  assert.equal(w.check("alignment", en, "ward").stdout, localPending.stdout);
  assert.ok(JSON.parse(localPending.stdout).original.observation);
  assert.equal(
    JSON.parse(localPending.stdout).translation.observation,
    undefined,
  );
  assert.equal(JSON.parse(localPending.stdout).comparison, undefined);
  const range = JSON.parse(w.check("alignment-range", de, "wacht").stdout);
  assert.deepEqual(range.observations[0], JSON.parse(localPending.stdout));
  acceptReviews(pair, localPending.stderr);
  w.save(saved);
  const renewed = w.pair();
  assert.equal(renewed.status, 0, renewed.stderr);
  assert.deepEqual(
    JSON.parse(renewed.stdout).comparison.renewal,
    pair.comparison.renewal,
  );
  assert.equal(w.check("alignment", en, "ward").stdout, renewed.stdout);
  const duration = w.check("alignment", de, "wacht", "2");
  assert.equal(JSON.parse(duration.stdout).status, "restricted");
});

test("reopens conflicting publisher records without choosing the common title or index", (t) => {
  const w = workspace(t);
  const saved = w.load();
  saved.pairs = saved.pairs.filter(
    (p: Saved) => p.id !== "ward-revised-scaling",
  );
  delete saved.disputes[0].resolution;
  w.save(saved);
  const report = w.check("alignment-range", revisedDe, "wacht-revised");
  assert.equal(report.status, 0, report.stderr);
  const { open, pairs } = JSON.parse(report.stdout);
  assert.equal(open.length, 1);
  assert.deepEqual(
    open[0].candidates.map((c: Saved) => [c.scope, c.order, c.ref]),
    [
      [en, 2, "Lantern Press translation ledger D1"],
      [splitEn, 2, "Lantern Press production sheet D2"],
    ],
  );
  assert.match(open[0].needed, /corrected concordance/);
  assert.deepEqual(
    pairs.map((p: Saved) => p.id),
    ["ward-duration-revised"],
  );
  for (const scope of [en, splitEn])
    assert.equal(
      w.check("alignment-range", scope, "ward", "guide-revised").stdout,
      report.stdout,
    );
  assert.equal(w.check("alignment", revisedDe, "wacht-revised", "1").status, 1);
  assert.equal(w.check().status, 0);
});

test("keeps a single disputed candidate open even after indexing its record again", (t) => {
  const w = workspace(t);
  const saved = w.load();
  const dispute = saved.disputes[0];
  dispute.candidates.pop();
  delete dispute.resolution;
  const index = w.load("sources");
  const source = index.find((s: Saved) => s.id === en);
  source.captures.push({
    ...source.captures[1],
    id: "second-ledger-index",
    method: "Second index to D1",
  });
  w.save(index, "sources");
  w.save(saved);
  const rejected = w.check("alignment", en, "ward", "2");
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /ward-revised-scaling.*disputed original/);
  saved.pairs = saved.pairs.filter(
    (p: Saved) => p.id !== "ward-revised-scaling",
  );
  w.save(saved);
  const range = w.check("alignment-range", revisedDe, "wacht-revised");
  assert.deepEqual(JSON.parse(range.stdout).open, [dispute]);
  assert.equal(w.check().status, 0);
});

test("reopens the corrected concordance and separate review from either passage", (t) => {
  const w = workspace(t);
  const result = w.check("alignment", en, "ward", "2");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    w.check("alignment", revisedDe, "wacht-revised", "1").stdout,
    result.stdout,
  );
  const { disputes, comparison, variant } = JSON.parse(result.stdout);
  assert.equal(variant, undefined);
  assert.match(comparison.ref, /D4 after D3/);
  assert.match(disputes[0].resolution.ref, /corrected concordance D3/);
  assert.match(disputes[0].resolution.reason, /layout only/);
  const range = JSON.parse(
    w.check("alignment-range", splitEn, "ward", "guide-revised").stdout,
  );
  assert.deepEqual(range.open, []);
  assert.deepEqual(range.resolved, disputes);
});

test("reopens only the disputed position when the corrected concordance changes", (t) => {
  const w = workspace(t);
  const saved = w.load();
  const dispute = saved.disputes[0];
  dispute.resolution.ref = "New printing of the correction";
  w.save(saved);
  const range = w.check("alignment-range", revisedDe, "wacht-revised");
  assert.equal(range.status, 0, range.stderr);
  const { open, resolved, translation } = JSON.parse(range.stdout);
  assert.equal(open[0].resolution, undefined);
  assert.deepEqual(resolved, []);
  assert.deepEqual(translation.unchecked, [1]);
  const pair = saved.pairs.find((p: Saved) => p.id === "ward-revised-scaling");
  pair.comparison.ref =
    "Rechecked the increase against the updated concordance";
  w.save(saved);
  const pending = w.check("alignment", en, "ward", "2");
  assert.equal(pending.status, 1);
  pair.basis = pending.stderr.match(
    /ward-revised-scaling.* ([a-f0-9]{64})$/m,
  )?.[1];
  w.save(saved);
  const renewed = w.check("alignment", en, "ward", "2");
  assert.equal(renewed.status, 0, renewed.stderr);
  assert.deepEqual(JSON.parse(renewed.stdout).disputes, [dispute]);
});

for (const [label, change, error] of [
  [
    "the same record twice",
    (d) => (d.candidates[1].ref = d.candidates[0].ref),
    /repeated publisher/,
  ],
  [
    "a second index as a correction",
    (d) => (d.resolution.kind = "index"),
    /corrected concordance/,
  ],
  [
    "the initial ledger as a correction",
    (d) => (d.resolution.ref = d.candidates[0].ref),
    /corrected concordance/,
  ],
  [
    "a different printing in the correction",
    (d) => (d.resolution.scope = splitEn),
    /disputed original/,
  ],
  [
    "an unrelated pair in the correction",
    (d) => (d.resolution.pair = "ward-duration-revised"),
    /disputed original/,
  ],
  ["no differentiating evidence", (d) => delete d.needed, /needed: expected/],
] as [string, (d: Saved) => unknown, RegExp][])
  test("rejects a dispute with " + label, (t) => {
    const w = workspace(t);
    const saved = w.load();
    change(saved.disputes[0]);
    w.save(saved);
    const result = w.check();
    assert.equal(result.status, 1);
    assert.match(result.stderr, error);
    assert.match(result.stderr, /scaling-original/);
  });

for (const source of [
  "candidate",
  "entry concordance",
  "correction",
  "repeated concordance",
]) {
  test("requires a separate review when reusing the " + source, (t) => {
    const w = workspace(t);
    const saved = w.load();
    const dispute = saved.disputes[0];
    const pair = saved.pairs.find(
      (p: Saved) => p.id === dispute.resolution.pair,
    );
    const entry = saved.concordances.find(
      (c: Saved) => c.id === dispute.concordance,
    );
    if (source === "repeated concordance")
      dispute.resolution.ref = entry.ref + " ";
    else if (source === "candidate")
      pair.comparison.ref = dispute.candidates[0].ref;
    else if (source === "entry concordance") pair.comparison.ref = entry.ref;
    else pair.comparison.ref = " " + dispute.resolution.ref;
    w.save(saved);
    const result = w.check("alignment", revisedDe, "wacht-revised", "1");
    assert.equal(result.status, 1);
    assert.match(
      result.stderr,
      /expected a new corrected concordance|requires a corrected concordance and separate review/,
    );
    assert.doesNotMatch(
      result.stderr,
      /ward-revised-scaling.*repeat comparison/,
    );
  });
}

for (const scope of ["threshold-v1-en-ward", "expedition-v1-en-ward"]) {
  test(
    "rejects substitution of the assigned alternative " +
      scope +
      " despite a new publisher reference",
    (t) => {
      const w = workspace(t);
      const saved = w.load();
      const sources = w.load("sources");
      const other = sources.find((s: Saved) => s.id === scope);
      const original = sources.find((s: Saved) => s.id === en);
      for (const term of original.terms.filter((t: Saved) =>
        t.use.startsWith("alignment-"),
      ))
        other.terms.push({
          ...term,
          appliesTo: scope,
          ref: "Simulated permission for " + scope + " " + term.use,
          material: "Both spell paragraphs",
        });
      other.decisions.push(
        ...original.decisions.filter((d: Saved) =>
          d.use.startsWith("alignment-"),
        ),
      );
      w.save(sources, "sources");
      const pair = saved.pairs.find(
        (p: Saved) => p.id === "ward-revised-scaling",
      );
      const dispute = saved.disputes[0];
      const c = saved.concordances.find(
        (c: Saved) => c.id === dispute.concordance,
      );
      c.original = other.copyRef;
      c.originalItem = other.inventoryScope.item;
      saved.pairs = [pair];
      saved.absences = [];
      saved.reviews = [];
      pair.original.scope = scope;
      pair.original.item = c.originalItem;
      Object.assign(dispute.candidates[0], {
        scope,
        copyRef: other.copyRef,
        item: c.originalItem,
      });
      dispute.resolution.scope = scope;
      dispute.resolution.ref = "New claim citing " + other.copyRef;
      w.save(saved);
      const result = w.check("alignment", revisedDe, "wacht-revised", "1");
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.match(
        result.stderr,
        /ward-revised-scaling.*expected this original and rules edition/,
      );
    },
  );
}

test("rechecks the corrected link when the other candidate moves", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const { inventory } = sources.find((s: Saved) => s.id === splitEn);
  for (const entries of [inventory.entries, inventory.comparison.examined])
    entries[3].locator = "Updated location below the heading";
  w.save(sources, "sources");
  const range = w.check("alignment-range", revisedDe, "wacht-revised");
  assert.equal(range.status, 0, range.stderr);
  assert.match(range.stderr, /ward-revised-scaling.*repeat comparison/);
  assert.deepEqual(JSON.parse(range.stdout).translation.unchecked, [1]);
});

test("reopens the corrected link after a change of original assignment", (t) => {
  const w = workspace(t);
  const variants = w.load("variants");
  const changes = JSON.stringify(variants)
    .replaceAll('"v-lantern-ward"', '"pending-swap"')
    .replaceAll('"v-ward-expedition"', '"v-lantern-ward"')
    .replaceAll('"pending-swap"', '"v-ward-expedition"');
  w.save(JSON.parse(changes), "variants");
  const range = w.check("alignment-range", revisedDe, "wacht-revised");
  assert.equal(range.status, 0, range.stderr);
  assert.match(range.stderr, /ward-revised-scaling.*repeat comparison/);
  const { open, pairs, resolved } = JSON.parse(range.stdout);
  assert.deepEqual(pairs, []);
  assert.equal(open[0].id, "scaling-original");
  assert.deepEqual(resolved, []);
  assert.equal(w.check("alignment", "guide-rain-de", "wacht").status, 0);
});

test("withholds comparisons on removal of the German assignment until rechecked", (t) => {
  const w = workspace(t);
  const variants = w.load("variants");
  variants.occurrences = variants.occurrences.filter(
    (o: Saved) => o.scope !== de,
  );
  w.save(variants, "variants");
  const result = w.pair();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /ward-protection.*repeat comparison/);
  assert.equal(w.check("alignment", revisedDe, "wacht-revised", "1").status, 0);
  const saved = w.load();
  saved.pairs[0].comparison.ref =
    "Checked the opening before assigning the German printing again";
  w.save(saved);
  const pending = w.pair();
  acceptReviews(saved.pairs[0], pending.stderr);
  saved.pairs[0].basis = pending.stderr.match(
    /ward-protection.* ([a-f0-9]{64})$/m,
  )?.[1];
  w.save(saved);
  const renewed = w.pair();
  assert.equal(renewed.status, 0, renewed.stderr);
  assert.equal(JSON.parse(renewed.stdout).variant, undefined);
  assert.equal(w.check("alignment", de, "wacht", "2").status, 1);
});

test("a second German index leaves the rain exception uncertain", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const german = sources.find((s: Saved) => s.id === "guide-rain-de");
  const read = () => w.check("alignment", "guide-rain-de", "wacht");
  const first = read();
  assert.equal(first.status, 0, first.stderr);
  german.captures.push({
    ...german.captures[0],
    id: "another-index",
    from: "index",
  });
  w.save(sources, "sources");
  assert.equal(read().stdout, first.stdout);
});

for (const [label, change, error] of [
  [
    "agreement despite competing readings",
    (c) => (c.fidelity = "agrees"),
    /require uncertain/,
  ],
  [
    "missing English evidence",
    (c) => delete c.interpretation.original.evidence,
    /original.evidence/,
  ],
  [
    "only one reading",
    (c) => c.interpretation.readings.pop(),
    /competing readings/,
  ],
  [
    "a repeated reading",
    (c) =>
      (c.interpretation.readings[1].meaning =
        c.interpretation.readings[0].meaning),
    /repeated reading/,
  ],
  [
    "missing German evidence",
    (c) => delete c.interpretation.readings[1].evidence,
    /readings\[1\].evidence/,
  ],
  [
    "no editorial question",
    (c) => delete c.interpretation.question,
    /question: expected/,
  ],
] as [string, (c: Saved) => unknown, RegExp][])
  test("rejects a rain comparison with " + label, (t) => {
    const w = workspace(t);
    const saved = w.load();
    change(
      saved.pairs.find((p: Saved) => p.id === "rain-exception").comparison,
    );
    w.save(saved);
    const result = w.check();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /rain-exception.*interpretation/);
    assert.match(result.stderr, error);
    assert.doesNotMatch(result.stderr, /Rain ends protection/);
  });

test("keeps the rain exception linked in both directions despite uncertain scope", (t) => {
  const { check } = workspace(t);
  const rain = check("alignment", "guide-rain-de", "wacht", "1");
  assert.equal(rain.status, 0, rain.stderr);
  assert.equal(
    check("alignment", "guide-rain-en", "ward", "1").stdout,
    rain.stdout,
  );
  const { comparison, variant } = JSON.parse(rain.stdout);
  assert.equal(variant, undefined);
  assert.equal(comparison.fidelity, "uncertain");
  const { original, readings, question, needed } = comparison.interpretation;
  assert.equal(original.meaning, "Rain ends protection for every door.");
  assert.match(original.evidence, /page 9/);
  assert.deepEqual(
    readings.map((r: { meaning: string }) => r.meaning),
    [
      "Rain ends protection for every door.",
      "Rain ends protection only for the extra door.",
    ],
  );
  assert.match(readings[0].evidence, /page 12.*whole/i);
  assert.match(readings[1].evidence, /page 12.*increase/i);
  assert.match(question, /every door.*extra door/);
  assert.match(needed, /publisher/);
  const range = JSON.parse(
    check("alignment-range", "guide-rain-en", "ward").stdout,
  );
  assert.equal(range.status, "complete");
  assert.deepEqual(range.open, []);
  assert.deepEqual(range.pairs, [JSON.parse(rain.stdout)]);
});

test("traces the earlier German reading to the printed English cell before E1", (t) => {
  const { check } = workspace(t);
  const earlier = check("alignment", de, "wacht", "2");
  assert.equal(earlier.status, 0, earlier.stderr);
  const { original, translation, variant, comparison, duration } = JSON.parse(
    earlier.stdout,
  );
  assert.equal(variant, "v-lantern-ward");
  assert.deepEqual(translation.parts.map(position), [
    ["paragraph", "wacht", 2, "12"],
  ]);
  assert.deepEqual(translation.errata, []);
  assert.deepEqual(original.parts.slice(-2).map(position), [
    ["row", "progression", 4, "9"],
    ["footnote", "progression", 5, "9"],
  ]);
  assert.equal(original.parts.at(-1).qualifies, "r1c2");
  assert.equal(duration.scope, en);
  assert.equal(duration.correction, "e1");
  assert.equal(duration.printedRounds, 2);
  assert.equal(duration.governingRounds, 3);
  assert.equal(duration.translationRounds, 2);
  assert.equal(duration.state, "earlier");
  assert.match(duration.ref, /FG-1-DE-A/);
  assert.match(comparison.checked, /steady light indoors/i);
  assert.equal(comparison.fidelity, "differs");
  for (const order of ["progression/4", "progression/5"]) {
    assert.equal(
      check("alignment", en, "ward", order, "guide-ward").stdout,
      earlier.stdout,
    );
  }
});

test("distinguishes the German reprint incorporating E1 without overwriting the first reading", (t) => {
  const { check } = workspace(t);
  const revised = check("alignment", revisedDe, "wacht-revised", "2");
  assert.equal(revised.status, 0, revised.stderr);
  const { duration, translation, comparison } = JSON.parse(revised.stdout);
  assert.equal(duration.state, "incorporated");
  assert.equal(duration.translationRounds, 3);
  assert.equal(duration.governingRounds, 3);
  assert.match(duration.ref, /FG-1-DE-B/);
  assert.equal(translation.copy.revision, "Second German printing");
  assert.deepEqual(translation.errata, []);
  assert.equal(comparison.fidelity, "agrees");
  assert.equal(
    check("alignment", en, "ward", "progression/5", "guide-revised").stdout,
    revised.stdout,
  );
  assert.equal(check("alignment", en, "ward", "progression/5").status, 1);
  assert.equal(
    JSON.parse(check("alignment", de, "wacht", "2").stdout).duration
      .translationRounds,
    2,
  );
});

const correctionDefects: [
  string,
  (pair: Saved, correction: Saved) => void,
  RegExp,
][] = [
  [
    "English erratum applied to the German copy",
    (p) => (p.duration.scope = de),
    /duration: expected the documented correction/,
  ],
  [
    "unsubstantiated correction",
    (p) => (p.duration.correction = "unknown"),
    /duration: expected the documented correction/,
  ],
  [
    "missing comparison of the corrected cell",
    (p) => delete p.duration,
    /duration: expected a record/,
  ],
  [
    "publication date alone",
    (p) => delete p.duration.ref,
    /duration.ref: expected/,
  ],
  [
    "different deposit copy",
    (p) => (p.duration.copyRef = "PRIVATE SENTINEL"),
    /printing-specific/,
  ],
  [
    "contradictory earlier count",
    (p) => (p.duration.translationRounds = 3),
    /printing-specific/,
  ],
  [
    "unsupported agreement",
    (p) => (p.comparison.fidelity = "agrees"),
    /printing-specific/,
  ],
  [
    "missing location restriction",
    (p) => p.original.parts.pop(),
    /corrected cell/,
  ],
  ["wrong cell", (_, c) => (c.cell = "r1c3"), /applicable English correction/],
  [
    "German scope on the correction",
    (_, c) => (c.scope = de),
    /applicable English correction/,
  ],
  [
    "missing review of the correction",
    (_, c) => delete c.ref,
    /durationCorrections.*ref: expected/,
  ],
];
for (const [name, mutate, reason] of correctionDefects) {
  test("rejects correction evidence with " + name, (t) => {
    const w = workspace(t);
    const saved = w.load();
    const earlier = saved.pairs.find(
      (p: { id: string }) => p.id === "ward-duration-earlier",
    );
    mutate(earlier, saved.durationCorrections[0]);
    w.save(saved);
    const result = w.check("alignment", de, "wacht", "2");
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /ward-duration-earlier.*duration/);
    assert.match(result.stderr, reason);
    assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL|two rounds/);
  });
}

test("withholds conflicting correction evidence even when the first record still matches", (t) => {
  const w = workspace(t);
  const saved = w.load();
  saved.durationCorrections.push({
    ...saved.durationCorrections[0],
    governingRounds: 4,
  });
  w.save(saved);
  const result = w.check("alignment", de, "wacht", "2");
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /durationCorrections.*duplicate correction/);
  assert.equal(w.check("alignment", en, "ward", "2").status, 0);
});

for (const part of ["scaling", "opening"]) {
  test("requires a fresh comparison when E1 also covers the " + part, (t) => {
    const w = workspace(t);
    const sources = w.load("sources");
    const source = sources.find((s: { id: string }) => s.id === en);
    source.excerptParts.find((p: { id: string }) => p.id === part).correction =
      "e1";
    w.save(sources, "sources");
    const scaling = w.check("alignment", en, "ward", "2");
    const opening = w.pair();
    const [affected, independent] =
      part === "scaling" ? [scaling, opening] : [opening, scaling];
    assert.equal(affected.status, 1);
    assert.equal(affected.stdout, "");
    assert.match(affected.stderr, /repeat comparison/);
    assert.equal(independent.status, 0, independent.stderr);
    assert.equal(w.check("alignment", de, "wacht", "2").status, 0);
  });
}

test("withholds both readings when a second footnote qualifies the cell", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const { inventory } = sources.find((s: { id: string }) => s.id === en);
  for (const entries of [inventory.entries, inventory.comparison.examined]) {
    entries.push({
      ...entries.at(-1),
      order: 6,
      locator: "Second marker below table",
    });
  }
  w.save(sources, "sources");
  for (const [scope, item] of [
    [de, "wacht"],
    [revisedDe, "wacht-revised"],
  ]) {
    const result = w.check("alignment", scope, item, "2");
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /corrected cell/);
  }
  assert.equal(w.check("alignment", en, "ward", "2").status, 0);
});

for (const change of ["footnote", "E1"]) {
  test(
    "withholds both durations after a changed " +
      change +
      " but keeps the independent scaling and opening",
    (t) => {
      const w = workspace(t);
      const sources = w.load("sources");
      const source = sources.find((s: { id: string }) => s.id === en);
      const scaling = () => w.check("alignment", en, "ward", "2");
      const initial = scaling();
      assert.equal(initial.status, 0, initial.stderr);
      if (change === "footnote") {
        for (const entries of [
          source.inventory.entries,
          source.inventory.comparison.examined,
        ]) {
          entries.find((e: { kind: string }) => e.kind === "footnote").locator =
            "Revised marker at bottom of table";
        }
      } else {
        source.evidence.find((e: { id: string }) => e.id === "e1").ref =
          "Revised E1 notice for cell r1c2";
      }
      w.save(sources, "sources");
      for (const scope of [de, revisedDe]) {
        const stale = w.check(
          "alignment",
          scope,
          scope === de ? "wacht" : "wacht-revised",
          "2",
        );
        assert.equal(stale.status, 1);
        assert.equal(stale.stdout, "");
        assert.match(stale.stderr, /ward-duration-earlier.*repeat comparison/);
        const range = w.check(
          "alignment-range",
          scope,
          scope === de ? "wacht" : "wacht-revised",
        );
        assert.equal(range.status, 0, range.stderr);
        assert.doesNotMatch(
          range.stdout,
          /governingRounds|ward-duration|translationRounds/,
        );
        assert.ok(JSON.parse(range.stdout).translation.unchecked.includes(2));
      }
      assert.equal(w.pair().status, 0);
      assert.equal(scaling().stdout, initial.stdout);
      const saved = w.load();
      const earlier = saved.pairs.find(
        (p: { id: string }) => p.id === "ward-duration-earlier",
      );
      earlier.comparison.ref =
        "Simulated review P4 of the revised " +
        change +
        " and both printed counts";
      w.save(saved);
      const pending = w.check("alignment", de, "wacht", "2");
      acceptReviews(earlier, pending.stderr);
      earlier.basis = pending.stderr.match(
        /ward-duration-earlier.* ([a-f0-9]{64})$/m,
      )?.[1];
      w.save(saved);
      const renewed = w.check("alignment", de, "wacht", "2");
      assert.equal(renewed.status, 0, renewed.stderr);
      assert.equal(
        JSON.parse(renewed.stdout).comparison.ref,
        earlier.comparison.ref,
      );
      assert.equal(
        w.check("alignment", revisedDe, "wacht-revised", "2").status,
        1,
      );
    },
  );
}

test("reopens the missing indoor qualification and added illustration on the complete pair", (t) => {
  const { check } = workspace(t);
  const result = check("alignment-range", timingEn, "ward");
  assert.equal(result.status, 0, result.stderr);
  const range = JSON.parse(result.stdout);
  assert.equal(range.status, "complete");
  assert.equal(range.fidelity, undefined);
  assert.deepEqual(range.original.unchecked, []);
  assert.deepEqual(range.translation.unchecked, []);
  const [duration] = range.pairs;
  assert.equal(duration.comparison.fidelity, "agrees");
  assert.deepEqual(duration.comparison.units, {
    original: "rounds",
    translation: "rounds",
  });
  assert.equal(duration.original.parts.at(-1).cell, "r1c2");
  assert.match(duration.original.parts.at(-1).observation, /three rounds/);
  assert.match(duration.translation.parts[0].observation, /three rounds/);
  const [omission, addition] = range.absences;
  assert.equal(omission.missingFrom, "translation");
  const [note] = omission.original.parts;
  assert.deepEqual(position(note), ["footnote", "timing", 5, "9"]);
  assert.equal(note.qualifies, "r1c2");
  assert.equal(note.qualifiedCells[0].cell, "r1c2");
  assert.deepEqual(
    note.qualifiedCells[0].qualifiers.map((p: { kind: string }) => p.kind),
    ["caption", "unit", "condition"],
  );
  assert.match(note.observation, /indoors/);
  assert.match(omission.comparison.relocations, /prose.*example/);
  assert.equal(omission.translation.item.endBefore, "Next spell on page 12");
  assert.deepEqual(omission.translation.parts.map(position), [
    ["paragraph", "wacht", 1, "12"],
    ["example", "wacht", 2, "12"],
  ]);
  assert.equal(addition.missingFrom, "original");
  assert.deepEqual(addition.translation.parts.map(position), [
    ["example", "wacht", 2, "12"],
  ]);
  assert.equal(addition.original.item.page, "8");
  assert.equal(addition.original.item.endBefore, "Next spell on page 9");
  assert.equal(addition.original.parts.length, 6);
  assert.equal(
    check("alignment-range", timingDe, "wacht").stdout,
    result.stdout,
  );
  assert.equal(
    check("alignment-range", timingEn, "ward").stdout,
    result.stdout,
  );
});

test("selects only the source position of an absence, never the positions searched", (t) => {
  const { check } = workspace(t);
  for (const [scope, item, order, id] of [
    [timingEn, "ward", "timing/5", "indoor-restriction"],
    [timingDe, "wacht", "2", "watchkeeper-example"],
    [timingEn, "ward", "timing/4", "timing-value"],
    [timingDe, "wacht", "1", "timing-value"],
  ]) {
    const result = check("alignment", scope, item, order);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).id, id);
  }
});

function workspace(t: TestContext) {
  const w = propertyWorkspace(t, "alignment", de);
  return { ...w, pair: () => w.check("alignment", de, "wacht") };
}

test("traces both scaling paragraphs back to one English passage and its owner", (t) => {
  const { check } = workspace(t);
  const first = check("alignment", splitEn, "ward", "2");
  assert.equal(first.status, 0, first.stderr);
  const { original, translation, comparison } = JSON.parse(first.stdout);
  assert.equal(original.item.id, "ward");
  assert.equal(translation.item.id, "wacht");
  assert.deepEqual(original.parts.map(position), [["scaling", "ward", 2, "9"]]);
  assert.deepEqual(translation.parts.map(position), [
    ["paragraph", "wacht", 3, "12"],
    ["paragraph", "wacht", 4, "12"],
  ]);
  assert.match(original.parts[0].observation, /one extra door/);
  assert.match(translation.parts[0].observation, /higher level/);
  assert.match(translation.parts[1].observation, /one extra door/);
  assert.match(comparison.correspondence, /trigger.*increase/);
  assert.match(comparison.checked, /level.*door/);
  assert.equal(comparison.fidelity, "agrees");
  for (const order of ["3", "4"]) {
    const reverse = check("alignment", splitDe, "wacht", order);
    assert.equal(reverse.status, 0, reverse.stderr);
    assert.equal(reverse.stdout, first.stdout);
  }
});

function position({ kind, parent, order, page }: Record<string, unknown>) {
  return [kind, parent, order, page];
}

test("keeps the calculation once per spell in each inventory's reading order", (t) => {
  const { check } = workspace(t);
  const first = check("alignment", splitEn, "ward", "3");
  assert.equal(first.status, 0, first.stderr);
  const reverse = check("alignment", splitDe, "wacht", "2");
  assert.equal(reverse.status, 0, reverse.stderr);
  assert.equal(reverse.stdout, first.stdout);
  const { original, translation, comparison } = JSON.parse(first.stdout);
  assert.deepEqual(original.parts.map(position), [["example", "ward", 3, "9"]]);
  assert.deepEqual(translation.parts.map(position), [
    ["example", "wacht", 2, "12"],
  ]);
  assert.match(comparison.reason, /before.*instead of after/);
  assert.equal(comparison.fidelity, "agrees");
  for (const [scope, kinds] of [
    [splitEn, ["chapter", "spell", "paragraph", "scaling", "example"]],
    [
      splitDe,
      ["chapter", "spell", "paragraph", "example", "paragraph", "paragraph"],
    ],
  ] as const) {
    const inventory = check("parts", scope);
    assert.equal(inventory.status, 0, inventory.stderr);
    assert.deepEqual(
      JSON.parse(inventory.stdout).entries.map((p: { kind: string }) => p.kind),
      kinds,
    );
  }
});

test("reopens the same two official entries from either language in fresh processes", (t) => {
  const w = workspace(t);
  const first = w.pair();
  assert.equal(first.status, 0, first.stderr);
  const pair = JSON.parse(first.stdout);
  assert.equal(pair.variant, "v-lantern-ward");
  assert.equal(pair.rulesEdition, "2024");
  assert.match(pair.concordance.ref, /FG-1-DE-A.*2\.1.*FG-1-EN-A/);
  assert.equal(pair.original.name, "Lantern Ward");
  assert.equal(pair.translation.name, "Laternenwacht");
  assert.equal(pair.original.origin, en);
  assert.equal(pair.translation.origin, de);
  assert.equal(pair.original.item.page, "8");
  assert.equal(pair.original.item.pageTo, "9");
  assert.equal(pair.translation.item.page, "12");
  assert.equal(pair.original.copy.revision, "First printing");
  assert.equal(pair.translation.copy.revision, "First German printing");
  assert.equal(pair.original.errata[0].id, "e1");
  assert.deepEqual(pair.translation.errata, []);
  assert.doesNotMatch(first.stdout, /beacon-v1|page 40|o-ward-reprint/);
  for (const result of [w.check("alignment", en, "ward"), w.pair()]) {
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, first.stdout);
  }
});

function beforeAssignment(w: ReturnType<typeof workspace>) {
  w.save(
    { concepts: [], variants: [], relationships: [], occurrences: [] },
    "variants",
  );
  // The original opening review recorded before assigning either side.
  const saved = w.load();
  saved.pairs[0].basis =
    "f9637a375f39bea507dc5c5c8314a80b56dae16a2227cf6d7cdbdafab6e1b5b0";
  saved.pairs[0].original.observationBasis =
    "67dd4d616072c87cbcc79283023830fad5c8bd0d4af25d2a1c733b50feaa4bf2";
  saved.pairs[0].translation.observationBasis =
    "7097fa4052c6f674671e26df222523d2164772f48be941b791dcbeea2a0d9ba4";
  w.save(saved);
}

test("preserves the publisher evidence and direct review without assigning a variant", (t) => {
  const w = workspace(t);
  beforeAssignment(w);
  const result = w.pair();
  assert.equal(result.status, 0, result.stderr);
  const pair = JSON.parse(result.stdout);
  assert.equal(pair.variant, undefined);
  assert.equal(pair.concordance.issuer, "Lantern Press");
  assert.match(pair.original.role, /base protection/);
  assert.match(pair.translation.role, /base effect/);
  assert.match(pair.comparison.correspondence, /prerequisites/);
  assert.match(pair.comparison.checked, /number and choice of doors only/);
  assert.equal(pair.comparison.fidelity, "agrees");
  assert.match(pair.comparison.reason, /one chosen door/);
  for (const side of [pair.original, pair.translation]) {
    assert.equal(side.paragraph.parent, side.item.id);
    assert.equal(side.paragraph.order, 1);
    assert.match(side.observation, /lantern/);
    for (const kind of ["facts", "locators", "evidence"]) {
      const decision = side.rights[kind];
      assert.equal(decision.use, "alignment-" + kind);
      assert.equal(decision.terms.appliesTo, side.origin);
      assert.match(decision.terms.restrictions, /no wording/);
      assert.match(decision.terms.credit, /Lantern Press/);
      assert.ok(decision.terms.changes);
    }
  }
  assert.doesNotMatch(result.stdout, /"wording"|"approval"|"storage"/);
});

for (const [scope, item] of [
  [en, "beacon"],
  ["beacon-v1-en-guard", "guard"],
]) {
  test("finds no official pair for " + item, (t) => {
    const result = workspace(t).check("alignment", scope, item);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /supported alignment/);
  });
}

test("does not infer correspondence from the assigned variant or inventory", (t) => {
  const w = workspace(t);
  w.save({ concordances: [], pairs: [] });
  const result = w.pair();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /supported alignment/);
});

test("ignores display labels on the chapter, entry and paragraph", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const source = sources.find((s: { id: string }) => s.id === en);
  for (const entry of source.inventory.entries.slice(0, 3))
    entry.label = "Display label";
  w.save(sources, "sources");
  const result = w.pair();
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /Display label/);
});

for (const part of ["opening", "scaling"]) {
  test("limits an inventory gap to the " + part, (t) => {
    const w = workspace(t);
    const sources = w
      .load("sources")
      .filter((s: { id: string }) =>
        [
          en,
          de,
          revisedDe,
          splitEn,
          splitDe,
          timingEn,
          timingDe,
          "guide-rain-en",
          "guide-rain-de",
        ].includes(s.id),
      );
    const { inventory } = sources.find((s: { id: string }) => s.id === en);
    inventory.comparison.result = "open";
    inventory.comparison.gaps = [
      {
        part,
        status: "restricted",
        locator: inventory.entries[part === "opening" ? 2 : 3].locator,
        reason: "May no longer check this observation",
      },
    ];
    w.save(sources, "sources");
    beforeAssignment(w);
    const result = w.pair();
    if (part === "opening") {
      assert.equal(result.status, 1, result.stderr);
      assert.match(
        result.stderr,
        /original.*guide-v1-en-lantern.*order: expected a checked paragraph/,
      );
      assert.equal(result.stdout, "");
    } else {
      assert.equal(result.status, 0, result.stderr);
      assert.equal(JSON.parse(result.stdout).id, "ward-protection");
    }
  });
}

test("withholds the whole split on a gap at the last paragraph and retains the example", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const { inventory } = sources.find((s: { id: string }) => s.id === splitDe);
  inventory.comparison.result = "open";
  inventory.comparison.gaps = [
    {
      part: "increase",
      locator: inventory.entries.at(-1).locator,
      status: "restricted",
      reason: "Private detail",
    },
  ];
  w.save(sources, "sources");
  const scaling = w.check("alignment", splitEn, "ward", "2");
  assert.equal(scaling.status, 1);
  assert.equal(scaling.stdout, "");
  assert.match(scaling.stderr, /ward-scaling.*translation.parts\[1\].*order/);
  const example = w.check("alignment", splitDe, "wacht", "2");
  assert.equal(example.status, 0, example.stderr);
  assert.equal(JSON.parse(example.stdout).id, "ward-calculation");
  assert.doesNotMatch(
    example.stdout + example.stderr,
    /Private detail|one extra door/,
  );
});

test("requires a reviewed difference when the relocated example counts rounds instead of doors", (t) => {
  const w = workspace(t);
  const saved = w.load();
  const example = saved.pairs[2];
  example.translation.parts[0].observation = "The result is two rounds.";
  example.comparison.units = { original: "doors", translation: "rounds" };
  w.save(saved);
  const read = () => w.check("alignment", splitDe, "wacht", "2");
  const conflict = read();
  assert.equal(conflict.status, 1);
  assert.equal(conflict.stdout, "");
  assert.match(conflict.stderr, /ward-calculation.*units.*cannot agree/);
  const independent = w.check("alignment", splitDe, "wacht", "4");
  assert.equal(independent.status, 0, independent.stderr);
  assert.equal(JSON.parse(independent.stdout).id, "ward-scaling");
  const audit = w.check();
  assert.equal(audit.status, 1);
  assert.match(audit.stderr, /ward-calculation.*units.*cannot agree/);
  example.comparison.fidelity = "differs";
  example.comparison.reason =
    "Two rounds measure duration, whereas two doors count targets.";
  w.save(saved);
  const pending = read();
  assert.equal(pending.status, 1);
  assert.equal(pending.stdout, "");
  assert.match(pending.stderr, /ward-calculation.*repeat comparison/);
  const unaffected = w.check("alignment", splitDe, "wacht", "4");
  assert.equal(unaffected.status, 0, unaffected.stderr);
  assert.equal(unaffected.stdout, independent.stdout);
  example.basis = pending.stderr.match(/ ([a-f0-9]{64})$/m)?.[1];
  acceptReviews(example, pending.stderr);
  w.save(saved);
  const reviewed = read();
  assert.equal(reviewed.status, 0, reviewed.stderr);
  assert.deepEqual(JSON.parse(reviewed.stdout).comparison, example.comparison);
  assert.equal(
    w.check("alignment", splitEn, "ward", "3").stdout,
    reviewed.stdout,
  );
});

type Saved = ReturnType<ReturnType<typeof workspace>["load"]>;
const defects: [string, (saved: Saved) => void, RegExp][] = [
  [
    "an unchecked second paragraph",
    ({ pairs }) => delete pairs[1].translation.parts[1].observation,
    /ward-scaling.*translation.parts\[1\].observation: expected/,
  ],
  [
    "an inverted sequence",
    ({ pairs }) => pairs[1].translation.parts.reverse(),
    /ward-scaling.*translation.parts\[1\].order: expected distinct/,
  ],
  [
    "a reused German part in a different link",
    ({ pairs }) => (pairs[2].translation.parts[0].order = 4),
    /ward-calculation.*duplicate link.*guide-split-de order 4/,
  ],
  [
    "a foreign printing",
    ({ pairs }) => {
      pairs[0].original.scope = "beacon-v1-en-guard";
      pairs[0].original.item = "guard";
    },
    /original.*beacon-v1-en-guard.*scope: expected.*printing/,
  ],
  [
    "a broken reference",
    ({ pairs }) => {
      pairs[0].concordance = "missing";
    },
    /concordance: unknown/,
  ],
  [
    "a duplicate under a new ID",
    ({ pairs }) => {
      pairs.push({ ...pairs[0], id: "another" });
    },
    /pairs\[\d+\].*another.*duplicate link/,
  ],
  [
    "a claim without a review",
    ({ pairs }) => {
      pairs[0].comparison = { fidelity: "agrees" };
    },
    /comparison.ref: expected/,
  ],
  [
    "a reference without content",
    ({ pairs }) => {
      delete pairs[0].translation.observation;
    },
    /translation.observation: expected/,
  ],
  [
    "an unsupported change",
    ({ pairs }) => {
      pairs[0].comparison.fidelity = "differs";
    },
    /basis: repeat comparison/,
  ],
  [
    "an unrelated inventory item in the concordance",
    ({ concordances }) => {
      concordances[0].originalItem = "beacon";
    },
    /original.*item: expected.*concordance/,
  ],
];
for (const [description, corrupt, error] of defects) {
  test("locates " + description + " in lookup and general audit", (t) => {
    const w = workspace(t);
    const saved = w.load();
    corrupt(saved);
    w.save(saved);
    for (const result of [w.pair(), w.check()]) {
      assert.equal(result.status, 1, result.stderr);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /alignment\.yaml:pairs\[\d+\]/);
      assert.match(result.stderr, error);
    }
  });
}

for (const origin of [en, de]) {
  for (const kind of ["facts", "locators", "evidence"]) {
    test("requires separate " + kind + " permission for " + origin, (t) => {
      const w = workspace(t);
      const sources = w.load("sources");
      const source = sources.find((s: { id: string }) => s.id === origin);
      source.decisions = source.decisions.filter(
        (d: { use: string }) => d.use !== "alignment-" + kind,
      );
      w.save(sources, "sources");
      const result = w.pair();
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, new RegExp(origin + ".*decisions\\." + kind));
      assert.doesNotMatch(result.stderr, /lit lantern|Laternenwacht|FG-1-DE-A/);
    });
  }
}

test("checks printing evidence with a bounded German scope before inventory", (t) => {
  const w = workspace(t);
  const [, entry] = w.load().concordances;
  w.save({ concordances: [entry], pairs: [] });
  const sources = w.load("sources");
  const german = sources.find((s: Saved) => s.id === splitDe);
  const inventory = german.inventory;
  delete german.inventory;
  w.save(sources, "sources");
  const read = () => w.check("alignment-range", splitEn, "ward");
  const open = JSON.parse(read().stdout);
  assert.equal(open.translation.status, "unknown");
  assert.deepEqual(open.pairs, []);
  assert.deepEqual(open.absences, []);
  const current = w.check();
  assert.equal(current.status, 0, current.stderr);
  german.inventory = inventory;
  w.save(sources, "sources");
  assert.equal(w.check().status, 0);
  assert.equal(JSON.parse(read().stdout).translation.status, "partial");
});

for (const missing of ["permission", "matching scope", "matching copy"]) {
  test("checks printing evidence before inventory without " + missing, (t) => {
    const w = workspace(t);
    const [, entry] = w.load().concordances;
    const sources = w.load("sources");
    const german = sources.find((s: Saved) => s.id === splitDe);
    delete german.inventory;
    if (missing === "permission")
      german.decisions = german.decisions.filter(
        (d: Saved) => d.use !== "alignment-evidence",
      );
    else if (missing === "matching scope")
      german.inventoryScope.item = "another-entry";
    else entry.translation = "PRIVATE DIFFERENT PRINTING";
    w.save({ concordances: [entry], pairs: [] });
    w.save(sources, "sources");
    const audit = w.check();
    assert.equal(audit.status, 1);
    assert.match(
      audit.stderr,
      /concordances\[0\].*translation.*alignment-evidence/,
    );
    assert.doesNotMatch(audit.stderr, /PRIVATE/);
  });
}

function secondAssessment(source: Saved) {
  const copy = structuredClone(source);
  delete copy.inventory;
  delete copy.excerptParts;
  delete copy.excerptApproval;
  copy.id = "second-assessment";
  for (const capture of copy.captures)
    if (capture.from === source.id) capture.from = copy.id;
  for (const record of [...copy.terms, ...copy.evidence])
    if (record.appliesTo === source.id) record.appliesTo = copy.id;
  return copy;
}

function conflictingEvidence(
  w: ReturnType<typeof workspace>,
  origin: string,
  first: boolean,
) {
  const sources = w.load("sources");
  const other = secondAssessment(sources.find((s: Saved) => s.id === origin));
  const use = "alignment-evidence";
  other.decisions.push({
    id: "withdrawn",
    use,
    result: "excluded",
    supersedes: other.decisions.find((d: Saved) => d.use === use).id,
    reason: "PRIVATE second assessment",
  });
  w.save(first ? [other, ...sources] : [...sources, other], "sources");
  return () => w.save(sources, "sources");
}

for (const first of [true, false]) {
  const order = first ? "first" : "last";
  test(
    "blocks an ambiguous second candidate with the exclusion " + order,
    (t) => {
      const w = workspace(t);
      const saved = w.load();
      w.save({
        concordances: [saved.concordances[3]],
        pairs: saved.pairs.filter(
          (p: Saved) => p.concordance === "guide-revised",
        ),
        disputes: saved.disputes,
        durationCorrections: saved.durationCorrections,
      });
      const restoreSources = conflictingEvidence(w, splitEn, first);
      const audit = w.check();
      assert.equal(audit.status, 1, audit.stderr);
      assert.match(
        audit.stderr,
        /disputes\[0\]\.candidates\[1\].*unique assessment/,
      );
      const read = () => w.check("alignment-range", revisedDe, "wacht-revised");
      const reverse = () =>
        w.check("alignment-range", splitEn, "ward", "guide-revised");
      const scaling = () =>
        w.check("alignment", revisedDe, "wacht-revised", "1");
      const current = read();
      assert.equal(current.status, 0, current.stderr);
      const range = JSON.parse(current.stdout);
      assert.deepEqual(range.open, []);
      assert.deepEqual(range.resolved, []);
      assert.deepEqual(
        range.pairs.map((p: Saved) => p.id),
        ["ward-duration-revised"],
      );
      assert.deepEqual(range.translation.unchecked, [1]);
      for (const result of [audit, reverse(), scaling()]) {
        assert.equal(result.status, 1);
        assert.equal(result.stdout, "");
        assert.doesNotMatch(
          result.stderr + current.stderr + current.stdout,
          /PRIVATE|scaling-original|ward-revised-scaling|production sheet D2|corrected concordance D3/,
        );
      }
      restoreSources();
      assert.equal(w.check().status, 0);
      assert.equal(reverse().stdout, read().stdout);
      assert.equal(JSON.parse(scaling().stdout).id, "ward-revised-scaling");
    },
  );

  test(
    "blocks an ambiguous standalone correction with the exclusion " + order,
    (t) => {
      const w = workspace(t);
      const { durationCorrections } = w.load();
      durationCorrections[0].ref = "PRIVATE CORRECTION";
      w.save({ concordances: [], pairs: [], durationCorrections });
      const restoreSources = conflictingEvidence(w, en, first);
      const audit = w.check();
      assert.equal(audit.status, 1, audit.stderr);
      assert.equal(audit.stdout, "");
      assert.match(audit.stderr, /durationCorrections\[0\].*unique assessment/);
      assert.doesNotMatch(
        audit.stderr,
        /PRIVATE|printedRounds|governingRounds|r1c2/,
      );
      restoreSources();
      assert.equal(w.check().status, 0);
    },
  );
}

for (const origin of [splitEn, en]) {
  const candidate = origin === splitEn;
  test(
    "requires a unique assessment even for matching grants on a " +
      (candidate ? "candidate" : "correction"),
    (t) => {
      const w = workspace(t);
      const saved = w.load();
      const sources = w.load("sources");
      const other = secondAssessment(
        sources.find((s: Saved) => s.id === origin),
      );
      const record = candidate
        ? saved.disputes[0].candidates[1]
        : saved.durationCorrections[0];
      const diagnostic = candidate
        ? /disputes\[0\]\.candidates\[1\].*unique assessment/
        : /durationCorrections\[0\].*unique assessment/;
      sources.push(other);
      w.save(sources, "sources");
      for (const scope of [origin, other.id]) {
        record.scope = scope;
        w.save(saved);
        const audit = w.check();
        assert.equal(audit.status, 1);
        assert.match(audit.stderr, diagnostic);
        const unrelated = w.check("alignment-range", timingEn, "ward");
        assert.equal(unrelated.status, 0, unrelated.stderr);
        assert.equal(JSON.parse(unrelated.stdout).status, "complete");
      }
      record.scope = origin;
      w.save(saved);
      other.inventoryScope.item = "another-entry";
      w.save(sources, "sources");
      const unrelated = w.check();
      assert.equal(unrelated.status, 0, unrelated.stderr);
    },
  );
}

test("keeps an ambiguous second candidate out of an unresolved dispute", (t) => {
  const w = workspace(t);
  const saved = w.load();
  delete saved.disputes[0].resolution;
  saved.pairs = saved.pairs.filter(
    (p: Saved) => p.id !== "ward-revised-scaling",
  );
  w.save(saved);
  const restoreSources = conflictingEvidence(w, splitEn, false);
  const read = () => w.check("alignment-range", revisedDe, "wacht-revised");
  const current = read();
  assert.equal(current.status, 0, current.stderr);
  assert.deepEqual(JSON.parse(current.stdout).open, []);
  assert.doesNotMatch(
    current.stdout + current.stderr,
    /PRIVATE|scaling-original|production sheet D2/,
  );
  assert.equal(w.pair().status, 0);
  restoreSources();
  assert.deepEqual(JSON.parse(read().stdout).open, saved.disputes);
});

test("blocks only the disputed pair for an ambiguous second candidate in the full collection", (t) => {
  const w = workspace(t);
  const restoreSources = conflictingEvidence(w, splitEn, true);
  const scaling = () => w.check("alignment", en, "ward", "2", "guide-revised");
  const read = scaling();
  assert.equal(read.status, 1);
  assert.equal(read.stdout, "");
  assert.match(
    read.stderr,
    /disputes\[0\]\.candidates\[1\].*unique assessment/,
  );
  assert.equal(w.check("alignment", revisedDe, "wacht-revised", "2").status, 0);
  assert.equal(w.pair().status, 0);
  restoreSources();
  assert.equal(scaling().status, 0);
});

for (const excludedFirst of [false, true]) {
  test(
    "rejects ambiguous bounded evidence with " +
      (excludedFirst ? "excluded" : "usable") +
      " first",
    (t) => {
      const w = withdraw(t, splitDe, "alignment-evidence");
      const [, entry] = w.load().concordances;
      w.save({ concordances: [entry], pairs: [] });
      delete w.source.inventory;
      const usable = secondAssessment(w.source);
      usable.decisions.pop();
      if (excludedFirst) w.sources.push(usable);
      else w.sources.unshift(usable);
      w.save(w.sources, "sources");
      const audit = w.check();
      assert.equal(audit.status, 1, audit.stderr);
      assert.match(
        audit.stderr,
        /concordances\[0\].translation: expected a unique assessment/,
      );
      assert.doesNotMatch(audit.stderr, /PRIVATE|FG-S-DE/);
      const read = w.check("alignment-range", splitEn, "ward");
      assert.equal(read.status, 1);
      assert.equal(read.stdout, "");
    },
  );
}

for (const origin of [splitEn, splitDe]) {
  test(
    "isolates an ambiguous printing with and without inventory for " + origin,
    (t) => {
      const w = workspace(t);
      const sources = w.load("sources");
      const other = secondAssessment(
        sources.find((s: Saved) => s.id === origin),
      );
      for (const ordered of [
        [other, ...sources],
        [...sources, other],
      ]) {
        w.save(ordered, "sources");
        for (const args of [
          ["alignment-range", splitDe, "wacht"],
          ["alignment-range", splitEn, "ward"],
          ["alignment", splitDe, "wacht", "2"],
        ]) {
          const result = w.check(...args);
          assert.equal(result.status, 1, result.stderr);
          assert.equal(result.stdout, "");
          assert.match(result.stderr, /expected a unique assessment/);
        }
        const independent = w.pair();
        assert.equal(independent.status, 0, independent.stderr);
        assert.equal(JSON.parse(independent.stdout).id, "ward-protection");
      }
      w.save(sources, "sources");
      for (const [scope, item] of [
        [splitEn, "ward"],
        [splitDe, "wacht"],
      ]) {
        const read = w.check("alignment-range", scope, item);
        assert.equal(read.status, 0, read.stderr);
        assert.equal(JSON.parse(read.stdout).pairs.length, 3);
      }
    },
  );
}

test("reports unknown German coverage with only the English inventory", (t) => {
  const w = workspace(t);
  const saved = w.load();
  w.save({ concordances: [saved.concordances[1]], pairs: [] });
  w.save(
    w.load("sources").filter((s: { id: string }) => s.id === splitEn),
    "sources",
  );
  w.save(
    { concepts: [], variants: [], relationships: [], occurrences: [] },
    "variants",
  );
  const result = w.check("alignment-range", splitEn, "ward");
  assert.equal(result.status, 0, result.stderr);
  const range = JSON.parse(result.stdout);
  assert.equal(range.translation.status, "unknown");
  assert.deepEqual(range.pairs, []);
  assert.equal(range.status, "partial");
});

function partialReview(t: TestContext) {
  const w = workspace(t);
  const saved = w.load();
  const review = saved.reviews[0];
  const gap = review.questions[0];
  const resolution = gap.resolution;
  delete gap.resolution;
  const [scaling, example] = saved.pairs.splice(1, 2);
  const independent = {
    id: "check-trigger",
    original: 2,
    translation: 3,
    status: "deferred",
    locator: "Page 12 below the calculation",
    reason: "Trigger review deferred",
    needed: "Compare both trigger passages",
  };
  review.questions.push(independent);
  w.save(saved);
  return {
    ...w,
    saved,
    review,
    gap,
    resolution,
    example,
    scaling,
    independent,
  };
}

function readRestrictedQuestion(w: ReturnType<typeof workspace>) {
  const first = w.check("alignment-range", splitEn, "ward");
  const reverse = w.check("alignment-range", splitDe, "wacht");
  assert.equal(first.status, 0, first.stderr);
  assert.equal(reverse.status, 0, reverse.stderr);
  assert.equal(reverse.stdout, first.stdout);
  assert.doesNotMatch(
    first.stdout + first.stderr + reverse.stderr,
    /PRIVATE|blurred-calculation|immediately below the opening|Second view S6/,
  );
  const range = JSON.parse(first.stdout);
  assert.equal(range.status, "partial");
  assert.deepEqual(range.open[0], { status: "restricted" });
  assert.deepEqual(range.resolved, []);
  return range;
}

for (const [origin, index, side, order] of [
  [splitDe, 3, "translation", 2],
  [splitEn, 4, "original", 3],
] as const) {
  test("hides only the restricted question on " + side, (t) => {
    const w = partialReview(t);
    w.save({
      concordances: [w.saved.concordances[1]],
      pairs: w.saved.pairs.filter((p: Saved) => p.id === "split-opening"),
      reviews: [w.review],
    });
    const sources = w.load("sources");
    const source = sources.find((s: Saved) => s.id === origin);
    restrictInventory(source, index);
    // The trigger is still locatable, although the editor deferred its review.
    const [trigger] = source.inventory.comparison.examined.splice(3, 1);
    source.inventory.comparison.gaps.push({
      part: trigger.kind,
      locator: trigger.locator,
      status: "unexamined",
      reason: "Deferred",
    });
    w.save(sources, "sources");
    const range = readRestrictedQuestion(w);
    assert.deepEqual(range.open.slice(1), [w.independent]);
    assert.equal(range[side].positions.includes(order), false);
    assert.equal(range[side].unchecked.includes(order), false);
    assert.ok(range[side].unchecked.includes(w.independent[side]));
    assert.equal(range.pairs[0].id, "split-opening");
    const audit = w.check();
    assert.equal(audit.status, 0, audit.stderr);
    assert.doesNotMatch(
      audit.stdout + audit.stderr,
      /blurred-calculation|immediately below the opening/,
    );
  });
}

test("keeps a renewed question private until the restricted position is rechecked", (t) => {
  const w = withdraw(t, splitDe);
  const saved = w.load();
  const review = saved.reviews[0];
  const [question] = review.questions;
  delete question.resolution;
  const record = {
    concordances: [saved.concordances[1]],
    pairs: [],
    reviews: [review],
  };
  w.save(record);
  const comparison = structuredClone(w.source.inventory.comparison);
  restrictInventory(w.source, 3);
  w.save(w.sources, "sources");
  const read = () => w.check("alignment-range", splitEn, "ward");
  for (const result of [read(), w.check()]) {
    assert.doesNotMatch(
      result.stdout + result.stderr,
      /blurred-calculation|immediately below the opening/,
    );
  }
  question.renewal = restore(w);
  assert.deepEqual(JSON.parse(read().stdout).open, []);
  w.save(record);
  const range = readRestrictedQuestion(w);
  assert.deepEqual(range.translation.unchecked, [1, 3, 4]);
  assert.doesNotMatch(read().stdout, /Local review for restored/);
  w.source.inventory.comparison = comparison;
  w.save(w.sources, "sources");
  assert.deepEqual(JSON.parse(read().stdout).open, [question]);
  assert.equal(w.check().status, 0);
});

test("hides a restricted question when a pair reopens and restores it after inventory review", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const german = sources.find((s: Saved) => s.id === splitDe);
  const comparison = structuredClone(german.inventory.comparison);
  restrictInventory(german, 3);
  w.save(sources, "sources");
  const range = readRestrictedQuestion(w);
  assert.equal(range.pairs.length, 2);
  assert.deepEqual(range.translation.positions, [1, 3, 4]);
  const result = w.check("alignment", splitDe, "wacht", "2");
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.doesNotMatch(
    result.stderr,
    /PRIVATE|blurred-calculation|immediately below the opening/,
  );
  german.inventory.comparison = comparison;
  w.save(sources, "sources");
  const restored = JSON.parse(
    w.check("alignment-range", splitDe, "wacht").stdout,
  );
  assert.deepEqual(restored.resolved, w.load().reviews[0].questions);
  assert.equal(restored.pairs.length, 3);
});

test("resumes only the obscured calculation in a fresh process", (t) => {
  const w = partialReview(t);
  function read(scope = splitEn, item = "ward") {
    const result = w.check("alignment-range", scope, item);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  const first = read();
  assert.equal(first.status, "partial");
  assert.deepEqual(first.open, [w.gap, w.independent]);
  assert.deepEqual(
    first.pairs.map((p: { id: string }) => p.id),
    ["split-opening"],
  );
  assert.deepEqual(read(splitDe, "wacht"), first);
  assert.equal(w.check().status, 0);
  w.saved.pairs.push(w.example);
  w.gap.resolution = w.resolution;
  w.save(w.saved);
  const next = read(splitDe, "wacht");
  assert.deepEqual(next.open, [w.independent]);
  assert.deepEqual(next.resolved, [w.gap]);
  assert.deepEqual(next.pairs[0], first.pairs[0]);
  assert.equal(next.pairs[1].translation.parts[0].order, 2);
  assert.deepEqual(read(), next);
  assert.equal(w.check().status, 0);
});

for (const status of [
  "unexamined",
  "unreadable",
  "restricted",
  "deferred",
  "disputed",
]) {
  test("keeps a " + status + " match open without a transcription", (t) => {
    const w = partialReview(t);
    w.gap.status = status;
    w.save(w.saved);
    const result = w.check("alignment-range", splitDe, "wacht");
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout).open[0], w.gap);
  });
}

for (const [name, mutate, pattern] of [
  [
    "absence as an open reason",
    ({ gap }) => (gap.status = "missing"),
    /status: expected an open reason/,
  ],
  ["a missing next step", ({ gap }) => delete gap.needed, /needed: expected/],
  [
    "a resolution by the opening",
    ({ gap }) =>
      (gap.resolution = { pair: "split-opening", ref: "Wrong location" }),
    /resolution: expected a checked pair/,
  ],
  [
    "a resolution without evidence",
    ({ gap, example, saved }) => {
      gap.resolution = { pair: example.id };
      saved.pairs.push(example);
    },
    /resolution.ref: expected/,
  ],
  [
    "an unchecked passage",
    ({ review }) => {
      review.questions = [];
      review.result = "complete";
    },
    /cannot complete/,
  ],
  [
    "a matched open question",
    ({ saved, example }) => saved.pairs.push(example),
    /open position already matched/,
  ],
] as [string, (w: ReturnType<typeof partialReview>) => unknown, RegExp][]) {
  test("rejects " + name, (t) => {
    const w = partialReview(t);
    mutate(w);
    w.save(w.saved);
    const audit = w.check();
    assert.equal(audit.status, 1);
    assert.match(audit.stderr, pattern);
  });
}
for (const scope of [splitEn, splitDe]) {
  test("checks the far boundary before completing " + scope, (t) => {
    const w = workspace(t);
    const saved = w.load();
    saved.reviews[0].result = "complete";
    w.save(saved);
    const valid = w.check("alignment-range", splitEn, "ward");
    assert.equal(valid.status, 0, valid.stderr);
    assert.equal(JSON.parse(valid.stdout).status, "complete");
    const sources = w.load("sources");
    const { comparison } = sources.find(
      (s: { id: string }) => s.id === scope,
    ).inventory;
    comparison.result = "open";
    comparison.gaps = [
      {
        part: "end",
        locator: "Next entry",
        status: "unexamined",
        reason: "Boundary not checked",
      },
    ];
    w.save(sources, "sources");
    const audit = w.check();
    assert.equal(audit.status, 1);
    assert.match(audit.stderr, /cannot complete/);
    saved.reviews[0].result = "partial";
    w.save(saved);
    const partial = w.check();
    assert.equal(partial.status, 0, partial.stderr);
    for (const [origin, item] of [
      [splitEn, "ward"],
      [splitDe, "wacht"],
    ]) {
      const result = w.check("alignment-range", origin, item);
      assert.equal(result.status, 0, result.stderr);
      const range = JSON.parse(result.stdout);
      assert.equal(range.status, "partial");
      assert.deepEqual(range.pairs, JSON.parse(valid.stdout).pairs);
    }
  });
}

test("withholds open evidence without locator permission even before the first pair", (t) => {
  const w = partialReview(t);
  w.saved.pairs = w.saved.pairs.filter(
    (p: { concordance: string }) => p.concordance !== "guide-split",
  );
  w.save(w.saved);
  const sources = w.load("sources");
  const source = sources.find((s: { id: string }) => s.id === splitDe);
  source.decisions = source.decisions.filter(
    (d: { use: string }) => d.use !== "alignment-locators",
  );
  w.save(sources, "sources");
  const result = w.check("alignment-range", splitEn, "ward");
  assert.match(result.stderr, /guide-split-de.*alignment-locators/);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /immediately below|first view obscured|legible view/,
  );
  assert.equal(w.check().status, 1);
});

function timingWorkspace(t: TestContext) {
  const w = workspace(t);
  const saved = w.load();
  const duration = saved.pairs.find(
    (p: { id: string }) => p.id === "timing-value",
  );
  const [omission, addition] = saved.absences;
  const read = () => w.check("alignment-range", timingDe, "wacht");
  return { ...w, saved, duration, omission, addition, read };
}

function movedCondition(t: TestContext) {
  const w = timingWorkspace(t);
  const { duration, omission, saved } = w;
  saved.absences.shift();
  duration.original.parts.push(omission.original.parts[0]);
  duration.translation.parts[0].observation =
    "Steady light indoors gives three rounds of lantern protection.";
  duration.comparison = {
    ...duration.comparison,
    ref: "Simulated T8 review of German prose with the restriction restored",
    checked:
      "Steady light, count, unit and location condition of the marked cell",
    correspondence:
      "The prose combines the timing rule and its indoor qualification.",
    reason: "Both limit the three rounds of steady light to indoor use.",
  };
  w.save(saved);
  const pending = w.read();
  assert.match(pending.stderr, /timing-value.*repeat comparison/);
  duration.basis = pending.stderr.match(/timing-value.* ([a-f0-9]{64})$/m)?.[1];
  acceptReviews(duration, pending.stderr);
  w.save(saved);
  return w;
}

test("keeps the independent omission after resolving the original of the German timing prose", (t) => {
  const w = timingWorkspace(t);
  const { saved, duration } = w;
  saved.disputes.push({
    id: "timing-original",
    concordance: "guide-timing",
    translation: 1,
    locator: "FG-T-DE page 12, timing prose",
    reason: "The production sheet no longer identifies the source row.",
    question: "Which row supplied the count?",
    needed: "Corrected row reference",
    candidates: [
      {
        scope: timingEn,
        item: "ward",
        copyRef: "Lantern Press archive FG-T-EN",
        order: "timing/4",
        ref: "Lantern Press timing sheet T8",
      },
    ],
    resolution: {
      pair: duration.id,
      kind: "corrected-concordance",
      scope: timingEn,
      order: "timing/4",
      ref: "Lantern Press correction T9",
      reason: "T9 identifies the steady light row.",
    },
  });
  duration.comparison.ref = "Review T10 of the count and trigger after T9";
  w.save(saved);
  duration.basis = w
    .read()
    .stderr.match(/timing-value.* ([a-f0-9]{64})$/m)?.[1];
  w.save(saved);
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const range = JSON.parse(result.stdout);
  assert.equal(range.resolved[0].id, "timing-original");
  assert.deepEqual(
    range.absences.map((a: Saved) => a.id),
    ["indoor-restriction", "watchkeeper-example"],
    result.stderr,
  );
  assert.equal(range.status, "complete");
});

test("matches the moved indoor condition to the duration prose without reporting an omission", (t) => {
  const w = movedCondition(t);
  const result = w.check("alignment", timingEn, "ward", "timing/5");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    w.check("alignment", timingDe, "wacht", "1").stdout,
    result.stdout,
  );
  const match = JSON.parse(result.stdout);
  assert.equal(match.original.parts.at(-1).qualifies, "r1c2");
  assert.match(match.translation.parts[0].observation, /indoors/);
  assert.equal(match.comparison.fidelity, "agrees");
  const range = JSON.parse(w.read().stdout);
  assert.equal(range.status, "complete");
  assert.deepEqual(
    range.absences.map((a: { id: string }) => a.id),
    ["watchkeeper-example"],
  );
});

test("rejects two confirmed readings of the same note and preserves the independent illustration", (t) => {
  const w = movedCondition(t);
  w.saved.absences.push(w.omission);
  w.save(w.saved);
  const audit = w.check();
  assert.equal(audit.status, 1);
  assert.match(
    audit.stderr,
    /indoor-restriction.*contradictory.*guide-timing-en.*timing\/5.*timing-value/,
  );
  const range = JSON.parse(w.read().stdout);
  assert.equal(range.status, "partial");
  assert.deepEqual(range.pairs, []);
  assert.deepEqual(
    range.absences.map((a: { id: string }) => a.id),
    ["watchkeeper-example"],
  );
  assert.equal(w.check("alignment", timingEn, "ward", "timing/5").status, 1);
});

test("hides a restricted question about a cell while the parent table is restricted", (t) => {
  const w = timingWorkspace(t);
  const review = w.saved.reviews[1];
  review.result = "partial";
  review.questions = [
    {
      id: "table-question",
      original: "timing/5",
      translation: 2,
      status: "deferred",
      locator: "PRIVATE cell",
      reason: "PRIVATE reason",
      needed: "PRIVATE info",
    },
  ];
  const entry = w.saved.concordances.find(
    (c: Saved) => c.id === review.concordance,
  );
  w.save({ concordances: [entry], pairs: [], reviews: [review] });
  const sources = w.load("sources");
  restrictInventory(
    sources.find((s: Saved) => s.id === timingEn),
    2,
  );
  w.save(sources, "sources");
  const read = w.read();
  assert.equal(read.status, 0, read.stderr);
  assert.doesNotMatch(
    read.stdout + read.stderr,
    /PRIVATE|table-question|timing\/5/,
  );
  const range = JSON.parse(read.stdout);
  assert.deepEqual(range.open, [{ status: "restricted" }]);
  assert.deepEqual(range.original.positions, []);
  assert.deepEqual(range.original.unchecked, []);
});

test("hides a restricted question when a two-way absence reopens", (t) => {
  const w = timingWorkspace(t);
  w.saved.reviews[1].questions = [
    {
      id: "restricted-illustration",
      original: "timing/5",
      translation: 2,
      status: "unreadable",
      locator: "PRIVATE illustration",
      reason: "PRIVATE reason",
      needed: "PRIVATE info",
      resolution: {
        absences: ["indoor-restriction", "watchkeeper-example"],
        ref: "PRIVATE check",
      },
    },
  ];
  w.save(w.saved);
  const sources = w.load("sources");
  restrictInventory(
    sources.find((s: Saved) => s.id === timingDe),
    3,
  );
  w.save(sources, "sources");
  const read = w.read();
  assert.equal(read.status, 0, read.stderr);
  assert.doesNotMatch(
    read.stdout + read.stderr,
    /PRIVATE|restricted-illustration/,
  );
  const range = JSON.parse(read.stdout);
  assert.deepEqual(range.open, [{ status: "restricted" }]);
  assert.deepEqual(range.absences, []);
  assert.deepEqual(range.resolved, []);
  assert.equal(range.pairs[0].id, "timing-value");
});

test("keeps an unreadable continuation open until both searches have been reviewed", (t) => {
  const w = timingWorkspace(t);
  const review = w.saved.reviews[1];
  const gap = {
    id: "blurred-illustration",
    original: "timing/5",
    translation: 2,
    status: "unreadable",
    locator: "Page 12 below the timing paragraph",
    reason: "The continuation could contain the restriction.",
    needed: "A clear copy through the next spell",
  };
  review.questions = [gap];
  w.save(w.saved);
  const blocked = w.read();
  assert.match(blocked.stderr, /indoor-restriction.*open questions/);
  assert.deepEqual(JSON.parse(blocked.stdout).absences, []);
  const absences = w.saved.absences;
  w.saved.absences = [];
  review.result = "partial";
  w.save(w.saved);
  const partial = JSON.parse(w.read().stdout);
  assert.deepEqual(partial.open, [gap]);
  assert.equal(partial.pairs[0].id, "timing-value");
  assert.equal(w.check().status, 0);
  review.result = "complete";
  review.questions[0].resolution = {
    absences: ["indoor-restriction", "watchkeeper-example"],
    ref: "Clear T6 and T7 views reveal only the extra illustration.",
  };
  w.saved.absences = absences;
  w.save(w.saved);
  const resumed = w.read();
  assert.equal(resumed.status, 0, resumed.stderr);
  const range = JSON.parse(resumed.stdout);
  assert.equal(range.status, "complete");
  assert.deepEqual(range.resolved, review.questions);
  assert.deepEqual(range.pairs, partial.pairs);
});

for (const [label, change, reason] of [
  [
    "a missing relocation check",
    ({ omission }) => delete omission.comparison.relocations,
    /indoor-restriction.*relocations: expected/,
  ],
  [
    "an incomplete search",
    ({ addition }) => addition.original.parts.pop(),
    /watchkeeper-example.*original.*entire checked entry/,
  ],
  [
    "an unchecked German addition",
    ({ saved }) => saved.absences.pop(),
    /cannot complete/,
  ],
  [
    "an unchecked English note",
    ({ saved }) => saved.absences.shift(),
    /cannot complete/,
  ],
] as [string, (w: ReturnType<typeof timingWorkspace>) => void, RegExp][]) {
  test("rejects " + label, (t) => {
    const w = timingWorkspace(t);
    change(w);
    w.save(w.saved);
    const audit = w.check();
    assert.equal(audit.status, 1);
    assert.match(audit.stderr, reason);
  });
}

for (const resumed of [false, true])
  test(
    "preserves the independent example when the German end reopens " +
      (resumed ? "after resolving a gap" : "without a previous gap"),
    (t) => {
      const w = timingWorkspace(t);
      if (resumed) {
        w.saved.reviews[1].questions = [
          {
            id: "previous-gap",
            original: "timing/5",
            translation: 2,
            status: "unreadable",
            locator: "Page 12 illustration",
            reason: "First copy blurred",
            needed: "A second view",
            resolution: {
              absences: ["indoor-restriction", "watchkeeper-example"],
              ref: "Clear T6 and T7 views of the illustration.",
            },
          },
        ];
        w.save(w.saved);
        assert.equal(JSON.parse(w.read().stdout).status, "complete");
      }
      const sources = w.load("sources");
      const { comparison } = sources.find(
        (s: { id: string }) => s.id === timingDe,
      ).inventory;
      comparison.result = "open";
      comparison.gaps = [
        {
          part: "end",
          locator: "Next entry",
          status: "unexamined",
          reason: "Continuation possible",
        },
      ];
      w.save(sources, "sources");
      const result = w.read();
      assert.match(result.stderr, /indoor-restriction.*entire checked entry/);
      const range = JSON.parse(result.stdout);
      assert.equal(range.status, "partial");
      assert.equal(range.open.length, resumed ? 1 : 0);
      assert.deepEqual(
        range.absences.map((a: { id: string }) => a.id),
        ["watchkeeper-example"],
      );
    },
  );

for (const kind of ["row", "unit", "condition"])
  test("withholds a note with an unchecked " + kind, (t) => {
    const w = timingWorkspace(t);
    const sources = w.load("sources");
    const { entries, comparison } = sources.find(
      (s: { id: string }) => s.id === timingEn,
    ).inventory;
    comparison.result = "open";
    comparison.gaps = [
      {
        part: kind,
        locator: entries.find((e: { kind: string }) => e.kind === kind).locator,
        status: "unexamined",
        reason: "Value obscured",
      },
    ];
    w.save(sources, "sources");
    const result = w.read();
    assert.match(result.stderr, /indoor-restriction.*qualified cell/);
    assert.deepEqual(JSON.parse(result.stdout).absences, []);
  });

for (const kind of ["unit", "condition"])
  test(
    "requires a fresh note review after changing the " + kind + " locator",
    (t) => {
      const w = timingWorkspace(t);
      const sources = w.load("sources");
      const { entries, comparison } = sources.find(
        (s: { id: string }) => s.id === timingEn,
      ).inventory;
      for (const parts of [entries, comparison.examined])
        parts.find((e: { kind: string }) => e.kind === kind).locator =
          "Rechecked " + kind + " location";
      w.save(sources, "sources");
      const result = w.read();
      assert.match(result.stderr, /indoor-restriction.*repeat comparison/);
      assert.deepEqual(JSON.parse(result.stdout).absences, []);
    },
  );

for (const broken of ["unknown", "watchkeeper-example"]) {
  test(
    "withholds the unreferenced omission after resolving with " + broken,
    (t) => {
      const w = timingWorkspace(t);
      w.saved.reviews[1].questions = [
        {
          id: "previous-gap",
          original: "timing/5",
          translation: 2,
          status: "unreadable",
          locator: "Page 12 illustration",
          reason: "First copy blurred",
          needed: "A second view",
          resolution: {
            absences: [broken, "watchkeeper-example"],
            ref: "Second view",
          },
        },
      ];
      w.save(w.saved);
      const result = w.read();
      assert.match(result.stderr, /resolution: expected a checked absence/);
      const range = JSON.parse(result.stdout);
      assert.equal(range.status, "partial");
      assert.equal(range.open[0].id, "previous-gap");
      assert.deepEqual(
        range.absences.map((a: { id: string }) => a.id),
        ["watchkeeper-example"],
      );
      const note = w.check("alignment", timingEn, "ward", "timing/5");
      assert.equal(note.status, 1);
      assert.equal(note.stdout, "");
      const example = w.check("alignment", timingDe, "wacht", "2");
      assert.equal(JSON.parse(example.stdout).id, "watchkeeper-example");
      assert.equal(w.check().status, 1);
    },
  );
}
