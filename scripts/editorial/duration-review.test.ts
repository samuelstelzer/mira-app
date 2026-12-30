import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

const review = "duration-review";
const id = "indoor-timing";

test("reopens one defect against the corrected original and checks outdoor applicability", (t) => {
  const w = propertyWorkspace(t, review, id);
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  const result = JSON.parse(first.stdout);
  assert.equal(result.id, id);
  assert.match(result.question, /steady light indoors/);
  assert.equal(result.revision, "ward-summary-1");
  assert.equal(result.subject.id, "ward-summary");
  assert.equal(result.subject.amount, 8);
  assert.equal(result.verdict, "defect");
  assert.equal(result.affected, "ward-summary.amount");
  assert.deepEqual(result.expected, {
    amount: 3,
    unit: "round",
    signal: "steady-light",
    environment: "indoors",
  });
  const { evidence } = result;
  assert.equal(evidence.copy.language, "en");
  assert.equal(evidence.copy.revision, "First printing");
  assert.equal(evidence.correction.id, "e1");
  assert.equal(evidence.row.page, "9");
  assert.equal(evidence.row.parent, "progression");
  assert.equal(evidence.row.cell, "r1c2");
  for (const part of ["unit", "condition", "footnote"])
    assert.equal(evidence[part].qualifies, "r1c2");
  assert.equal(result.crossCheck.environment, "outdoors");
  assert.equal(result.crossCheck.status, "not-established");
  assert.equal(result.german.status, "gap");
  assert.doesNotMatch(first.stdout, /3\*|Indoors only|Steady light/);
  assert.equal(w.read().stdout, first.stdout);
});

function supportedReview(t: TestContext) {
  const w = propertyWorkspace(t, review, id);
  const subject = {
    ...w.load("duration-claim"),
    amount: 3,
    revision: "correct-count",
    germanAgreement: true,
  };
  w.save(subject, "duration-claim");
  const saved = {
    ...w.load(),
    revision: subject.revision,
    verdict: "supported",
    ref: "Simulated comparison Q2 with E1 and outdoor check",
    basis: "pending",
  };
  w.save(saved);
  const pending = w.read();
  assert.equal(pending.status, 1);
  const match = pending.stderr.match(/review.basis.*([a-f0-9]{64})/);
  assert.ok(match, pending.stderr);
  saved.basis = match[1];
  w.save(saved);
  return w;
}

test("supports three rounds indoors while leaving claimed German agreement unsupported", (t) => {
  const w = supportedReview(t);
  const reply = w.read();
  assert.equal(reply.status, 0, reply.stderr);
  const result = JSON.parse(reply.stdout);
  assert.equal(result.verdict, "supported");
  assert.equal(result.affected, undefined);
  assert.equal(result.german.status, "unsupported");
  assert.match(result.german.needed, /German passage/);
  assert.equal(w.check().status, 0);
});

test("leaves both the spell and the rest of the chapter unchanged at either coverage level", (t) => {
  const w = propertyWorkspace(t, review, id);
  const sources = w.load("sources");
  const [spell, chapter] = sources;
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  for (const coverage of ["open", "complete"]) {
    if (coverage === "complete") {
      chapter.inventory.comparison = {
        ...spell.inventory.comparison,
        ref: "Simulated chapter check",
        appliesTo: chapter.id,
        item: "ch-b",
        examined: chapter.inventory.entries.map(
          ({ label, ...entry }: Record<string, unknown>) => entry,
        ),
      };
      w.save(sources, "sources");
    }
    const before = w.load("sources");
    assert.equal(
      JSON.parse(w.check("parts", chapter.id).stdout).completeness,
      coverage,
    );
    assert.equal(
      JSON.parse(w.check("parts", spell.id).stdout).completeness,
      "complete",
    );
    const result = w.read();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, first.stdout);
    assert.deepEqual(w.load("sources"), before);
  }
});

for (const [field, value] of [
  ["cell", "r1c1"],
  ["correction", "faq"],
  ["decision", "initial-storage"],
  ["occurrence", "o-ward-german"],
  ["crossCheck", "indoors"],
  ["ref", ""],
  ["basis", "stale"],
  ["verdict", "defect"],
] as const) {
  test("rejects a confirmation with invalid review." + field, (t) => {
    const w = supportedReview(t);
    w.save({ ...w.load(), [field]: value });
    const result = w.read();
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(
      result.stderr,
      new RegExp("duration-review.yaml: .*review[.]" + field),
    );
  });
}

test("rejects a changed assertion even if it is still wrong", (t) => {
  const w = propertyWorkspace(t, review, id);
  w.save({ ...w.load("duration-claim"), amount: 7139 }, "duration-claim");
  const result = w.check();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(
    result.stderr,
    /duration-review.yaml: .*progression\/r1c2.*review.basis/,
  );
  assert.doesNotMatch(result.stderr, /7139/);
});

test("withholds the finding when normalized duration use is withdrawn", (t) => {
  const w = propertyWorkspace(t, review, id);
  const sources = w.load("sources");
  sources[0].decisions.push({
    id: "withdrawn",
    use: "duration",
    supersedes: "record-duration",
    result: "excluded",
    reason: "PRIVATE SENTINEL",
  });
  w.save(sources, "sources");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(
    result.stderr,
    /progression\/r1c2.*duration permission excluded/,
  );
  assert.doesNotMatch(result.stderr, /PRIVATE SENTINEL|round|indoors/);
});

for (const missing of [true, false]) {
  test(
    "refuses confirmation with a " +
      (missing ? "missing" : "misdirected") +
      " footnote",
    (t) => {
      const w = supportedReview(t);
      const sources = w.load("sources");
      const { inventory } = sources[0];
      for (const list of [inventory.entries, inventory.comparison.examined]) {
        const note = list.findIndex(
          (e: { kind: string }) => e.kind === "footnote",
        );
        if (missing) list.splice(note, 1);
        else list[note].qualifies = "r1c1";
      }
      w.save(sources, "sources");
      const result = w.read();
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /inventory|evidence changed/);
    },
  );
}
