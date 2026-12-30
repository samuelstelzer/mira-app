import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";
import { saveMaterialPass } from "./material-pass.fixture.ts";
import { assess } from "./assessment.ts";
import { checkVariants } from "./variants.ts";
import { checkReadingCoverage } from "./reading-coverage.ts";
import { checkCoverage } from "./coverage.ts";
import { checkTableCoverage } from "./table-coverage.ts";
import {
  readEditorialFile,
  coverageFile,
  file,
  variantFile,
} from "./source-file.ts";

function displayWorkspace(t: TestContext) {
  const w = propertyWorkspace(t, "coverage", "use-limits");
  const sources = w.load("sources");
  const [spell] = sources;
  const selections = w.load();
  const { ranges } = selections.find(
    (s: { id: string }) => s.id === "use-limits",
  );
  const [range] = ranges;
  function permit(output: "catalogue" | "targets") {
    const use = output === "targets" ? "target-display" : "catalogue";
    const terms = {
      ...spell.terms[1],
      id: use + "-notice",
      use,
      ref: "Simulated notice for " + use,
      material:
        output === "targets"
          ? "Qualified target requirements"
          : "Catalogue citation",
      restrictions: "Show only the assessed " + use,
      credit: "Cite copy and pages for " + use,
      changes: "Mark changes to " + use,
    };
    spell.terms.push(terms);
    const decision = "show-" + output;
    spell.decisions.push({
      id: decision,
      use,
      result: "usable",
      reason: "Simulated permission",
      termsRef: terms.id,
    });
    range[output] = {
      scope: spell.id,
      language: "en",
      use,
      ref: "test-" + output,
      support: "supported",
      decision,
      credit: terms.credit,
      changes: terms.changes,
      restrictions: terms.restrictions,
    };
  }
  function save() {
    w.save(sources, "sources");
    w.save(selections);
  }
  function read() {
    save();
    const run = w.read();
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stderr, "");
    assert.doesNotMatch(
      run.stdout,
      /SENTINEL|Lantern Ward|One extra recipient/,
    );
    return JSON.parse(run.stdout).ranges;
  }
  return {
    ...w,
    sources,
    spell,
    ranges,
    range,
    permit,
    saveSelection: save,
    readRanges: read,
  };
}

test("counts a permitted citation once despite two wording restrictions", (t) => {
  const w = displayWorkspace(t);
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const { ranges } = JSON.parse(run.stdout);
  assert.deepEqual(ranges[0].inventory.met, ["ward"]);
  assert.deepEqual(ranges[0].catalogue.open, ["ward"]);
  assert.deepEqual(ranges[0].wording.open, ["ward"]);
  assert.ok(ranges[0].wording.gaps.includes("storage open"));
  assert.ok(ranges[0].wording.gaps.includes("redistribution excluded"));
  assert.deepEqual(ranges[0].wording.pendingApprovalPositions, [1, 5, 6, 7, 8]);
  w.permit("catalogue");
  const [en, de] = w.readRanges();
  assert.deepEqual(en.catalogue.met, ["ward"]);
  assert.deepEqual(en.inventory, ranges[0].inventory);
  assert.deepEqual(en.wording, ranges[0].wording);
  assert.deepEqual(de, ranges[1]);
  assert.deepEqual(w.readRanges(), [en, de]);
});

test("storage alone leaves approval missing and redistribution excluded", (t) => {
  const w = displayWorkspace(t);
  w.permit("catalogue");
  const [before] = w.readRanges();
  w.spell.decisions.push({
    id: "resolved",
    use: "storage",
    result: "usable",
    supersedes: "disputed-storage",
    termsRef: "storage-notice",
    reason: "SENTINEL",
  });
  delete w.spell.excerptApproval;
  const [after] = w.readRanges();
  assert.deepEqual(after.catalogue, before.catalogue);
  assert.equal(after.wording.storage.result, "usable");
  assert.ok(after.wording.gaps.includes("approval missing"));
  assert.ok(after.wording.gaps.includes("redistribution excluded"));
  assert.equal(after.wording.counts.open, 1);
});

test("checks credit, restrictions, changes and support per output", (t) => {
  const w = displayWorkspace(t);
  w.permit("catalogue");
  w.permit("targets");
  const [before] = w.readRanges();
  assert.deepEqual(before.targets.met, ["ward"]);
  assert.deepEqual(before.targets.comparison, {
    variant: "v-lantern-ward",
    occurrence: "o-ward-first",
  });
  assert.deepEqual(before.catalogue.met, ["ward"]);
  delete w.range.catalogue.credit;
  w.range.targets.support = "unsupported";
  w.range.targets.changes = "SENTINEL";
  delete w.range.targets.restrictions;
  const [after] = w.readRanges();
  assert.deepEqual(after.catalogue.gaps, ["check credit"]);
  assert.deepEqual(after.targets.gaps, [
    "presentation unsupported",
    "check changes",
    "check restrictions",
  ]);
  assert.deepEqual(after.targets.open, ["ward"]);
  assert.deepEqual(after.wording, before.wording);
});

test("reveals no membership or diagnostics for a restricted inventory", (t) => {
  const w = displayWorkspace(t);
  w.permit("catalogue");
  w.permit("targets");
  const [before] = w.readRanges();
  const german = w.sources.find(
    (s: { id: string }) => s.id === w.ranges[1].scope,
  );
  german.decisions.push({
    id: "withdrawn",
    use: "inventory",
    supersedes: "record-inventory",
    result: "excluded",
    reason: "SENTINEL",
  });
  const [en, de] = w.readRanges();
  assert.deepEqual(en, before);
  assert.deepEqual(de, { expected: null, reason: "inventory excluded" });
  assert.doesNotMatch(w.read().stdout, /wacht|German|FG-1-DE|kap-b/i);
  const selections = w.load();
  selections.find((s: { id: string }) => s.id === "use-limits").unit =
    "variant";
  w.save(selections);
  const wrongUnit = w.read();
  assert.equal(wrongUnit.status, 1);
  assert.equal(wrongUnit.stdout, "");
  assert.doesNotMatch(
    wrongUnit.stderr,
    /wacht|German|FG-1-DE|kap-b|occurrences|observations/i,
  );
  german.inventory.entries[1].kind = "SENTINEL";
  w.saveSelection();
  const invalid = w.read();
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, "");
  assert.match(invalid.stderr, /sources\[\d+\]: invalid source assessment/);
  assert.doesNotMatch(
    invalid.stderr,
    /entries|wacht|SENTINEL|spell|chapter|page/i,
  );
  w.save([{ id: "use-limits", unit: "Spell" }]);
  assert.equal(w.read().stderr, invalid.stderr);
  w.save(null);
  assert.equal(w.read().stderr, invalid.stderr);
});

test("rejects duplicate or malformed target evidence in either order", (t) => {
  const w = displayWorkspace(t);
  w.permit("targets");
  w.saveSelection();
  const [ward] = w.load("requirements");
  const componentsOnly = { ...ward };
  delete componentsOnly.targets;
  for (const records of [
    [componentsOnly, ward],
    [ward, componentsOnly],
    [{ ...ward, targets: null }],
  ]) {
    w.save(records, "requirements");
    const run = w.read();
    assert.equal(run.status, 1);
    assert.equal(run.stdout, "");
    assert.match(run.stderr, /targets: recheck/);
  }
  w.save([componentsOnly], "requirements");
  const [en] = w.readRanges();
  assert.deepEqual(en.targets.gaps, ["check targets for this printing"]);
});

test("keeps a partial target display open and hides it on withdrawal", (t) => {
  const w = displayWorkspace(t);
  w.permit("targets");
  const records = w.load("requirements");
  const [ward] = records;
  ward.targets.distance = {
    order: 1,
    ref: "test",
    statement: "unknown",
    reason: "SENTINEL",
    needed: "SENTINEL",
    basis: "pending",
  };
  w.save(records, "requirements");
  w.saveSelection();
  const stale = w.read();
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /targets: recheck/);
  assert.doesNotMatch(stale.stderr, /SENTINEL|distance/);
  const comparison = w.check("requirements", ward.variant);
  const basis = comparison.stderr.match(/distance\.basis: .* ([a-f0-9]{64})/);
  assert.ok(basis, comparison.stderr);
  ward.targets.distance.basis = basis[1];
  w.save(records, "requirements");
  const [partial] = w.readRanges();
  assert.equal(partial.targets.partial, true);
  assert.deepEqual(partial.targets.open, ["ward"]);
  assert.deepEqual(partial.targets.gaps, ["verify distance"]);
  assert.deepEqual(
    partial.targets.parts.map((p: { status: string }) => p.status),
    ["confirmed", "confirmed", "unknown"],
  );
  w.spell.decisions.push({
    id: "withdrawn",
    use: "target-display",
    result: "excluded",
    supersedes: "show-targets",
    reason: "SENTINEL",
  });
  const [after] = w.readRanges();
  assert.deepEqual(after.targets.gaps, ["target-display excluded"]);
  assert.doesNotMatch(
    JSON.stringify(after.targets),
    /distance|partial|parts|confirmed/,
  );
  assert.deepEqual(after.catalogue, partial.catalogue);
});

test("withholds the original without revealing it through another display scope", (t) => {
  const w = displayWorkspace(t);
  w.permit("targets");
  const [, before] = w.readRanges();
  w.spell.decisions.push({
    id: "withdrawn",
    use: "inventory",
    result: "open",
    supersedes: "record-structure",
    reason: "SENTINEL",
    next: "SENTINEL",
  });
  const [en, de] = w.readRanges();
  assert.deepEqual(en, { expected: null, reason: "inventory open" });
  assert.deepEqual(de, before);
});

test("rejects duplicated ranges and cross-language presentation evidence", (t) => {
  const w = displayWorkspace(t);
  w.permit("catalogue");
  w.ranges[1].catalogue = w.range.catalogue;
  w.ranges.push(w.range);
  w.saveSelection();
  const run = w.read();
  assert.equal(run.status, 1);
  assert.match(run.stderr, /catalogue: expected a presentation review/);
  assert.match(run.stderr, /duplicate range/);
  assert.equal(run.stdout, "");
});

test("requires renewed presentation evidence after a change of decision", (t) => {
  const w = displayWorkspace(t);
  w.permit("catalogue");
  w.spell.decisions.push({
    ...w.spell.decisions.at(-1),
    id: "renewed",
    supersedes: "show-catalogue",
  });
  const [en] = w.readRanges();
  assert.deepEqual(en.catalogue.gaps, ["recheck current decision"]);
  w.range.catalogue.decision = "renewed";
  const [renewed] = w.readRanges();
  assert.deepEqual(renewed.catalogue.met, ["ward"]);
  assert.equal(renewed.catalogue.review, "test-catalogue");
});

function lensWithoutMinimum(t: TestContext) {
  const w = propertyWorkspace(t, "coverage", "property-gaps");
  const saved = w.load("requirements");
  const flare = saved.find(
    (r: { variant: string }) => r.variant === "v-coastal-flare",
  );
  const lens = flare.components.materials.lens;
  lens.minimum = {
    ref: "Simulated comparison F2, no minimum for the required lens",
    order: 1,
    statement: "no-minimum",
    basis: "pending",
  };
  w.save(saved, "requirements");
  const changed = w.check("requirements", flare.variant);
  assert.equal(changed.status, 1);
  lens.minimum.basis = changed.stderr.match(
    /lens\.minimum\.basis: .* ([a-f0-9]{64})/,
  )?.[1];
  assert.ok(lens.minimum.basis, changed.stderr);
  w.save(saved, "requirements");
  return w;
}

test("counts a required lens without a minimum separately from the set weight", (t) => {
  const w = lensWithoutMinimum(t);
  const read = w.read();
  assert.equal(read.status, 0, read.stderr);
  const { minimum, weight, combined } = JSON.parse(read.stdout);
  assert.equal(combined, undefined);
  assert.equal(minimum.kind, "spell");
  assert.equal(minimum.scope, "optics-v1-en-flare");
  assert.equal(minimum.expected, 1);
  assert.deepEqual(minimum.examined.met, ["v-coastal-flare"]);
  assert.deepEqual(minimum.settled.met, ["v-coastal-flare"]);
  assert.deepEqual(minimum.finding.material.value, ["lens"]);
  const details = minimum.finding.materials.lens;
  assert.equal(details.quantity.value.amount, 1);
  assert.equal(details.minimum.status, "absent");
  assert.equal(details.minimum.value, undefined);
  assert.equal(weight.expected, 1);
  assert.deepEqual(weight.settled.met, ["v-signal-rods"]);
});

test("keeps an illegible unit open until both set weights have been rechecked", (t) => {
  const w = lensWithoutMinimum(t);
  const records = w.load("weight");
  const rods = records[0];
  const initial = JSON.parse(w.read().stdout);
  rods.unit = {
    status: "unknown",
    reason: "Illegible unit in the weight heading.",
    needed: "A clearer copy of the heading on page 16.",
  };
  function compare() {
    w.save(records, "weight");
    const stale = w.read();
    assert.equal(stale.status, 1);
    assert.equal(stale.stdout, "");
    const without = stale.stderr.match(
      /withoutCase\.basis: repeat comparison ([a-f0-9]{64})/,
    );
    const withCase = stale.stderr.match(
      /withCase\.basis: repeat comparison ([a-f0-9]{64})/,
    );
    assert.ok(without && withCase, stale.stderr);
    rods.withoutCase.basis = without[1];
    w.save(records, "weight");
    const partial = w.read();
    assert.equal(partial.status, 1);
    assert.match(partial.stderr, /withCase\.basis/);
    assert.doesNotMatch(partial.stderr, /withoutCase\.basis/);
    rods.withCase.basis = withCase[1];
    w.save(records, "weight");
    const run = w.read();
    assert.equal(run.status, 0, run.stderr);
    assert.equal(w.read().stdout, run.stdout);
    return JSON.parse(run.stdout);
  }
  const open = compare();
  assert.deepEqual(open.minimum, initial.minimum);
  const { weight } = open;
  assert.equal(weight.kind, "equipment");
  assert.equal(weight.scope, "guide-v1-en-rods");
  assert.equal(weight.expected, 1);
  assert.deepEqual(weight.examined.met, ["v-signal-rods"]);
  assert.deepEqual(weight.settled.open, ["v-signal-rods"]);
  assert.deepEqual(weight.settled.counts, { met: 0, open: 1, inapplicable: 0 });
  assert.equal(weight.settled.complete, false);
  const { evidence, gaps, withoutCase, withCase } = weight.finding;
  assert.equal(evidence.table.id, "gear");
  assert.equal(evidence.row.cell, "r1c2");
  assert.equal(evidence.row.page, "16");
  assert.equal(evidence.unit.kind, "unit");
  assert.deepEqual(gaps, [{ part: "unit", ...rods.unit }]);
  assert.equal(withoutCase.amount, 2);
  assert.equal(withCase.amount, 3);
  assert.equal(withCase.note.qualifies, "r1c2");
  for (const partial of [withoutCase, withCase]) {
    assert.equal(partial.status, "unknown");
    assert.deepEqual(partial.quantity, { kind: "set", count: 4 });
    assert.equal(partial.unit, undefined);
  }
  assert.equal(w.check().status, 0);
  rods.unit = "lb";
  const closed = compare();
  assert.deepEqual(closed.minimum, open.minimum);
  assert.deepEqual(closed.weight.settled.met, ["v-signal-rods"]);
  assert.equal(closed.weight.finding.withCase.unit, "lb");
  assert.deepEqual(closed, initial);
});

test("keeps a restricted set in the denominator without exposing its observations", (t) => {
  const w = propertyWorkspace(t, "coverage", "property-gaps");
  const sources = w.load("sources");
  sources
    .find((s: { id: string }) => s.id === "guide-v1-en-rods")
    .decisions.push({
      id: "withdrawn",
      use: "weight",
      result: "excluded",
      supersedes: "record-weight",
      reason: "PRIVATE SENTINEL",
    });
  w.save(sources, "sources");
  const records = w.load("weight");
  records[0].unit = {
    status: "unknown",
    reason: "PRIVATE SENTINEL",
    needed: "PRIVATE SENTINEL",
  };
  w.save(records, "weight");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  assert.doesNotMatch(
    run.stdout + run.stderr,
    /PRIVATE SENTINEL|withoutCase|withCase/,
  );
  const { minimum, weight } = JSON.parse(run.stdout);
  assert.equal(minimum.finding.materials.lens.minimum.value.amount, 7);
  assert.equal(weight.expected, 1);
  assert.equal(weight.examined.counts.met, 1);
  assert.deepEqual(weight.settled.open, ["v-signal-rods"]);
  assert.equal(weight.finding.status, "restricted");
});

test("excludes only the minimum for a spell explicitly requiring no material", (t) => {
  const w = propertyWorkspace(t, "coverage", "property-gaps");
  const selections = w.load();
  selections.find((s: { id: string }) => s.id === "property-gaps").minimum =
    "v-harbour-signal";
  w.save(selections);
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const { minimum, weight } = JSON.parse(run.stdout);
  assert.equal(minimum.expected, 0);
  for (const outcome of [minimum.examined, minimum.settled]) {
    assert.deepEqual(outcome.inapplicable, ["v-harbour-signal"]);
    assert.equal(outcome.counts.met, 0);
  }
  assert.match(minimum.finding.minimum.reason, /no material/);
  assert.equal(weight.settled.counts.met, 1);
});

test("keeps a missing review unexamined and the set in scope", (t) => {
  const w = propertyWorkspace(t, "coverage", "property-gaps");
  w.save([], "weight");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const { weight } = JSON.parse(run.stdout);
  assert.equal(weight.expected, 1);
  assert.deepEqual(weight.examined.open, ["v-signal-rods"]);
  assert.deepEqual(weight.settled.open, ["v-signal-rods"]);
  assert.equal(weight.finding.status, "unexamined");
});

test("rejects a spell as the weight source without printing the input", (t) => {
  const w = propertyWorkspace(t, "coverage", "property-gaps");
  const selections = w.load();
  const selected = selections.find(
    (s: { id: string }) => s.id === "property-gaps",
  );
  selected.weight = selected.minimum;
  w.save(selections);
  const run = w.read();
  assert.equal(run.status, 1);
  assert.equal(run.stdout, "");
  assert.match(run.stderr, /coverage.weight.*equipment/);
});

test("reopens the closed pass and traces each count to its governing spell", (t) => {
  const w = propertyWorkspace(t, "coverage", "signal-kit");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const { unit, kind, review, combined, languages, ranges, findings } =
    JSON.parse(run.stdout);
  assert.equal(unit, "variant");
  assert.equal(kind, "spell");
  assert.deepEqual(review, { id: "signal-kit", status: "closed" });
  const flare = "v-coastal-flare",
    signal = "v-harbour-signal",
    hook = "v-ward-expedition",
    ward = "v-lantern-ward";
  assert.equal(combined.expected, 4);
  assert.deepEqual(combined.examined.met, [flare, signal, hook]);
  assert.deepEqual(combined.examined.open, [ward]);
  assert.deepEqual(combined.material.met, [flare, signal]);
  assert.deepEqual(combined.material.open, [hook, ward]);
  assert.deepEqual(combined.minimum.met, [flare]);
  assert.deepEqual(combined.minimum.open, [hook, ward]);
  assert.deepEqual(combined.minimum.inapplicable, [signal]);
  assert.equal(combined.minimum.expected, 3);
  assert.deepEqual(combined.reasons, { disputed: [hook], deferred: [ward] });
  assert.deepEqual(languages.en, combined);
  assert.equal(ranges[2].scope, "expedition-v1-en-ward");
  assert.deepEqual(ranges[2].material.open, [hook]);
  assert.equal(ranges[2].page, "24");
  assert.equal(ranges[3].page, "8");
  assert.equal(ranges[3].occurrence, "o-ward-first");
  assert.equal(findings[1].material.statement, "no-material");
  assert.match(findings[1].minimum.reason, /no material/i);
  assert.equal(findings[2].gaps[0].part, "brass-hook.minimum");
  assert.match(findings[2].gaps[0].needed, /publisher/i);
  assert.equal(findings[2].materials["brass-hook"].quantity.value.amount, 1);
  assert.equal(findings[3].gaps[0].part, "material");
  assert.match(findings[3].gaps[0].reason, /star sand/);
  assert.match(findings[3].gaps[0].needed, /page 8/);
  assert.equal(findings[3].materials, undefined);
  assert.equal(w.read().stdout, run.stdout);
});

test("review coverage separates unexamined, restricted and deferred questions", (t) => {
  const w = propertyWorkspace(t, "coverage", "signal-kit");
  const review = w.load("material-review");
  review.status = "open";
  w.save(review, "material-review");
  const sources = w.load("sources");
  sources
    .find((s: { id: string }) => s.id === "optics-v1-en-flare")
    .decisions.push({
      id: "withdraw",
      use: "requirements",
      supersedes: "record-components",
      result: "excluded",
      reason: "PRIVATE SENTINEL",
    });
  w.save(sources, "sources");
  w.save(
    w
      .load("requirements")
      .filter(
        (r: { variant: string }) =>
          !["v-harbour-signal", "v-coastal-flare"].includes(r.variant),
      ),
    "requirements",
  );
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  assert.doesNotMatch(run.stdout + run.stderr, /PRIVATE SENTINEL|lens/i);
  const { combined, findings } = JSON.parse(run.stdout);
  assert.deepEqual(combined.examined.met, [
    "v-coastal-flare",
    "v-ward-expedition",
  ]);
  assert.deepEqual(combined.examined.open, [
    "v-harbour-signal",
    "v-lantern-ward",
  ]);
  assert.deepEqual(combined.reasons, {
    restricted: ["v-coastal-flare"],
    unexamined: ["v-harbour-signal"],
    disputed: ["v-ward-expedition"],
    deferred: ["v-lantern-ward"],
  });
  assert.match(findings[0].gaps[0].needed, /permission/);
  assert.equal(combined.material.counts.open, 4);
  assert.equal(combined.minimum.expected, 4);
  assert.deepEqual(combined.minimum.counts, {
    met: 0,
    open: 4,
    inapplicable: 0,
  });
  const direct = w.check("material-review", "signal-kit");
  assert.deepEqual(JSON.parse(direct.stdout).counts, {
    selected: 4,
    examined: 2,
    settled: 0,
  });
  review.status = "closed";
  w.save(review, "material-review");
  const invalid = w.read();
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, "");
  assert.match(invalid.stderr, /entries\[1\].*missing requirements/);
});

test("review coverage withholds deferred notes after a permission withdrawal", (t) => {
  const w = propertyWorkspace(t, "coverage", "signal-kit");
  const sources = w.load("sources");
  const ward = sources.find(
    (s: { id: string }) => s.id === "guide-v1-en-lantern",
  );
  ward.decisions.push({
    id: "withdraw",
    use: "requirements",
    supersedes: "record-requirements",
    result: "excluded",
    reason: "PRIVATE SENTINEL",
  });
  w.save(sources, "sources");
  w.save(
    w
      .load("requirements")
      .filter((r: { variant: string }) => r.variant !== "v-lantern-ward"),
    "requirements",
  );
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const { combined, findings } = JSON.parse(run.stdout);
  assert.doesNotMatch(
    JSON.stringify(findings[3]),
    /star sand|PRIVATE SENTINEL|legible view/i,
  );
  assert.match(findings[3].needed, /permission/i);
  assert.deepEqual(combined.examined.open, ["v-lantern-ward"]);
  assert.deepEqual(combined.reasons.deferred, ["v-lantern-ward"]);
  assert.deepEqual(combined.reasons.restricted, ["v-lantern-ward"]);
  const direct = w.check("material-review", "signal-kit");
  assert.equal(direct.status, 0, direct.stderr);
  assert.doesNotMatch(
    direct.stdout + direct.stderr + run.stdout + run.stderr,
    /star sand|PRIVATE SENTINEL|legible view/i,
  );
});

test("review coverage retains both open parts when the deferred spell is examined", (t) => {
  const w = propertyWorkspace(t, "coverage", "signal-kit");
  const before = JSON.parse(w.read().stdout);
  const review = w.load("material-review");
  delete review.entries[3].deferred;
  w.save(review, "material-review");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const { combined, findings, ranges } = JSON.parse(run.stdout);
  assert.deepEqual(findings.slice(0, 3), before.findings.slice(0, 3));
  assert.deepEqual(ranges.slice(0, 3), before.ranges.slice(0, 3));
  assert.equal(combined.examined.complete, true);
  assert.deepEqual(combined.material, before.combined.material);
  assert.deepEqual(combined.minimum, before.combined.minimum);
  assert.deepEqual(combined.reasons, {
    disputed: ["v-ward-expedition"],
    unknown: ["v-lantern-ward"],
    silent: ["v-lantern-ward"],
  });
  assert.deepEqual(
    findings[3].gaps.map((g: { part: string }) => g.part),
    ["lens.consumption", "star-sand.minimum"],
  );
  assert.equal(
    findings[3].materials["star-sand"].consumption.value,
    "consumed",
  );
});

test("review coverage keeps a verified minimum when only consumption is open", (t) => {
  const w = propertyWorkspace(t, "coverage", "signal-kit");
  const pass = w.load("material-review");
  pass.entries = [{ variant: "v-ward-legacy" }];
  w.save(pass, "material-review");
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const { combined } = JSON.parse(result.stdout);
  assert.deepEqual(combined.minimum.met, ["v-ward-legacy"]);
  assert.deepEqual(combined.material.open, ["v-ward-legacy"]);
  assert.deepEqual(combined.reasons, { silent: ["v-ward-legacy"] });
});

test("review coverage rejects an unrelated selection without leaking its contents", (t) => {
  const w = propertyWorkspace(t, "coverage", "signal-kit");
  const saved = w.load();
  saved.find((s: { id: string }) => s.id === "signal-kit").review =
    "PRIVATE SENTINEL";
  w.save(saved);
  const run = w.read();
  assert.equal(run.status, 1);
  assert.equal(run.stdout, "");
  assert.match(run.stderr, /coverage.review/);
  assert.doesNotMatch(run.stderr, /PRIVATE SENTINEL/);
  assert.equal(w.read("ward-materials").status, 0);
});

test("counts 300 variants from their own persisted original comparisons", (t) => {
  const w = propertyWorkspace(t, "coverage", "fleet");
  saveMaterialPass(w);
  const run = w.read();
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr.slice(0, 1200));
  const { combined, findings, ranges } = JSON.parse(run.stdout);
  const ids = Array.from({ length: 300 }, (_, i) => "v-signal-" + (i + 1));
  assert.equal(combined.expected, 300);
  assert.deepEqual(combined.examined.met, ids);
  assert.equal(combined.examined.complete, true);
  assert.deepEqual(combined.material.met, ids.slice(0, 285));
  assert.deepEqual(combined.material.open, ids.slice(285));
  assert.deepEqual(combined.reasons, { unknown: ids.slice(285) });
  assert.equal(combined.minimum.expected, 260);
  assert.deepEqual(combined.minimum.counts, {
    met: 245,
    open: 15,
    inapplicable: 40,
  });
  assert.deepEqual(combined.minimum.met, ids.slice(0, 245));
  assert.deepEqual(combined.minimum.inapplicable, ids.slice(245, 285));
  assert.deepEqual(combined.minimum.open, ids.slice(285));
  for (const finding of findings.slice(245, 285)) {
    assert.equal(finding.material.statement, "no-material");
    assert.match(finding.minimum.reason, /no material/i);
  }
  assert.equal(
    new Set(ranges.map((r: { scope: string }) => r.scope)).size,
    300,
  );
  assert.equal(findings[299].gaps[0].part, "lens.minimum");
  assert.equal(findings[299].materials.lens.quantity.value.amount, 1);
  const reopened = w.read();
  assert.equal(reopened.status, 0, reopened.stderr.slice(0, 1200));
  assert.ok(reopened.stdout === run.stdout);
});

test("keeps the earlier German printing and a namesake outside the current official wording", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-reading");
  const checked = w.read();
  assert.equal(checked.status, 0, checked.stderr);
  const { officialWording, governing, offered } = JSON.parse(checked.stdout);
  assert.deepEqual(officialWording.open, ["v-lantern-ward"]);
  assert.equal(officialWording.printings.length, 1);
  const [printing] = officialWording.printings;
  assert.equal(printing.occurrence, "o-ward-german");
  assert.equal(printing.page, "12");
  assert.equal(printing.matches, false);
  assert.equal(governing.occurrence, "o-ward-first");
  assert.equal(offered, undefined);
  const selections = w.load();
  selections.find((s: { id: string }) => s.id === "ward-reading").variant =
    "v-harbour-signal";
  w.save(selections);
  const wrong = w.read();
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /coverage\.variant/);
  assert.equal(wrong.stdout, "");
});

test("tracks storage and approval separately for the German printing", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-reading");
  const read = () => {
    const checked = w.read();
    assert.equal(checked.status, 0, checked.stderr);
    assert.doesNotMatch(checked.stdout, /SENTINEL/);
    return JSON.parse(checked.stdout);
  };
  const before = read();
  const sources = w.load("sources");
  const german = sources.find(
    (s: { id: string }) => s.id === "guide-v1-de-wacht",
  );
  german.decisions.push({
    id: "withdrawn",
    use: "storage",
    result: "excluded",
    reason: "SENTINEL",
  });
  w.save(sources, "sources");
  const after = read();
  assert.deepEqual(after.original, before.original);
  assert.deepEqual(after.reading, before.reading);
  assert.deepEqual(after.governing, before.governing);
  assert.ok(before.officialWording.printings[0].gaps.includes("storage open"));
  const [printing] = after.officialWording.printings;
  assert.ok(printing.gaps.includes("storage excluded"));
  assert.ok(printing.gaps.includes("approval missing"));
  assert.deepEqual(printing.pendingApprovalPositions, [1, 2, 3]);
  assert.doesNotMatch(JSON.stringify(printing), /redistribution|presentation/);
});

for (const [id, scope, index] of [
  ["open-chapter", "guide-v1-en-chapter-two", 1],
  ["expected-tables", "guide-v1-en-chapter-five", 0],
  ["ward-materials", "guide-v1-de-wacht", 1],
] as const) {
  test("isolates a withdrawn inventory in " + id, (t) => {
    const w = propertyWorkspace(t, "coverage", id);
    const before = JSON.parse(w.read().stdout);
    const sources = w.load("sources");
    const source = sources.find((s: { id: string }) => s.id === scope);
    source.decisions.push({
      id: "withdrawn",
      use: "inventory",
      supersedes: source.inventory.decision,
      result: "excluded",
      reason: "SENTINEL",
    });
    w.save(sources, "sources");
    const run = w.read();
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stderr, "");
    assert.ok(!run.stdout.includes(scope));
    assert.doesNotMatch(run.stdout, /SENTINEL|german-lens|FG-1-DE-A p\. 12/);
    const after = JSON.parse(run.stdout);
    for (const [i, range] of after.ranges.entries()) {
      if (i === index)
        assert.deepEqual(range, {
          expected: null,
          reason: "inventory excluded",
        });
      else assert.deepEqual(range, before.ranges[i]);
    }
    if (id === "expected-tables") return;
    assert.equal(after.combined.expected, null);
    if (id === "open-chapter") {
      assert.deepEqual(after.members, before.members.slice(0, 1));
      assert.deepEqual(after.combined.inventory.met, ["ward"]);
      assert.equal(after.combined.inventory.complete, undefined);
    } else {
      assert.deepEqual(after.languages, { en: before.languages.en });
      assert.deepEqual(
        after.combined.material.open,
        before.combined.material.open,
      );
      assert.equal(after.combined.material.complete, undefined);
    }
  });
}

test("keeps the language total open when one of two English inventories is restricted", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const saved = w.load().find((s: { id: string }) => s.id === "ward-materials");
  const legacy = saved.ranges[3];
  saved.ranges = [
    legacy,
    {
      scope: "optics-v1-en-flare",
      item: "flare",
      rulesEdition: "2024",
      revision: "First printing",
    },
  ];
  w.save([saved]);
  const before = JSON.parse(w.read().stdout);
  assert.equal(before.languages.en.expected, 2);
  assert.equal(before.languages.en.material.counts.met, 1);
  const sources = w.load("sources");
  const source = sources.find((s: { id: string }) => s.id === legacy.scope);
  source.decisions.push({
    id: "withdrawn",
    use: "inventory",
    supersedes: source.inventory.decision,
    result: "excluded",
    reason: "SENTINEL",
  });
  w.save(sources, "sources");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  assert.doesNotMatch(
    run.stdout + run.stderr,
    /SENTINEL|threshold-v1-en-ward|v-ward-legacy|old-ward/,
  );
  const after = JSON.parse(run.stdout);
  assert.deepEqual(after.ranges[1], before.ranges[1]);
  assert.equal(after.ranges[1].material.complete, true);
  for (const group of [after.combined, after.languages.en]) {
    assert.deepEqual(group.material.met, ["v-coastal-flare"]);
    assert.equal(group.expected, null);
    assert.equal(group.material.complete, undefined);
  }
});

test("preserves the independent legacy spell when the governing inventory is restricted", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const before = JSON.parse(w.read().stdout);
  const sources = w.load("sources");
  const [source] = sources;
  source.decisions.push({
    id: "withdrawn",
    use: "inventory",
    supersedes: source.inventory.decision,
    result: "excluded",
    reason: "SENTINEL",
  });
  w.save(sources, "sources");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  assert.doesNotMatch(
    run.stdout + run.stderr,
    /SENTINEL|guide-v1-en-lantern|v-lantern-ward|o-ward-first/,
  );
  const after = JSON.parse(run.stdout);
  assert.deepEqual(after.ranges[0], {
    expected: null,
    reason: "inventory excluded",
  });
  assert.deepEqual(after.ranges[3], before.ranges[3]);
  assert.deepEqual(after.findings, [before.findings[1]]);
  for (const index of [1, 2]) {
    const range = after.ranges[index];
    assert.equal(range.scope, before.ranges[index].scope);
    assert.equal(range.assignment.status, "restricted");
    assert.equal(range.expected, null);
    assert.deepEqual(range.variants, []);
  }
  assert.deepEqual(after.combined.variants, ["v-ward-legacy"]);
  for (const group of [
    after.combined,
    after.languages.de,
    after.languages.en,
  ]) {
    assert.equal(group.expected, null);
    assert.equal(group.material.complete, undefined);
  }
  const catalogue = w.load("variants");
  catalogue.occurrences.find(
    (o: { id: string }) => o.id === "o-ward-reprint",
  ).printing.original = "unknown";
  w.save(catalogue, "variants");
  const broken = w.read();
  assert.equal(broken.status, 1);
  assert.equal(broken.stdout, "");
  assert.doesNotMatch(broken.stderr, /SENTINEL|guide-v1-en-lantern/);
});

for (const use of ["inventory", "identity"] as const) {
  test(
    "keeps all independent ranges through renewal of the original " + use,
    (t) => {
      const w = propertyWorkspace(t, "coverage", "ward-materials");
      const before = JSON.parse(w.read().stdout);
      const sources = w.load("sources");
      const [original] = sources;
      const previous = original.decisions.find(
        (d: { use: string }) => d.use === use,
      );
      const catalogue = w.load("variants");
      const [first, german, reprint] = catalogue.occurrences;
      function read() {
        const run = w.read();
        assert.equal(run.status, 0, run.stderr);
        assert.equal(run.stderr, "");
        assert.doesNotMatch(run.stdout, /SENTINEL/);
        const result = JSON.parse(run.stdout);
        assert.equal(result.ranges.length, 4);
        assert.deepEqual(result.ranges[3], before.ranges[3]);
        assert.deepEqual(result.findings.at(-1), before.findings[1]);
        return result;
      }
      function pending(status: "restricted" | "unverified", cause: RegExp) {
        const result = read();
        assert.deepEqual(result.combined.variants, ["v-ward-legacy"]);
        assert.deepEqual(result.findings, [before.findings[1]]);
        for (const group of [
          result.combined,
          result.languages.en,
          result.languages.de,
        ]) {
          assert.equal(group.expected, null);
          assert.equal(group.material.complete, undefined);
        }
        for (const range of result.ranges.slice(0, 3)) {
          assert.equal(range.expected, null);
          if (!range.scope) continue;
          assert.equal(range.assignment.status, status);
          assert.match(range.assignment.reason, cause);
          assert.match(range.assignment.needed, /recheck/i);
          assert.deepEqual(range.variants, []);
        }
        assert.doesNotMatch(
          JSON.stringify(result),
          /v-lantern-ward|o-ward-first|german-lens/,
        );
        return result.ranges[0];
      }
      original.decisions.push({
        id: "withdrawn",
        use,
        supersedes: previous.id,
        result: "excluded",
        reason: "SENTINEL",
      });
      w.save(sources, "sources");
      const withdrawn = pending("restricted", new RegExp(use));
      if (use === "inventory")
        assert.deepEqual(withdrawn, {
          expected: null,
          reason: "inventory excluded",
        });
      else assert.equal(withdrawn.assignment.status, "restricted");
      original.decisions.push({
        ...previous,
        id: "renewed",
        supersedes: "withdrawn",
      });
      w.save(sources, "sources");
      if (use === "inventory") {
        assert.deepEqual(pending("unverified", /inventory/), {
          expected: null,
          reason: "recheck inventory",
        });
        original.inventory.decision = "renewed";
        w.save(sources, "sources");
      }
      const unverified = pending("unverified", /identity/);
      assert.equal(unverified.assignment.status, "unverified");
      if (use === "inventory") {
        for (const change of ["missing", "foreign", "unlinked"]) {
          const invalid = structuredClone(catalogue);
          const [origin, , dependent] = invalid.occurrences;
          if (change === "missing") invalid.occurrences.splice(2, 1);
          if (change === "foreign")
            origin.comparison.copyRef = dependent.comparison.copyRef;
          if (change === "unlinked")
            dependent.printing.original = "o-ward-legacy";
          w.save(invalid, "variants");
          const bad = w.read();
          assert.equal(bad.status, 1, change);
          assert.equal(bad.stdout, "");
          assert.doesNotMatch(bad.stderr, /SENTINEL/);
        }
        w.save(catalogue, "variants");
      }
      const identity = w.check("identity", original.id, first.item);
      assert.equal(identity.status, 0, identity.stderr);
      first.comparison.basis = JSON.parse(identity.stdout).basis;
      if (use === "identity") first.comparison.decision = "renewed";
      w.save(catalogue, "variants");
      const confirmed = w.check("variant", first.variant);
      assert.equal(confirmed.status, 0, confirmed.stderr);
      const { originalBasis } = JSON.parse(confirmed.stdout);
      for (const [index, relation] of catalogue.relationships.entries()) {
        const line = confirmed.stderr
          .split("\n")
          .find((s) =>
            s.includes(
              "relationships[" + index + "].basis: repeat option comparison",
            ),
          );
        if (line) relation.basis = line.match(/[a-f0-9]{64}/)?.[0];
      }
      const resuming = read();
      assert.equal(resuming.ranges[0].assignment.occurrence, first.id);
      assert.deepEqual(resuming.combined.unresolved, [
        german.scope,
        reprint.scope,
      ]);
      assert.equal(resuming.findings[0].status, "open");
      assert.equal(resuming.findings[0].materials, undefined);
      assert.match(resuming.findings[0].gaps[0].needed, /recheck/i);
      german.printing.originalBasis = originalBasis;
      w.save(catalogue, "variants");
      const one = read();
      assert.equal(one.languages.de.expected, 1);
      assert.equal(one.languages.en.expected, null);
      assert.deepEqual(one.combined.unresolved, [reprint.scope]);
      reprint.printing.originalBasis = originalBasis;
      w.save(catalogue, "variants");
      const all = read();
      assert.equal(all.combined.expected, 2);
      assert.deepEqual(all.combined.unresolved, []);
      assert.deepEqual(all.combined.material.met, []);
      const records = w.load("requirements");
      const { material, materials } = records[0].components;
      if (use === "inventory") {
        const bad = structuredClone(records);
        bad[0].components.materials.lens.minimum.comparison.evidence =
          "unrelated";
        w.save(bad, "requirements");
        const mismatched = w.read();
        assert.equal(mismatched.status, 1);
        assert.equal(mismatched.stdout, "");
        assert.match(
          mismatched.stderr,
          /lens\.minimum\.comparison\.decision: expected current schedule permission/,
        );
        w.save(records, "requirements");
      }
      // Simulate fresh comparisons in the order required by the original:
      // material list, its individual facts, schedule and optional translation.
      for (const step of ["list", "facts", "schedule", "translation"]) {
        const check = w.check("requirements", first.variant);
        assert.equal(check.status, 1, check.stderr);
        function basis(key: string) {
          const line = check.stderr
            .split("\n")
            .find((s) => s.includes("." + key + ".basis: repeat comparison"));
          const match = line?.match(/[a-f0-9]{64}/);
          assert.ok(match, key + " " + check.stderr);
          return match[0];
        }
        const supplement = materials.lens.minimum.comparison;
        if (step === "list") material.basis = basis("material");
        if (step === "facts")
          for (const item of Object.keys(materials))
            for (const key of Object.keys(materials[item]))
              materials[item][key].basis = basis(item + "." + key);
        if (step === "schedule")
          supplement.basis = basis("lens.minimum.comparison");
        if (step === "translation")
          supplement.translation.basis = basis(
            "lens.minimum.comparison.translation",
          );
        w.save(records, "requirements");
        const resumed = read();
        assert.equal(resumed.combined.expected, 2);
        if (step === "list" || step === "facts") {
          assert.equal(resumed.findings[0].materials, undefined);
          assert.equal(resumed.findings[0].gaps[0].status, "unverified");
        }
      }
      const restored = read();
      assert.deepEqual(restored.combined, before.combined);
      assert.deepEqual(restored.findings, before.findings);
      assert.deepEqual(read(), restored);
      // Renewal must not hide a different defect in a fully restored selection.
      function rejectDamage(part: string, diagnostic: RegExp) {
        const run = w.read();
        assert.equal(run.status, 1, part);
        assert.equal(run.stdout, "");
        assert.match(run.stderr, diagnostic);
        assert.doesNotMatch(run.stderr, /SENTINEL|missing-id/);
      }
      const wrongDecisions = [original.inventory.decision, "missing-id"];
      if (use === "identity") wrongDecisions.push(previous.id);
      for (const decision of wrongDecisions) {
        const broken = structuredClone(catalogue);
        broken.occurrences[0].comparison.decision = decision;
        w.save(broken, "variants");
        rejectDamage("identity decision " + decision, /ranges\[0\]\.scope/);
      }
      w.save(catalogue, "variants");
      const predecessor = records.find(
        (r: { variant: string }) => r.variant === "v-ward-legacy",
      );
      for (const part of [
        "material",
        "lens.quantity",
        "lens.minimum.comparison",
      ] as const) {
        const broken = structuredClone(records);
        const { material, materials } = broken[0].components;
        const target = {
          material,
          "lens.quantity": materials.lens.quantity,
          "lens.minimum.comparison": materials.lens.minimum.comparison,
        }[part];
        target.basis = predecessor.components.material.basis;
        w.save(broken, "requirements");
        rejectDamage("foreign basis in " + part, /\.basis: repeat comparison/);
      }
      w.save(records, "requirements");
      if (use === "inventory") {
        reprint.printing.reason = "SENTINEL";
        w.save(catalogue, "variants");
        rejectDamage("changed reprint", /ranges\[2\]\.scope/);
      }
    },
  );
}

function renewedReprint(t: TestContext) {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const catalogue = w.load("variants");
  const [, german, reprint] = catalogue.occurrences;
  const sources = w.load("sources");
  const source = sources.find((s: { id: string }) => s.id === reprint.scope);
  const decision = source.decisions.find(
    (d: { use: string }) => d.use === "identity",
  );
  source.decisions.push({
    id: "withdrawn",
    use: "identity",
    result: "excluded",
    reason: "SENTINEL",
    supersedes: decision.id,
  });
  w.save(sources, "sources");
  function assignment() {
    const run = w.read();
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stderr, "");
    assert.doesNotMatch(run.stdout, /SENTINEL/);
    const report = JSON.parse(run.stdout);
    assert.deepEqual(report.combined.variants, [
      "v-lantern-ward",
      "v-ward-legacy",
    ]);
    return report.ranges[2].assignment;
  }
  assert.equal(assignment().status, "restricted");
  source.decisions.push({
    ...decision,
    id: "renewed",
    supersedes: "withdrawn",
  });
  w.save(sources, "sources");
  assert.equal(assignment().status, "unverified");
  reprint.comparison.decision = "renewed";
  reprint.comparison.basis = JSON.parse(
    w.check("identity", source.id, reprint.item).stdout,
  ).basis;
  w.save(catalogue, "variants");
  assert.equal(assignment().status, "unverified");
  const match = w
    .check("variant", reprint.variant)
    .stderr.match(/localBasis: .* ([a-f0-9]{64})/);
  assert.ok(match);
  const previousLocal = reprint.printing.localBasis;
  reprint.printing.localBasis = match[1];
  w.save(catalogue, "variants");
  assert.equal(assignment().occurrence, reprint.id);
  return { w, catalogue, sources, german, previousLocal };
}

test("rejects a damaged reprint after its own identity comparison was renewed", (t) => {
  const { w, catalogue, german } = renewedReprint(t);
  for (const field of ["reason", "localBasis"]) {
    const damaged = structuredClone(catalogue);
    damaged.occurrences[2].printing[field] =
      field === "reason" ? "SENTINEL" : german.printing.localBasis;
    w.save(damaged, "variants");
    const run = w.read();
    assert.equal(run.status, 1, field);
    assert.equal(run.stdout, "");
    assert.match(run.stderr, /ranges\[2\]\.scope/);
    assert.doesNotMatch(run.stderr, /SENTINEL/);
  }
});

for (const blocked of ["original", "reprint"] as const) {
  test(
    "checks the accessible comparison when blocked on the " + blocked,
    (t) => {
      const { w, catalogue, sources, german, previousLocal } =
        renewedReprint(t);
      const saved = w.load();
      const selection = saved.find(
        (s: { id: string }) => s.id === "ward-materials",
      );
      const separate = "predecessor-only";
      w.save([
        ...saved,
        { ...selection, id: separate, ranges: [selection.ranges[3]] },
      ]);
      const predecessor = w.read(separate);
      assert.equal(predecessor.status, 0, predecessor.stderr);
      const baseline = JSON.parse(w.read().stdout);
      const index = blocked === "original" ? 0 : 2;
      const { scope } = catalogue.occurrences[index];
      for (const step of ["inventory", "recheck", "identity"]) {
        const current = structuredClone(sources);
        const source = current.find((s: { id: string }) => s.id === scope);
        const use = step === "recheck" ? "inventory" : step;
        const prior = source.decisions.findLast(
          (d: { use: string }) => d.use === use,
        );
        source.decisions.push({
          id: "suspended",
          use,
          supersedes: prior.id,
          result: "excluded",
          reason: "SENTINEL",
        });
        if (step === "recheck")
          source.decisions.push({
            ...prior,
            id: "restored",
            supersedes: "suspended",
          });
        w.save(current, "sources");
        w.save(catalogue, "variants");
        const intact = w.read();
        assert.equal(intact.status, 0, intact.stderr);
        assert.equal(intact.stderr, "");
        assert.doesNotMatch(intact.stdout, /SENTINEL/);
        const report = JSON.parse(intact.stdout);
        assert.equal(report.combined.expected, null);
        assert.equal(report.languages.en.expected, null);
        assert.deepEqual(report.ranges[3], baseline.ranges[3]);
        assert.deepEqual(report.findings.at(-1), baseline.findings[1]);
        if (use === "inventory") {
          assert.ok(!intact.stdout.includes(scope));
          assert.deepEqual(report.ranges[index], {
            expected: null,
            reason:
              step === "recheck" ? "recheck inventory" : "inventory excluded",
          });
        } else
          assert.equal(report.ranges[index].assignment.status, "restricted");
        if (blocked === "original") {
          assert.equal(
            report.ranges[2].assignment.status,
            step === "recheck" ? "unverified" : "restricted",
          );
          assert.deepEqual(report.combined.variants, ["v-ward-legacy"]);
        } else {
          assert.deepEqual(report.ranges[0], baseline.ranges[0]);
          assert.deepEqual(report.findings, baseline.findings);
        }

        const defects =
          blocked === "original"
            ? ["localBasis", "reason", "decision", "copyRef", "corrections"]
            : ["originalBasis", "copyRef", "corrections"];
        for (const defect of defects) {
          const broken = structuredClone(catalogue);
          const reprint = broken.occurrences[2];
          const accessible = broken.occurrences[blocked === "original" ? 2 : 0];
          if (defect === "copyRef")
            accessible.comparison.copyRef = german.comparison.copyRef;
          else if (defect === "corrections")
            accessible.comparison.corrections =
              blocked === "original" ? ["e1"] : [];
          else if (defect === "decision")
            reprint.comparison.decision = "unknown-id";
          else
            reprint.printing[defect] =
              defect === "reason" ? "SENTINEL" : german.printing.localBasis;
          w.save(broken, "variants");
          const run = w.read();
          assert.equal(run.status, 1, step + " " + defect);
          assert.equal(run.stdout, "");
          const other = w.read(separate);
          assert.equal(
            other.status,
            0,
            step + " " + defect + " " + other.stderr,
          );
          assert.equal(other.stderr, "");
          assert.equal(other.stdout, predecessor.stdout);
          assert.match(
            run.stderr,
            /ranges\[2\]\.scope: invalid printing comparison/,
          );
          if (blocked === "reprint" && defect !== "originalBasis") {
            assert.match(
              run.stderr,
              /ranges\[0\]\.scope: invalid printing comparison/,
            );
            assert.match(
              run.stderr,
              /ranges\[1\]\.scope: invalid printing comparison/,
            );
          }
          assert.doesNotMatch(run.stderr, /SENTINEL|unknown-id/);
          assert.ok(!run.stderr.includes(scope));
        }
        if (step !== "identity") continue;

        // A comparison that matches the actual previous decision is still valid
        // evidence for an open review, even with its counterpart restricted.
        if (blocked === "original") {
          catalogue.occurrences[2].printing.localBasis = previousLocal;
        } else {
          const [original] = current;
          const identity = original.decisions.find(
            (d: { use: string }) => d.use === "identity",
          );
          original.decisions.push({
            ...identity,
            id: "new-identity",
            supersedes: identity.id,
          });
          w.save(current, "sources");
        }
        w.save(catalogue, "variants");
        const pending = w.read();
        assert.equal(pending.status, 0, pending.stderr);
        assert.equal(pending.stderr, "");
        const result = JSON.parse(pending.stdout);
        assert.equal(result.ranges[2].assignment.status, "restricted");
        assert.equal(result.combined.expected, null);
        assert.deepEqual(result.findings, [baseline.findings[1]]);
      }
    },
  );
}

test("isolates occurrence references across coverage readers and keeps strict audits", (t) => {
  const w = displayWorkspace(t);
  w.permit("targets");
  w.saveSelection();
  const catalogue = w.load("variants");
  for (const [occurrence, dependent, independent] of [
    [
      "o-ward-first",
      [
        "ward-materials",
        "ward-reading",
        "ward-effects",
        "use-limits",
        "signal-kit",
      ],
      ["property-gaps", "ward-reassessment"],
    ],
    [
      "o-ward-german",
      ["ward-reading", "ward-materials"],
      ["ward-effects", "use-limits"],
    ],
    [
      "o-ward-reprint",
      ["ward-materials"],
      [
        "ward-reading",
        "ward-effects",
        "use-limits",
        "signal-kit",
        "property-gaps",
        "ward-reassessment",
      ],
    ],
    [
      "o-rods",
      ["ward-reassessment", "property-gaps"],
      ["ward-materials", "signal-kit", "ward-reading"],
    ],
  ] as const) {
    const damaged = structuredClone(catalogue);
    const record = damaged.occurrences.find(
      (o: { id: string }) => o.id === occurrence,
    );
    assert.ok(record, occurrence);
    record.comparison.copyRef = "SENTINEL";
    w.save(damaged, "variants");
    for (const id of [...independent, ...dependent]) {
      const run = w.read(id);
      const invalid = dependent.some((target) => target === id);
      assert.equal(
        run.status,
        invalid ? 1 : 0,
        occurrence + " " + id + " " + run.stderr,
      );
      if (invalid) {
        assert.equal(run.stdout, "");
        assert.match(run.stderr, /coverage|review/);
      } else {
        assert.equal(run.stderr, "");
        assert.equal(JSON.parse(run.stdout).id, id);
      }
      assert.doesNotMatch(run.stdout + run.stderr, /SENTINEL/);
    }
    if (occurrence === "o-ward-reprint") {
      for (const strict of [w.check("variant", record.variant), w.check()]) {
        assert.equal(strict.status, 1);
        assert.equal(strict.stdout, "");
        assert.match(strict.stderr, /comparison\.copyRef/);
      }
    }
  }
});

test("isolates dependent printings even when their governing original is outside the selection", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const selections = w.load();
  const materials = selections.find(
    (s: { id: string }) => s.id === "ward-materials",
  );
  const ids = [
    "original-only",
    "german-only",
    "reprint-only",
    "predecessor-only",
  ];
  w.save([
    ...selections,
    ...ids.map((id, index) => ({
      ...materials,
      id,
      ranges: [materials.ranges[index]],
    })),
  ]);
  const catalogue = w.load("variants");
  const predecessor = w.read("predecessor-only");
  assert.equal(predecessor.status, 0, predecessor.stderr);
  for (const defect of ["corrections", "scope", "original", "correction"]) {
    const broken = structuredClone(catalogue);
    const [original, german, reprint] = broken.occurrences;
    if (defect === "corrections") original.comparison.corrections = [];
    if (defect === "scope") reprint.printing.scope = german.scope;
    if (defect === "original") reprint.printing.original = "o-ward-legacy";
    if (defect === "correction") german.printing.correction = "unrelated";
    w.save(broken, "variants");
    const independent = w.read("predecessor-only");
    assert.equal(independent.status, 0, independent.stderr);
    assert.equal(independent.stderr, "");
    assert.equal(independent.stdout, predecessor.stdout);
    for (const id of ["german-only", "reprint-only"]) {
      // Both material answers also cite the German observation.
      const affected =
        defect === "corrections" ||
        defect === "correction" ||
        id === "reprint-only";
      const run = w.read(id);
      assert.equal(
        run.status,
        affected ? 1 : 0,
        defect + " " + id + " " + run.stderr,
      );
      if (affected) {
        assert.equal(run.stdout, "");
        assert.match(
          run.stderr,
          /invalid printing comparison|minimum\.comparison\.translation/,
        );
        assert.doesNotMatch(run.stderr, /unrelated|guide-v1|beacon-v1/);
      } else assert.equal(run.stderr, "");
    }
  }
});

test("rejects ambiguous catalogue structure even in a separate coverage selection", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const catalogue = w.load("variants");
  for (const flaw of ["duplicate", "not a list", "not a reference"]) {
    const broken = structuredClone(catalogue);
    const reprint = broken.occurrences[2];
    if (flaw === "duplicate") reprint.id = broken.occurrences[1].id;
    else reprint.comparison.corrections = flaw === "not a list" ? "e1" : [42];
    w.save(broken, "variants");
    for (const selection of [
      "property-gaps",
      "ward-materials",
      "ward-reading",
      "ward-reassessment",
    ]) {
      const run = w.read(selection);
      assert.equal(run.status, 1, flaw + " " + selection);
      assert.equal(run.stdout, "");
      assert.match(
        run.stderr,
        /duplicate|comparison\.corrections|invalid assignment/,
      );
    }
  }
});

for (const stage of ["identity", "inventory", "recheck", "stale"]) {
  test(
    "checks correction list structure before assignment availability at " +
      stage,
    (t) => {
      const w = propertyWorkspace(t, "coverage", "ward-materials");
      const saved = w.load();
      const selection = saved.find(
        (s: { id: string }) => s.id === "ward-materials",
      );
      const separate = "predecessor-only";
      w.save([
        ...saved,
        { ...selection, id: separate, ranges: [selection.ranges[3]] },
      ]);
      const catalogue = w.load("variants");
      const [original, , reprint] = catalogue.occurrences;
      if (stage === "stale") reprint.comparison.decision = "unknown-id";
      else {
        const sources = w.load("sources");
        const source = sources.find(
          (s: { id: string }) => s.id === reprint.scope,
        );
        const use = stage === "recheck" ? "inventory" : stage;
        const prior = source.decisions.findLast(
          (d: { use: string }) => d.use === use,
        );
        source.decisions.push({
          id: "withdrawn",
          use,
          result: "excluded",
          reason: "SENTINEL",
          supersedes: prior.id,
        });
        if (stage === "recheck")
          source.decisions.push({
            ...prior,
            id: "renewed",
            supersedes: "withdrawn",
          });
        w.save(sources, "sources");
      }
      w.save(catalogue, "variants");
      assert.equal(w.read(separate).status, 0);
      for (const corrections of ["e1", [42], ["SENTINEL", "  "]]) {
        reprint.comparison.corrections = corrections;
        w.save(catalogue, "variants");
        const selections =
          stage === "identity"
            ? [
                separate,
                "ward-materials",
                "property-gaps",
                "ward-reading",
                "ward-reassessment",
              ]
            : [separate];
        for (const id of selections) {
          const run = w.read(id);
          assert.equal(run.status, 1, id + " " + stage);
          assert.equal(run.stdout, "");
          assert.match(
            run.stderr,
            /comparison\.corrections|invalid assignment/,
          );
          assert.doesNotMatch(
            run.stderr,
            /SENTINEL|unknown-id|beacon-v1-en-guard/,
          );
        }
        for (const run of [
          w.check("variant", original.variant),
          w.check("assignment", original.scope, original.item),
          w.check(),
        ]) {
          assert.equal(run.status, 1);
          assert.equal(run.stdout, "");
          assert.match(run.stderr, /occurrences\[2\]\.comparison\.corrections/);
          assert.doesNotMatch(
            run.stderr,
            /SENTINEL|unknown-id|beacon-v1-en-guard/,
          );
        }
      }
    },
  );
}

for (const use of ["identity", "inventory", "requirements"] as const) {
  test(
    "keeps English findings through withdrawal and renewal of an optional comparison for " +
      use,
    (t) => {
      const w = propertyWorkspace(t, "coverage", "ward-materials");
      const saved = w
        .load()
        .find((s: { id: string }) => s.id === "ward-materials");
      const [{ scope }] = saved.ranges.splice(1, 1);
      w.save([saved]);
      const before = JSON.parse(w.read().stdout);
      const sources = w.load("sources");
      const source = sources.find((s: { id: string }) => s.id === scope);
      const initial = source.decisions.find(
        (d: { use: string }) => d.use === use,
      );
      source.decisions.push({
        id: "withdrawn",
        use,
        supersedes: initial.id,
        result: "excluded",
        reason: "SENTINEL",
      });
      w.save(sources, "sources");
      function checkIndependent(
        status: "restricted" | "unverified" = "unverified",
      ) {
        const run = w.read();
        assert.equal(run.status, 0, run.stderr);
        assert.equal(run.stderr, "");
        assert.doesNotMatch(
          run.stdout,
          /SENTINEL|german-lens|FG-1-DE-A p\. 12|o-ward-german/,
        );
        const current = JSON.parse(run.stdout);
        assert.deepEqual(current.combined, before.combined);
        assert.deepEqual(current.ranges, before.ranges);
        assert.deepEqual(current.findings[1], before.findings[1]);
        const minimum = current.findings[0].materials.lens.minimum;
        assert.equal(minimum.value.amount, 7);
        assert.equal(minimum.discrepancy, undefined);
        assert.equal(minimum.translationGap.status, status);
        assert.match(minimum.translationGap.needed, /recheck/i);
      }
      checkIndependent("restricted");
      const requirements = w.load("requirements");
      const { translation } =
        requirements[0].components.materials.lens.minimum.comparison;
      const observation = translation.observation;
      translation.observation = "unrelated";
      w.save(requirements, "requirements");
      const broken = w.read();
      assert.equal(broken.status, 1);
      assert.equal(broken.stdout, "");
      assert.match(broken.stderr, /translation/);
      assert.doesNotMatch(
        broken.stderr,
        /SENTINEL|german-lens|guide-v1-de-wacht/,
      );
      translation.observation = observation;
      const occurrence = translation.occurrence;
      translation.occurrence = "o-ward-reprint";
      w.save(requirements, "requirements");
      const unrelated = w.read();
      assert.equal(unrelated.status, 1);
      assert.equal(unrelated.stdout, "");
      assert.match(unrelated.stderr, /translation/);
      assert.doesNotMatch(
        unrelated.stderr,
        /SENTINEL|german-lens|guide-v1-de-wacht/,
      );
      translation.occurrence = occurrence;
      w.save(requirements, "requirements");
      source.decisions.push({
        ...initial,
        id: "renewed",
        supersedes: "withdrawn",
      });
      if (use === "inventory") source.inventory.decision = "renewed";
      w.save(sources, "sources");
      checkIndependent();
      const digest = (error: string) => {
        const match = error.match(/[a-f0-9]{64}/);
        assert.ok(match, error);
        return match[0];
      };
      if (use !== "identity") {
        const observations = w.load("material-observations");
        const local = observations.find(
          (o: { id: string }) => o.id === observation,
        );
        if (use === "requirements") {
          local.decision = "renewed";
          w.save(observations, "material-observations");
          checkIndependent();
        }
        local.basis = digest(w.check("observation", observation).stderr);
        w.save(observations, "material-observations");
        checkIndependent();
      }
      if (use !== "requirements") {
        const catalogue = w.load("variants");
        const printing = catalogue.occurrences.find(
          (o: { id: string }) => o.id === occurrence,
        );
        const identity = w.check("identity", scope, printing.item);
        assert.equal(identity.status, 0, identity.stderr);
        if (use === "identity") printing.comparison.decision = "renewed";
        printing.comparison.basis = JSON.parse(identity.stdout).basis;
        w.save(catalogue, "variants");
        checkIndependent();
        printing.printing.localBasis = digest(
          w.check("variant", printing.variant).stderr,
        );
        w.save(catalogue, "variants");
        checkIndependent();
      }
      translation.basis = digest(
        w.check("requirements", "v-lantern-ward").stderr,
      );
      w.save(requirements, "requirements");
      const restored = w.read();
      assert.equal(restored.status, 0, restored.stderr);
      const after = JSON.parse(restored.stdout);
      const restoredObservation =
        after.findings[0].materials.lens.minimum.discrepancy.observation;
      assert.equal(restoredObservation.id, observation);
      assert.equal(
        restoredObservation.permission.id,
        use === "requirements" ? "renewed" : "record-components",
      );
      assert.deepEqual(after.combined, before.combined);
    },
  );
}

test("counts each material question once across printings and languages", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const { ranges, languages, combined, findings } = JSON.parse(run.stdout);
  assert.deepEqual(
    ranges.map(
      (r: { assignment: { occurrence: string } }) => r.assignment.occurrence,
    ),
    ["o-ward-first", "o-ward-german", "o-ward-reprint", "o-ward-legacy"],
  );
  assert.deepEqual(languages.en.variants, ["v-lantern-ward", "v-ward-legacy"]);
  assert.deepEqual(languages.de.variants, ["v-lantern-ward"]);
  assert.deepEqual(combined.variants, languages.en.variants);
  assert.deepEqual(combined.counts, {
    occurrences: 4,
    confirmed: 2,
    unresolved: 0,
  });
  assert.equal(combined.expected, 2);
  assert.deepEqual(combined.material.open, ["v-lantern-ward", "v-ward-legacy"]);
  assert.deepEqual(combined.material.counts, {
    met: 0,
    open: 2,
    inapplicable: 0,
  });
  assert.equal(findings.length, 2);
  assert.equal(findings[0].materials.lens.minimum.value.amount, 7);
  assert.equal(findings[1].materials["oil-lamp"].minimum.value.amount, 7);
  assert.deepEqual(
    findings[0].gaps.map((g: { part: string }) => g.part).sort(),
    ["lens.consumption", "star-sand.minimum"],
  );
  assert.equal(findings[0].materials["star-sand"].minimum.status, "unknown");
  assert.equal(findings[1].gaps[0].status, "silent");
  assert.equal(w.read().stdout, run.stdout);
});

test("counts two of three expected tables and locates the missing qualification", (t) => {
  const w = propertyWorkspace(t, "coverage", "expected-tables");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  assert.equal(w.read().stdout, run.stdout);
  const { unit, ranges } = JSON.parse(run.stdout);
  assert.equal(unit, "table");
  const [chapter] = ranges;
  assert.equal(chapter.expected, 3);
  assert.deepEqual(chapter.inventory.met, ["dawn", "noon"]);
  assert.deepEqual(chapter.inventory.open, ["dusk"]);
  assert.equal(chapter.inventory.complete, false);
  assert.match(chapter.comparison, /T1/);
  const [gap] = chapter.members[2].gaps;
  assert.equal(gap.part, "dusk-note");
  assert.equal(gap.status, "missing");
  assert.match(gap.locator, /19.*r1c2/);
  assert.match(gap.needed, /original/);
});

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
  const records = w.load();
  const [record] = records;
  record.chapter.complete = "PRIVATE SENTINEL";
  w.save(records);
  const result = w.check();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(
    result.stderr,
    /coverage.yaml:.*coverage.chapter: unexpected field/,
  );
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL/);
});

const [selection, tables] = readEditorialFile(coverageFile).value as Record<
  string,
  unknown
>[];
const sources = readEditorialFile(file).value as any[];
const drafts = { drafts: [], reviews: new Map(), findings: [] };

test("requires a current comparison for each effect position independently", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-effects");
  const saved = w.load().find((s: { id: string }) => s.id === "ward-effects");
  saved.application.checks[1].capability.support = "supported";
  w.save([saved]);
  function read() {
    const result = w.read();
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout + result.stderr, /SENTINEL/);
    return JSON.parse(result.stdout).application;
  }
  const before = read();
  assert.equal(before.complete, true);
  const sources = w.load("sources");
  const { comparison } = sources[0].inventory;
  comparison.result = "open";
  for (const [part, locator] of [
    ["opening", comparison.examined[2].locator],
    ["opening", "Page eight"],
    ["paragraph", "Page eight"],
    ["unknown-position", comparison.examined[2].locator],
  ]) {
    comparison.gaps = [
      {
        part,
        locator,
        status: "restricted",
        reason: "SENTINEL",
      },
    ];
    w.save(sources, "sources");
    const current = read();
    assert.deepEqual(current.met, ["extra-door"]);
    assert.deepEqual(current.open, ["ward-door"]);
    assert.deepEqual(current.effects[1], before.effects[1]);
    assert.deepEqual(current.inapplicable, []);
    assert.equal(current.expected, null);
    assert.equal(current.complete, undefined);
  }
  comparison.gaps = [];
  const [scaling] = comparison.examined.splice(3, 1);
  const gap = {
    part: "scaling",
    locator: scaling.locator,
    status: "restricted",
    reason: "SENTINEL",
  };
  comparison.gaps.push(gap);
  for (const status of ["restricted", "unexamined", "deferred"]) {
    gap.status = status;
    w.save(sources, "sources");
    const current = read();
    assert.deepEqual(current.met, ["ward-door"]);
    assert.deepEqual(current.effects[0], before.effects[0]);
    assert.deepEqual(current.open, ["extra-door"]);
    assert.equal(current.effects[1].status, "unverified");
    assert.match(current.effects[1].gaps.join(" "), /position/);
    assert.equal(current.complete, false);
  }
  delete sources[0].inventory.comparison;
  w.save(sources, "sources");
  const unknown = read();
  assert.deepEqual(unknown.met, []);
  assert.deepEqual(unknown.inapplicable, []);
  assert.equal(unknown.expected, null);
});

function effectSurvey() {
  const { reports } = assess(sources);
  const { variants } = checkVariants(
    readEditorialFile(variantFile).value,
    reports,
    () => drafts,
  );
  const selected = (
    readEditorialFile(coverageFile).value as Record<string, any>[]
  ).find((s) => s.id === "ward-effects")!;
  const check = () => checkReadingCoverage(selected, reports, drafts, variants);
  function read() {
    const { issues, result } = check();
    assert.deepEqual(issues, []);
    assert.ok(result && "application" in result && result.application);
    return result.application;
  }
  return { survey: selected.application, check, read };
}

test("keeps an unverified effect open once for all missing conditions, inputs and capability checks", () => {
  const { survey, read } = effectSurvey();
  const [first] = survey.checks;
  first.conditions = ["lit-lantern"];
  first.inputs = [];
  delete first.capability;
  const result = read();
  assert.equal(result.expected, 2);
  assert.deepEqual(result.open, ["ward-door", "extra-door"]);
  assert.equal(result.effects[0].status, "unverified");
  assert.deepEqual(result.effects[0].gaps, [
    "check condition no-rain",
    "supply input door",
    "verify capability protect-threshold",
  ]);
  assert.equal(result.effects[1].status, "manual");
  assert.deepEqual(result.inapplicable, ["illustration"]);
});

test("does not infer effect coverage from a value, a stale comparison or missing evidence", () => {
  const { survey, read } = effectSurvey();
  const before = read();
  survey.checks[0].conditions = [];
  const unknown = read();
  assert.equal(unknown.effects[0].status, "unverified");
  assert.equal(unknown.effects[0].support, "supported");
  assert.deepEqual(unknown.met, []);
  survey.checks[0].basis = "outdated";
  assert.equal(read().effects[0].support, "unverified");
  survey.checks.shift();
  const missing = read();
  assert.equal(missing.effects[0].status, "unverified");
  assert.equal(missing.effects[0].page, "8");
  assert.equal(missing.expected, 2);
  assert.deepEqual(missing.effects[1], before.effects[1]);
});

test("rejects a changed effect survey, duplicate reviews and misplaced proof without emitting totals", () => {
  const { survey, check } = effectSurvey();
  const original = structuredClone(survey);
  for (const [edit, expected] of [
    [() => survey.parts.pop(), /basis/],
    [() => (survey.revision = "Second printing"), /printing/],
    [() => (survey.occurrence = "o-ward-german"), /occurrence/],
    [() => survey.parts.push(survey.parts[0]), /duplicate/],
    [() => survey.checks.push(survey.checks[0]), /duplicate/],
    [() => (survey.checks[0].part = "illustration"), /surveyed effect/],
    [() => (survey.checks[0].conditions = ["SENTINEL"]), /conditions/],
    [() => (survey.checks[0].inputs = ["level"]), /inputs/],
    [
      () => (survey.checks[0].capability.id = "extend-protection"),
      /capability/,
    ],
    [
      () => (survey.checks[0].capability.support = "yes"),
      /supported or manual/,
    ],
    [() => (survey.parts[2].reason = "SENTINEL"), /reason/],
  ] as const) {
    Object.assign(survey, structuredClone(original));
    edit();
    const failed = check();
    assert.equal(failed.result, undefined);
    assert.match(failed.issues.join(" "), expected);
    assert.doesNotMatch(failed.issues.join(" "), /SENTINEL/);
  }
});

const note = {
  id: "dusk-note",
  kind: "footnote",
  parent: "dusk",
  page: "19",
  order: 2,
  locator: "Below the final grid",
  qualifies: "r1c2",
};

test("distinguishes checked absence from a missing German inventory in the same request", (t) => {
  const w = propertyWorkspace(t, "coverage", "expected-tables");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const [, empty, unknown] = JSON.parse(run.stdout).ranges;
  assert.equal(empty.expected, 0);
  assert.match(empty.comparison, /T0/);
  assert.equal(empty.inventory.complete, true);
  assert.deepEqual(empty.members, []);
  assert.equal(unknown.copy.language, "de");
  assert.equal(unknown.expected, null);
  assert.match(unknown.reason, /Missing inventory/);
  assert.equal(unknown.page, "24");
  assert.equal(unknown.pageTo, "25");
  assert.match(unknown.needed, /original/);
  assert.doesNotMatch(JSON.stringify(unknown), /"complete"/);
  assert.doesNotMatch(run.stdout, /percent|%/i);
});

test("rechecks the missing note against the original before counting the third table", (t) => {
  const w = propertyWorkspace(t, "coverage", "expected-tables");
  function read() {
    const run = w.read();
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout).ranges;
  }
  const before = read();
  const records = w.load("sources");
  const { inventory } = records.find(
    (r: { id: string }) => r.id === "guide-v1-en-chapter-five",
  );
  inventory.entries.push(note);
  inventory.comparison.gaps[0].status = "unexamined";
  inventory.comparison.gaps[0].reason = "Awaiting independent comparison.";
  w.save(records, "sources");
  const pending = read();
  assert.deepEqual(pending[0].inventory, before[0].inventory);
  assert.equal(pending[0].members[2].gaps[0].status, "unexamined");
  inventory.comparison.examined.push(note);
  inventory.comparison.ref = "Simulated comparison T2 with the footnote";
  inventory.comparison.gaps = [];
  inventory.comparison.result = "complete";
  w.save(records, "sources");
  const after = read();
  assert.equal(after[0].expected, 3);
  assert.deepEqual(after[0].inventory.met, ["dawn", "noon", "dusk"]);
  assert.equal(after[0].inventory.complete, true);
  assert.deepEqual(after[0].members[2].gaps, []);
  assert.deepEqual(after[0].members.slice(0, 2), before[0].members.slice(0, 2));
  assert.deepEqual(after.slice(1), before.slice(1));
  assert.deepEqual(read(), after);
});

function tableExample() {
  const records = structuredClone(sources);
  const { inventory } = records.find(
    (r) => r.id === "guide-v1-en-chapter-five",
  );
  const selection = structuredClone(tables) as any;
  const check = () => {
    const { reports, findings } = assess(records);
    assert.deepEqual(findings, []);
    return checkTableCoverage(selection, reports);
  };
  return { inventory, selection, records, check };
}

for (const [index, part] of ["end", "continuation"].entries()) {
  test("keeps other ranges when a chapter has an unchecked " + part, () => {
    const { selection, records, check } = tableExample();
    const before = check().result?.ranges;
    const { comparison } = records.find(
      (r) => r.id === selection.ranges[index].scope,
    ).inventory;
    if (part === "continuation") comparison.examined.shift();
    comparison.result = "open";
    comparison.gaps.push({
      part,
      status: "unexamined",
      locator: "Next chapter marker",
      reason: "Continuation needs checking",
    });
    const { issues, result } = check();
    assert.deepEqual(issues, []);
    const range = result?.ranges[index];
    const previous = before?.[index];
    assert.ok(previous && "members" in previous);
    assert.ok(range && "inventory" in range);
    assert.equal(range.expected, null);
    assert.equal("complete" in range.inventory, false);
    assert.equal(range.gaps[0].part, part);
    assert.equal(range.gaps[0].locator, "Next chapter marker");
    assert.match(range.gaps[0].needed, /original/);
    assert.deepEqual(range.members, previous.members);
    assert.deepEqual(result?.ranges[1 - index], before?.[1 - index]);
  });
}

test("withholds the assessment for a gap pointing to an unknown table part", () => {
  const { inventory, check } = tableExample();
  inventory.comparison.gaps[0].part = "other-note";
  const { issues, result } = check();
  assert.equal(result, undefined);
  assert.match(issues[0], /gaps\[0\].part: unknown/);
});

test("keeps all reasons for the same table without adding another open member", () => {
  const { inventory, check } = tableExample();
  inventory.comparison.examined.pop();
  inventory.comparison.gaps.push({
    part: "dusk-row",
    status: "deferred",
    reason: "Deferred to second pass",
    locator: "Page 19",
  });
  const { issues, result } = check();
  assert.deepEqual(issues, []);
  const chapter = result?.ranges[0];
  assert.ok(chapter && "members" in chapter);
  assert.deepEqual(chapter.inventory.open, ["dusk"]);
  assert.deepEqual(
    chapter.members[2].gaps.map((g) => g.status),
    ["deferred", "missing"],
  );
});

for (const status of ["missing", "restricted", "deferred"]) {
  test(
    "retains a known " + status + " table even without inventory positions",
    () => {
      const { inventory, check } = tableExample();
      inventory.entries.splice(1, 2);
      inventory.comparison.examined.splice(1, 2);
      inventory.comparison.gaps.push({
        part: "dawn",
        status,
        locator: "Upper grid",
        reason: "Original comparison outstanding",
      });
      const { issues, result } = check();
      assert.deepEqual(issues, []);
      const chapter = result?.ranges[0];
      assert.ok(chapter && "members" in chapter);
      assert.equal(chapter.expected, 3);
      assert.deepEqual(chapter.inventory.open, ["dawn", "dusk"]);
      assert.equal(chapter.members[0].gaps[0].status, status);
    },
  );
}

test("rejects completion without the surveyed note even if the remaining entries were checked", () => {
  const { inventory, check } = tableExample();
  inventory.comparison.result = "complete";
  inventory.comparison.gaps = [];
  const { issues, result } = check();
  assert.equal(result, undefined);
  assert.match(issues[0], /survey.*expected table or part/);
});

test("rejects a note linked to a different cell in the survey", () => {
  const { selection, check } = tableExample();
  selection.ranges[0].survey.tables[2].parts[1].qualifies = "r1c3";
  const { issues, result } = check();
  assert.equal(result, undefined);
  assert.match(issues[0], /parts\[1\].qualifies/);
});

test("rejects duplicate table contributions without printing unsanctioned fields", (t) => {
  const w = propertyWorkspace(t, "coverage", "expected-tables");
  const records = w.load();
  const list = records[1].ranges[0].survey.tables;
  list.push({ ...list[0], detail: "PRIVATE SENTINEL" });
  w.save(records);
  const run = w.check();
  assert.equal(run.status, 1);
  assert.equal(run.stdout, "");
  assert.match(run.stderr, /tables\[3\].id: duplicate/);
  assert.doesNotMatch(run.stderr, /PRIVATE SENTINEL/);
});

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

const legacyScope = "threshold-v1-en-ward";
const reprintScope = "threshold-v1-en-second";

function legacyReprint(t: TestContext) {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const sources = w.load("sources");
  const original = sources.find((s: { id: string }) => s.id === legacyScope);
  const reprint = JSON.parse(
    JSON.stringify(original)
      .replaceAll(legacyScope, reprintScope)
      .replaceAll("old-ward", "reprinted-ward")
      .replaceAll("TH-1-EN-A", "TH-1-EN-B")
      .replaceAll("First printing", "Second printing"),
  );
  reprint.originalScope = legacyScope;
  reprint.published = "2015-03-16";
  reprint.inventory.entries[3].locator = "Shelter and rain";
  reprint.inventory.comparison.examined[3].locator = "Shelter and rain";
  sources.push(reprint);
  w.save(sources, "sources");
  const catalogue = w.load("variants");
  const question = {
    id: "q-threshold-second",
    scope: reprintScope,
    item: "reprinted-ward",
    name: "Lantern Ward",
    candidates: ["v-ward-legacy"],
    locator: "TH-1-EN-B, page 16, paragraph 2",
    reason:
      "The indoor restriction is missing. This could be a separate option.",
    needed:
      "Publisher confirmation of the shelter requirement for this printing.",
  };
  catalogue.questions.push(question);
  w.save(catalogue, "variants");
  const selections = w.load();
  const selection = selections.find(
    (s: { id: string }) => s.id === "ward-materials",
  );
  selection.ranges.push({
    scope: reprintScope,
    item: "reprinted-ward",
    rulesEdition: "2014",
    revision: "Second printing",
  });
  w.save(selections);
  function read() {
    const run = w.read();
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout);
  }
  return {
    w,
    read,
    catalogue,
    question,
    sources,
    reprint,
    selection,
    selections,
  };
}

test("keeps an uncertain legacy reprint outside the confirmed material questions", (t) => {
  const { w, read, question } = legacyReprint(t);
  const result = read();
  const { ranges, combined, languages, findings } = result;
  assert.deepEqual(combined.counts, {
    occurrences: 5,
    confirmed: 2,
    unresolved: 1,
  });
  assert.deepEqual(combined.unresolved, [reprintScope]);
  assert.deepEqual(combined.variants, ["v-lantern-ward", "v-ward-legacy"]);
  assert.deepEqual(combined.material.open, combined.variants);
  assert.equal(combined.expected, null);
  assert.equal(languages.en.expected, null);
  assert.equal(languages.de.expected, 1);
  assert.equal(findings.length, 2);
  assert.doesNotMatch(JSON.stringify(combined), /"complete"|percent|%/i);
  const fifth = ranges[4];
  assert.deepEqual(fifth.variants, []);
  assert.equal(fifth.expected, null);
  assert.equal(fifth.rulesEdition, "2014");
  assert.equal(fifth.copy.revision, "Second printing");
  assert.equal(fifth.assignment.question, question.id);
  assert.equal(fifth.assignment.locator, question.locator);
  assert.equal(fifth.assignment.needed, question.needed);
  assert.deepEqual(fifth.assignment.candidates, ["v-ward-legacy"]);
  assert.match(fifth.inventory, /TH-1-EN-B/);
  assert.doesNotMatch(JSON.stringify(result), /q-ward-third/);
  assert.deepEqual(read(), result);
  const audit = w.check();
  assert.equal(audit.status, 0, audit.stderr);
});

test("rejects a repeated printing in variant coverage", (t) => {
  const { w, selections, selection } = legacyReprint(t);
  selection.ranges.push(selection.ranges[0]);
  w.save(selections);
  const run = w.read();
  assert.equal(run.status, 1);
  assert.equal(run.stdout, "");
  assert.match(run.stderr, /ranges\[5\].*duplicate/);
});

test("resolves only the legacy reprint assignment and retains independent material evidence", (t) => {
  const { w, read, catalogue, question, sources, reprint } = legacyReprint(t);
  const third = () => w.check("question", "q-ward-third").stdout;
  const unchanged = third();
  assert.equal(JSON.parse(unchanged).status, "open");
  const before = read();
  reprint.evidence.push({
    id: "e4",
    kind: "erratum",
    appliesTo: reprintScope,
    ref: "Lantern Press, TH-1-EN-B errata E4, page 16, paragraph 2",
    contribution:
      "Restore the indoor restriction of the 2014 original in this printing.",
  });
  w.save(sources, "sources");
  const identity = w.check("identity", reprintScope, question.item);
  assert.equal(identity.status, 0, identity.stderr);
  const original = JSON.parse(w.check("variant", "v-ward-legacy").stdout);
  const [first] = original.occurrences;
  const revision = {
    id: "o-threshold-second",
    name: question.name,
    scope: reprintScope,
    item: question.item,
    variant: "v-ward-legacy",
    observations: {
      ...first.observations,
      publisherRef: "TH-1-EN-B entry 5.1 corrected by E4",
    },
    comparison: {
      ...first.comparison,
      basis: JSON.parse(identity.stdout).basis,
      ref: "Simulated log I9, TH-1-EN-B page 16 with E4 against TH-1-EN-A entry 5.1",
      role: "Second printing of the 2014 threshold spell.",
      differences: "The printed conditions omit the indoor restriction.",
      reason: "E4 restores the same rule for one indoor door.",
      copyRef: reprint.copyRef,
      corrections: ["e4"],
    },
    printing: {
      scope: reprintScope,
      original: original.original,
      originalBasis: original.originalBasis,
      fidelity: "revision",
      question: question.id,
      correction: "e4",
      observed: "Paragraph 2 omits the indoor restriction.",
      change:
        "E4 restores the restriction on page 16 of the second printing only.",
      reason: "The corrected second printing agrees with the first.",
      localBasis: "pending",
    },
  };
  catalogue.occurrences.push(revision);
  w.save(catalogue, "variants");
  const pending = w.check();
  assert.equal(pending.status, 1);
  assert.match(pending.stderr, /threshold-v1-en-second.*printing.localBasis/);
  assert.deepEqual(read().combined, before.combined);
  revision.printing.localBasis = pending.stderr.match(
    /printing.localBasis: .*?([a-f0-9]{64})/,
  )![1];
  w.save(catalogue, "variants");
  const audit = w.check();
  assert.equal(audit.status, 0, audit.stderr);
  const after = read();
  assert.deepEqual(after.combined.counts, {
    occurrences: 5,
    confirmed: 2,
    unresolved: 0,
  });
  assert.equal(after.combined.expected, 2);
  assert.deepEqual(after.combined.unresolved, []);
  assert.equal(after.combined.material.complete, false);
  assert.deepEqual(after.combined.material.open, before.combined.material.open);
  assert.deepEqual(after.findings, before.findings);
  assert.deepEqual(after.ranges.slice(0, 4), before.ranges.slice(0, 4));
  assert.deepEqual(after.languages.de, before.languages.de);
  assert.equal(after.languages.en.expected, 2);
  assert.deepEqual(after.ranges[4].variants, ["v-ward-legacy"]);
  assert.equal(after.ranges[4].assignment.occurrence, revision.id);
  assert.deepEqual(after.ranges[4].assignment.corrections, ["e4"]);
  assert.equal(third(), unchanged);
  assert.deepEqual(read(), after);

  // A wrong link back to the resolved question belongs to this reprint.
  const independent = w.read("ward-reading");
  assert.equal(independent.status, 0, independent.stderr);
  revision.printing.question = "q-ward-third";
  w.save(catalogue, "variants");
  const other = w.read("ward-reading");
  assert.equal(other.status, 0, other.stderr);
  assert.equal(other.stderr, "");
  assert.equal(other.stdout, independent.stdout);
  const broken = w.read();
  assert.equal(broken.status, 1);
  assert.equal(broken.stdout, "");
  assert.match(
    broken.stderr,
    /ranges\[4\]\.scope: invalid printing comparison/,
  );
  assert.doesNotMatch(broken.stderr, /q-ward-third|threshold-v1/);
  assert.equal(w.check().status, 1);
});

for (const [field, expected] of [
  ["item", /ranges\[0\].item/],
  ["rulesEdition", /ranges\[0\].revision/],
  ["revision", /ranges\[0\].revision/],
  ["complete", /ranges\[0\]: unexpected field/],
] as const) {
  test("withholds variant coverage for an unsupported " + field, (t) => {
    const w = propertyWorkspace(t, "coverage", "ward-materials");
    const selections = w.load();
    const selection = selections.find(
      (s: { id: string }) => s.id === "ward-materials",
    );
    selection.ranges[0][field] = "PRIVATE SENTINEL";
    w.save(selections);
    const run = w.read();
    assert.equal(run.status, 1);
    assert.equal(run.stdout, "");
    assert.match(run.stderr, expected);
    assert.doesNotMatch(run.stderr, /PRIVATE SENTINEL/);
  });
}

test("rejects a reprint linked to the comparison basis of a different original", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const catalogue = w.load("variants");
  const other = JSON.parse(w.check("variant", "v-ward-legacy").stdout);
  const reprint = catalogue.occurrences.find(
    (o: { id: string }) => o.id === "o-ward-reprint",
  );
  reprint.printing.originalBasis = other.originalBasis;
  w.save(catalogue, "variants");
  const broken = w.read();
  assert.equal(broken.status, 1);
  assert.equal(broken.stdout, "");
  assert.match(broken.stderr, /ranges\[2\]\.scope/);
});

test("withholds variant coverage when a selected printing loses its comparison", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const catalogue = w.load("variants");
  const printing = catalogue.occurrences.find(
    (o: { id: string }) => o.id === "o-ward-reprint",
  );
  printing.printing.reason = "PRIVATE SENTINEL";
  w.save(catalogue, "variants");
  const run = w.read();
  assert.equal(run.status, 1);
  assert.equal(run.stdout, "");
  assert.match(run.stderr, /beacon-v1-en-guard.*printing.localBasis/);
  assert.match(run.stderr, /ranges\[2\].scope/);
  assert.doesNotMatch(run.stderr, /PRIVATE SENTINEL/);
  assert.equal(w.read("open-chapter").status, 0);
});

test("keeps a confirmed variant visible when its material question is unexamined", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const records = w.load("requirements");
  w.save(
    records.filter((r: { variant: string }) => r.variant !== "v-ward-legacy"),
    "requirements",
  );
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const { findings, combined } = JSON.parse(run.stdout);
  assert.equal(combined.expected, 2);
  assert.deepEqual(combined.material.open, ["v-lantern-ward", "v-ward-legacy"]);
  assert.equal(findings[1].gaps[0].status, "unexamined");
  assert.match(findings[1].gaps[0].needed, /original/);
});

test("keeps variant coverage when only the targets have been examined", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const before = JSON.parse(w.read().stdout);
  const records = w.load("requirements");
  const ward = records.find(
    (r: { variant: string }) => r.variant === "v-lantern-ward",
  );
  delete ward.components;
  w.save(records, "requirements");
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const { findings, combined } = JSON.parse(run.stdout);
  assert.deepEqual(combined, before.combined);
  assert.equal(findings[0].gaps[0].status, "unexamined");
  assert.deepEqual(findings[1], before.findings[1]);
  const review = w.load("material-review");
  review.entries = [{ variant: ward.variant }];
  w.save(review, "material-review");
  const closed = w.check("material-review", review.id);
  assert.equal(closed.status, 1);
  assert.match(closed.stderr, /entries\[0\].*missing requirements/);
});

test("counts a settled material question alongside two open ones", (t) => {
  const w = propertyWorkspace(t, "coverage", "ward-materials");
  const selections = w.load();
  const selection = selections.find(
    (s: { id: string }) => s.id === "ward-materials",
  );
  selection.ranges.push({
    scope: "optics-v1-en-flare",
    item: "flare",
    rulesEdition: "2024",
    revision: "First printing",
  });
  w.save(selections);
  const run = w.read();
  assert.equal(run.status, 0, run.stderr);
  const { combined, ranges, languages } = JSON.parse(run.stdout);
  assert.deepEqual(combined.material.met, ["v-coastal-flare"]);
  assert.deepEqual(combined.material.counts, {
    met: 1,
    open: 2,
    inapplicable: 0,
  });
  assert.equal(combined.material.complete, false);
  assert.equal(ranges.at(-1).material.complete, true);
  assert.deepEqual(languages.de.material.met, []);
});
