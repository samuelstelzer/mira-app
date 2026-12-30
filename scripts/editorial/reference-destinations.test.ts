import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

type Workspace = ReturnType<typeof propertyWorkspace>;

function reopen(w: Workspace, spell: string, status = 0) {
  const result = w.read(spell);
  assert.equal(result.status, status, result.stderr);
  return JSON.parse(result.stdout);
}

function printedCopies(w: Workspace) {
  const refs = w.load();
  for (const mention of refs.mentions) {
    delete mention.correction;
    delete mention.corrected;
    delete mention.recheck;
  }
  w.save(refs);
}

test("follows each printed pointer to corresponding definitions across different pages", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  printedCopies(w);
  const english = reopen(w, "ward")[4];
  assert.ok(english, "missing definition pointer after the shade exception");
  assert.equal(english.position.page, "8");
  assert.equal(english.position.occurrence, 5);
  assert.equal(english.target.binding, "passage");
  assert.equal(english.target.id, "unit-entry");
  assert.equal(english.target.page, "6");
  const [german] = reopen(w, "wacht");
  assert.equal(german.position.page, "12");
  assert.equal(german.position.copy.language, "de");
  assert.equal(german.position.paragraph, 1);
  assert.equal(german.target.id, "einheit");
  assert.equal(german.target.page, "10");
  assert.equal(german.target.copy.revision, "First German printing");
  assert.equal(german.comparison.original, english.id);
  assert.equal(german.comparison.result, "corresponding");
  assert.match(german.comparison.reason, /unit/);
});

test("suspends only the English pointer and dependent comparison until separate rechecks", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const saved = w.load();
  printedCopies(w);
  const english = reopen(w, "ward");
  const [german] = reopen(w, "wacht");
  const predecessor = reopen(w, "old-ward");
  const pending = w.load();
  pending.mentions[8].correction = saved.mentions[8].correction;
  w.save(pending);
  const changed = reopen(w, "ward", 1);
  assert.deepEqual(changed.slice(0, 4), english.slice(0, 4));
  assert.equal(changed[4].status, "withheld");
  assert.equal(changed[4].target, undefined);
  assert.deepEqual(changed[4].previous, english[4]);
  function independent() {
    const [local] = reopen(w, "wacht", 1);
    assert.equal(local.comparison, undefined);
    assert.deepEqual(local.previous, german.comparison);
    const { comparison, ...observed } = german;
    const { previous, ...retained } = local;
    assert.deepEqual(retained, observed);
    assert.deepEqual(reopen(w, "old-ward"), predecessor);
  }
  independent();
  pending.mentions[8].corrected = saved.mentions[8].corrected;
  w.save(pending);
  const corrected = reopen(w, "ward")[4];
  assert.equal(corrected.target.id, "lantern-care");
  assert.equal(corrected.target.page, "7");
  assert.equal(corrected.target.binding, "passage");
  assert.equal(corrected.correction.id, "fg-e2");
  assert.equal(corrected.ref, "FG-R13");
  assert.deepEqual(corrected.previous, english[4]);
  independent();
  w.save(saved);
  const [checked] = reopen(w, "wacht");
  assert.equal(checked.comparison.result, "divergent");
  assert.equal(checked.comparison.ref, "FG-R14");
  assert.equal(checked.comparison.original, corrected.id);
  assert.deepEqual(checked.comparison.target, corrected.target);
  assert.equal(checked.comparison.correction.ref, corrected.correction.ref);
  assert.deepEqual(checked.target, german.target);
  assert.deepEqual(checked.previous, german.comparison);
  assert.deepEqual(reopen(w, "wacht"), [checked]);
});

test("selects only an evidenced printing even when two spells reuse the item ID", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const local = w.check("term-references", "ward", "guide-v1-en-lantern");
  assert.equal(local.status, 0, local.stderr);
  assert.equal(JSON.parse(local.stdout)[4].id, "ward-margin");
  const namesake = w.check("term-references", "ward", "beacon-v1-en-ward");
  assert.equal(namesake.status, 1);
  assert.match(namesake.stderr, /expected a recorded spell/);
  assert.equal(namesake.stdout, "");
});

for (const item of ["guard", "camp-ward"]) {
  test("does not inherit a pointer in " + item, (t) => {
    const w = propertyWorkspace(t, "term-references", item);
    const result = w.read();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /expected a recorded spell/);
    assert.equal(result.stdout, "");
  });
}

for (const [field, value] of [
  ["kind", "official-clarification"],
  ["mention", "ward-shade"],
  ["appliesTo", "guide-v1-de-wacht"],
  ["revision", "Second printing"],
] as const) {
  test("rejects a correction with the wrong " + field, (t) => {
    const w = propertyWorkspace(t, "term-references", "wacht");
    const refs = w.load();
    refs.mentions[8].correction[field] = value;
    w.save(refs);
    const result = w.read();
    assert.equal(result.status, 1);
    assert.match(
      result.stderr,
      /mentions\[8\].*p\. 8.*correction.*printing and mention/,
    );
    const [local] = JSON.parse(result.stdout);
    assert.equal(local.target.id, "einheit");
    assert.equal(local.comparison, undefined);
    assert.doesNotMatch(result.stdout, /FG-R13|FG-R14/);
  });
}

for (const use of ["identify", "compare", "record"]) {
  test(
    "requires " +
      use +
      " permission for the notice even when both definitions are usable",
    (t) => {
      const w = propertyWorkspace(t, "term-references", "wacht");
      const refs = w.load();
      const notice = refs.mentions[8].correction;
      notice.decisions = notice.decisions.filter(
        (d: { use: string }) => d.use !== use,
      );
      notice.contribution = "PRIVATE SENTINEL";
      w.save(refs);
      const result = w.read();
      assert.equal(result.status, 1);
      assert.match(
        result.stderr,
        new RegExp("correction.*" + use + " permission open"),
      );
      assert.doesNotMatch(
        result.stdout + result.stderr,
        /PRIVATE SENTINEL|FG-R14|lantern-care/,
      );
      assert.equal(JSON.parse(result.stdout)[0].ref, "FG-R11");
    },
  );
}

test("rechecks the corrected evidence even when its destination stays the same", (t) => {
  const w = propertyWorkspace(t, "term-references", "wacht");
  const refs = w.load();
  refs.mentions[8].correction.ref = "Revised notice E2";
  w.save(refs);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /corrected.*repeat comparison/);
  assert.doesNotMatch(result.stdout, /FG-R14|lantern-care/);
  assert.equal(JSON.parse(result.stdout)[0].ref, "FG-R11");
});

test("rejects a false match at recheck even with a pending digest", (t) => {
  const w = propertyWorkspace(t, "term-references", "wacht");
  const refs = w.load();
  Object.assign(refs.mentions[9].recheck, {
    result: "corresponding",
    basis: "pending",
  });
  w.save(refs);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /mentions\[9\].*p\. 12.*recheck.*definition scopes/,
  );
  assert.doesNotMatch(result.stdout, /FG-R14/);
  assert.equal(JSON.parse(result.stdout)[0].ref, "FG-R11");
  assert.equal(reopen(w, "ward")[4].ref, "FG-R13");
});

test("does not substitute a definition from the other printing", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const refs = w.load();
  const { scope, item, page, locator } = refs.mentions[9].printed;
  refs.mentions[8].correction.destination = { scope, item, page, locator };
  refs.mentions[8].corrected.basis = "pending";
  w.save(refs);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /correction.destination.*cited printing/);
  assert.equal(JSON.parse(result.stdout)[4].target, undefined);
});

test("keeps English evidence independent of German definition rights", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const before = reopen(w, "ward");
  const refs = w.load();
  refs.permissions.find(
    (p: { item: string }) => p.item === "einheit",
  ).decisions = [];
  w.save(refs);
  const denied = w.read("wacht");
  assert.equal(denied.status, 1);
  assert.match(denied.stderr, /p\. 12.*identify permission open/);
  assert.equal(denied.stdout, "");
  assert.deepEqual(reopen(w, "ward"), before);
});

for (const key of ["id", "ref"] as const) {
  test(
    "rejects the table correction's " + key + " before offering a fresh digest",
    (t) => {
      const w = propertyWorkspace(t, "term-references", "ward");
      const refs = w.load();
      const table = w
        .load("sources")[0]
        .evidence.find((e: { id: string }) => e.id === "e1");
      const { correction, corrected } = refs.mentions[8];
      if (key === "id") {
        correction.id = table.id;
        for (const term of correction.terms) term.appliesTo = table.id;
      } else correction.ref = "  " + table.ref + " ";
      corrected.basis = "pending";
      w.save(refs);
      const result = w.read();
      assert.equal(result.status, 1);
      assert.match(
        result.stderr,
        /mentions\[8\].*p\. 8.*correction.*already assigned/,
      );
      assert.doesNotMatch(result.stderr, /[a-f0-9]{64}/);
      assert.equal(JSON.parse(result.stdout)[4].status, "withheld");
    },
  );
}

for (const reuse of ["notice", "comparison", "local review"] as const) {
  test("rejects reuse of the " + reuse + " as a fresh review", (t) => {
    const w = propertyWorkspace(t, "term-references", "wacht");
    const refs = w.load();
    const { correction, corrected } = refs.mentions[8];
    const { printed, comparison, recheck } = refs.mentions[9];
    const review = reuse === "notice" ? recheck : corrected;
    const prior =
      reuse === "notice"
        ? correction
        : reuse === "comparison"
          ? comparison
          : printed;
    review.ref = " " + prior.ref + " ";
    review.basis = "pending";
    w.save(refs);
    const result = w.read();
    assert.equal(result.status, 1);
    assert.match(
      result.stderr,
      /p\. (8|12).*(recheck|corrected).*fresh comparison/,
    );
    assert.doesNotMatch(result.stderr, /[a-f0-9]{64}/);
    const [german] = JSON.parse(result.stdout);
    assert.equal(german.target.id, "einheit");
    assert.equal(german.comparison, undefined);
  });
}
