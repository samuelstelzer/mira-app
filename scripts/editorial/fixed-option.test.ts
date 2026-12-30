import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

type Workspace = ReturnType<typeof propertyWorkspace>;

function reopen(w: Workspace, status = 0) {
  const result = w.read();
  assert.equal(result.status, status, result.stderr);
  assert.ok(result.stdout, result.stderr);
  const mentions = JSON.parse(result.stdout);
  const citations = mentions.filter(
    (m: { id: string }) => m.id === "ward-options",
  );
  assert.equal(citations.length, 1, "expected one shared citation");
  const [citation] = citations;
  assert.equal(citation.position.rulesEdition, "2024");
  assert.equal(citation.position.page, "8");
  assert.equal(citation.position.occurrence, 3);
  return citation.assertions;
}

const fixed = {
  kind: "rule",
  id: "c-maintaining-light",
  binding: "variant",
  variant: "v-light-2014",
  edition: "2014",
  revision: "wick-a",
};

test("reopens the prescribed option and rule revision after a rename without binding a printing", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const catalogue = w.load("variants");
  catalogue.variants.find((v: { id: string }) => v.id === fixed.variant).label =
    "Lamp Service";
  catalogue.occurrences.find(
    (o: { variant: string }) => o.variant === fixed.variant,
  ).name = "Lamp Service";
  w.save(catalogue, "variants");
  const [first] = reopen(w);
  assert.deepEqual(first.target, fixed);
  assert.equal(first.definition.page, "4");
  assert.equal(first.definition.copy.revision, "First printing");
  assert.match(first.reason, /wick/);
  assert.deepEqual(reopen(w)[0], first);
});

const edition = {
  kind: "rule",
  id: "c-maintaining-light",
  binding: "edition",
  edition: "2024",
};

test("confirms only the second instruction's edition and keeps the editor's question open", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const assertions = reopen(w);
  assert.equal(assertions.length, 2);
  const [first, second] = assertions;
  assert.deepEqual(first.target, fixed);
  assert.deepEqual(second.target, edition);
  assert.match(second.reason, /2024/);
  assert.match(second.question.reason, /both/);
  assert.match(second.question.needed, /register/);
  assert.deepEqual(
    second.question.candidates.map((c: { variant: string }) => c.variant),
    ["v-light-2024", "v-light-watch"],
  );
  assert.equal(second.question.candidates[1].definition.page, "21");
});

test("never promotes the last visible candidate or exposes an excluded one", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const refs = w.load();
  refs.permissions
    .find((p: { item: string }) => p.item === "watch-care")
    .decisions.push({
      id: "withdraw",
      supersedes: "allow-record",
      use: "record",
      result: "excluded",
      reason: "PRIVATE SENTINEL",
    });
  w.save(refs);
  const [first, second] = reopen(w, 1);
  assert.deepEqual(first.target, fixed);
  assert.deepEqual(second.target, edition);
  assert.equal(second.question.candidates.length, 1);
  assert.equal(second.question.candidates[0].variant, "v-light-2024");
  const result = w.read();
  assert.match(result.stderr, /candidates\[1\].*record permission excluded/);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /watch-care|v-light-watch|PRIVATE SENTINEL/,
  );
  assert.equal(w.read("old-ward").status, 0);
});

for (const id of ["other", "ward-lamp"])
  test(
    "isolates competing confirmations for one part with assertion ID " + id,
    (t) => {
      const w = propertyWorkspace(t, "term-references", "ward");
      const refs = w.load();
      const assertions = refs.mentions[4].assertions;
      const other = structuredClone(assertions[0]);
      Object.assign(other, {
        id,
        variant: "v-light-2024",
        edition: "2024",
        definition: { scope: "guide-v1-en-light", item: "lantern-care" },
      });
      delete other.revision;
      assertions.push(other);
      w.save(refs);
      assert.deepEqual(
        reopen(w, 1).map((a: { id: string }) => a.id),
        ["ward-duty"],
      );
      const error = w.read().stderr;
      assert.match(error, /assertions\[2\].*p\. 8.*conflicting/);
      if (id === "ward-lamp") assert.match(error, /duplicate/);
      assert.equal(w.read("old-ward").status, 0);
    },
  );

test("withholds the previous option after reassignment until the citation itself is rechecked", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const catalogue = w.load("variants");
  const link = catalogue.relationships.find(
    (r: { id: string }) => r.id === "r-light-legacy",
  );
  link.ref = "Simulated comparison of the revised membership record";
  link.basis = "pending";
  w.save(catalogue, "variants");
  const [unavailable, independent] = reopen(w, 1);
  assert.equal(unavailable.target, undefined);
  assert.equal(unavailable.status, "withheld");
  assert.match(unavailable.previous.reason, /wick/);
  assert.equal(unavailable.previous.variant, fixed.variant);
  assert.deepEqual(independent.target, edition);
  link.basis = w
    .check()
    .stderr.match(/repeat option comparison ([a-f0-9]{64})/)?.[1];
  assert.ok(link.basis);
  w.save(catalogue, "variants");
  const [stale] = reopen(w, 1);
  assert.deepEqual(stale, unavailable);
  const refs = w.load();
  const claim = refs.mentions[4].assertions[0];
  claim.ref = "FG-R4b";
  claim.assignment = claim.basis = "pending";
  w.save(refs);
  const check = w.read();
  claim.assignment = check.stderr.match(
    /assignment: repeat comparison ([a-f0-9]{64})/,
  )?.[1];
  claim.basis = check.stderr.match(
    /basis: repeat comparison ([a-f0-9]{64})/,
  )?.[1];
  assert.ok(claim.assignment && claim.basis, check.stderr);
  w.save(refs);
  const [renewed, other] = reopen(w);
  assert.deepEqual(renewed.target, fixed);
  assert.equal(renewed.ref, "FG-R4b");
  assert.deepEqual(other, independent);
  assert.equal(
    w.read("old-ward").status,
    1,
    "the separate 2014 comparison also needs review",
  );
});

for (const [field, change, reason] of [
  ["variant", "v-light-2024", /assignment/],
  ["edition", "2024", /different rules edition/],
  ["revision", "First printing", /rule revision/],
  ["assignment", "stale", /assignment/],
  ["printing", "First printing", /unexpected field/],
] as const) {
  test("isolates a wrong " + field + " at the fixed assertion", (t) => {
    const w = propertyWorkspace(t, "term-references", "ward");
    const refs = w.load();
    refs.mentions[4].assertions[0][field] = change;
    w.save(refs);
    const result = w.read();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /assertions\[0\].*p\. 8/);
    assert.match(result.stderr, reason);
    const assertions = JSON.parse(result.stdout)[2].assertions;
    assert.deepEqual(
      assertions
        .filter((a: { target?: unknown }) => a.target)
        .map((a: { id: string }) => a.id),
      ["ward-duty"],
    );
    assert.equal(w.read("old-ward").status, 0);
  });
}

test("withholds even the old reason on loss of permission to record the fixed option", (t) => {
  const w = propertyWorkspace(t, "term-references", "ward");
  const refs = w.load();
  refs.permissions.find(
    (p: { item: string }) => p.item === "lamp-care",
  ).decisions = [];
  w.save(refs);
  const result = w.read();
  assert.equal(result.status, 1);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /wick schedule|v-light-2014/,
  );
  assert.match(result.stdout, /ward-duty/);
});
