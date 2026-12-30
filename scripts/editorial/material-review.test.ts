import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { checkMaterialReview } from "./material-review.ts";
import { assess } from "./assessment.ts";
import { checkVariants } from "./variants.ts";
import { propertyWorkspace } from "./property-workspace.fixture.ts";

function workspace(t: TestContext) {
  return propertyWorkspace(t, "material-review", "signal-kit");
}

test("allows a fully deferred selection without requirement records", (t) => {
  const w = workspace(t);
  const saved = w.load();
  saved.entries = [saved.entries[3]];
  const { reports } = assess(w.load("sources"));
  const drafts = () => assert.fail();
  const { variants } = checkVariants(w.load("variants"), reports, drafts);
  const review = checkMaterialReview(saved, undefined, {
    variants,
    reports,
    drafts,
    observations: [],
  });
  assert.deepEqual(review.issues, []);
  assert.deepEqual(review.result?.counts, {
    selected: 1,
    examined: 0,
    settled: 0,
  });
});

test("reopens a closed selection with two answers and both outstanding actions", (t) => {
  const w = workspace(t);
  const before = w.load("requirements");
  const first = w.read();
  assert.equal(first.status, 0, first.stderr);
  const { status, counts, entries } = JSON.parse(first.stdout);
  assert.equal(status, "closed");
  assert.deepEqual(counts, { selected: 4, examined: 3, settled: 2 });
  const [lens, signal, hook, later] = entries;
  assert.equal(lens.status, "settled");
  assert.equal(lens.materials.lens.quantity.value.amount, 1);
  assert.equal(lens.materials.lens.minimum.value.amount, 7);
  assert.equal(lens.materials.lens.consumption.value, "not-consumed");
  assert.equal(signal.status, "settled");
  assert.equal(signal.material.status, "absent");
  assert.equal(signal.minimum.status, "inapplicable");
  assert.equal(hook.status, "open");
  assert.equal(hook.gaps[0].status, "disputed");
  assert.match(hook.gaps[0].reason, /equal authority/);
  assert.match(hook.gaps[0].needed, /publisher/i);
  assert.equal(hook.materials["brass-hook"].minimum.observations.length, 2);
  assert.equal(later.status, "deferred");
  assert.match(later.reason, /star sand/);
  assert.match(later.needed, /page 8/);
  assert.equal(w.read().stdout, first.stdout);
  assert.deepEqual(w.load("requirements"), before);
});

test("counts the same question once after adding another index of the deposit copy", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const flare = sources.find(
    (s: { id: string }) => s.id === "optics-v1-en-flare",
  );
  flare.captures.push({ ...flare.captures[0], id: "second-index" });
  w.save(sources, "sources");
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).counts, {
    selected: 4,
    examined: 3,
    settled: 2,
  });
});

for (const [label, change, reason] of [
  ["count override", (r) => (r.counts = { settled: 4 }), /unexpected field/],
  [
    "duplicate question",
    (r) => r.entries.push(r.entries[0]),
    /entries\[4\].variant/,
  ],
  ["empty scope", (r) => (r.entries = []), /nonempty selection/],
  [
    "unconfirmed variant",
    (r) => (r.entries[3].variant = "q-ward-third"),
    /entries\[3\].variant/,
  ],
  [
    "equipment",
    (r) => (r.entries[0].variant = "v-signal-rods"),
    /entries\[0\].variant/,
  ],
  [
    "unexplained deferral",
    (r) => delete r.entries[3].deferred.reason,
    /deferred.reason/,
  ],
  [
    "missing next step",
    (r) => (r.entries[3].deferred.needed = " "),
    /deferred.needed/,
  ],
] as [string, (review: any) => void, RegExp][]) {
  test("rejects a closed review with " + label, (t) => {
    const w = workspace(t);
    const saved = w.load();
    change(saved);
    w.save(saved);
    const result = w.check();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /material-review.yaml/);
    assert.match(result.stderr, reason);
    assert.equal(result.stdout, "");
  });
}

test("never infers absence from a missing requirement", (t) => {
  const w = workspace(t);
  const records = w.load("requirements");
  records.splice(1, 1);
  w.save(records, "requirements");
  const result = w.read();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /entries\[1\].*missing requirements/);
  assert.equal(result.stdout, "");
});

test("rechecks a changed minimum before counting unknown and then explicit absence", (t) => {
  const w = workspace(t);
  const records = w.load("requirements");
  const lens = records.find(
    (r: { variant: string }) => r.variant === "v-coastal-flare",
  ).components.materials.lens;
  for (const [statement, settled] of [
    ["unknown", 1],
    ["no-minimum", 2],
  ] as const) {
    lens.minimum = {
      order: 1,
      statement,
      basis: "pending",
      ...(statement === "unknown"
        ? {
            ref: "F1, damaged copy",
            reason: "Unreadable amount",
            needed: "Clear image of page 36",
          }
        : { ref: "F2, verified explicit exclusion of a minimum on page 36" }),
    };
    w.save(records, "requirements");
    const stale = w.read();
    assert.equal(stale.status, 1);
    assert.equal(stale.stdout, "");
    const basis = stale.stderr.match(
      /lens.minimum.basis: .* ([a-f0-9]{64})/,
    )?.[1];
    assert.ok(basis, stale.stderr);
    lens.minimum.basis = basis;
    w.save(records, "requirements");
    const result = w.read();
    assert.equal(result.status, 0, result.stderr);
    const { counts, entries } = JSON.parse(result.stdout);
    assert.deepEqual(counts, { selected: 4, examined: 3, settled });
    assert.equal(entries[0].materials.lens.minimum.value, undefined);
    assert.equal(
      entries[0].materials.lens.minimum.status,
      statement === "unknown" ? "unknown" : "absent",
    );
  }
});

test("leaves unrelated properties and deferred evidence outside the selected question", (t) => {
  const w = workspace(t);
  const duration = w.check("duration", "v-lantern-ward");
  const records = w.load("requirements");
  records[0].targets.count.value.amount = 99;
  records[0].components.materials.lens.minimum.value.amount = 99;
  w.save(records, "requirements");
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).counts.settled, 2);
  assert.equal(w.check().status, 1);
  assert.equal(duration.status, 0, duration.stderr);
  assert.equal(w.check("duration", "v-lantern-ward").stdout, duration.stdout);
});

test("counts an examined restriction without retaining the withdrawn facts", (t) => {
  const w = workspace(t);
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
  const records = w.load("requirements");
  w.save(
    records.filter((r: { variant: string }) => r.variant !== "v-coastal-flare"),
    "requirements",
  );
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE SENTINEL|lens/);
  const { counts, entries } = JSON.parse(result.stdout);
  assert.deepEqual(counts, { selected: 4, examined: 3, settled: 1 });
  assert.equal(entries[0].gaps[0].status, "restricted");
  assert.match(entries[0].gaps[0].needed, /permission/);
  assert.equal(w.check().status, 0);
});

test("keeps every required part open across several materials and ignores other properties", (t) => {
  const w = workspace(t);
  const saved = w.load();
  saved.entries = [{ variant: "v-lantern-ward" }];
  w.save(saved);
  const records = w.load("requirements");
  records[0].targets.count.value.amount = 99;
  records[0].components.somatic.ref = "Changed gesture evidence";
  w.save(records, "requirements");
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  const {
    counts,
    entries: [entry],
  } = JSON.parse(result.stdout);
  assert.deepEqual(counts, { selected: 1, examined: 1, settled: 0 });
  assert.equal(entry.targets, undefined);
  assert.equal(entry.verbal, undefined);
  assert.deepEqual(
    entry.gaps.map((gap: { part: string }) => gap.part),
    ["lens.consumption", "star-sand.minimum"],
  );
  assert.match(entry.gaps[0].needed, /consumption/);
  assert.match(entry.gaps[1].reason, /illegible/);
  assert.equal(entry.materials["star-sand"].consumption.value, "consumed");
  assert.equal(w.check().status, 1);
});

for (const withdrawn of [false, true]) {
  test(
    "withholds the hook minimum after losing the schedule and comparison" +
      (withdrawn ? " and permission" : ""),
    (t) => {
      const w = workspace(t);
      const sources = w.load("sources");
      const source = sources.find(
        (s: { id: string }) => s.id === "expedition-v1-en-ward",
      );
      source.evidence = [];
      if (withdrawn)
        source.decisions.push({
          id: "withdraw",
          use: "material-schedule",
          supersedes: "record-schedule",
          result: "excluded",
          reason: "Schedule permission withdrawn",
        });
      w.save(sources, "sources");
      const records = w.load("requirements");
      const spell = records.find(
        (r: { variant: string }) => r.variant === "v-ward-expedition",
      );
      delete spell.components.materials["brass-hook"].minimum.comparison;
      w.save(records, "requirements");
      const result = w.check("requirements", spell.variant);
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, /brass-hook.minimum/);
      const hook = JSON.parse(result.stdout).components.materials["brass-hook"];
      assert.deepEqual(hook.minimum, { status: "unverified" });
      assert.equal(hook.quantity.status, "confirmed");
      const review = w.read();
      assert.equal(review.status, 1);
      assert.equal(review.stdout, "");
      assert.match(w.check().stderr, /brass-hook.minimum/);
    },
  );
}

test("withholds both deferred notes after losing permission without changing the counts", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  sources[0].decisions.push({
    id: "withdraw",
    use: "requirements",
    supersedes: "record-requirements",
    result: "excluded",
    reason: "Use no longer allowed",
  });
  w.save(sources, "sources");
  w.save(w.load("requirements").slice(1), "requirements");
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout + result.stderr, /star sand|legible view/i);
  const { counts, entries } = JSON.parse(result.stdout);
  assert.deepEqual(counts, { selected: 4, examined: 3, settled: 2 });
  assert.equal(entries[3].status, "deferred");
  assert.match(entries[3].needed, /permission/);
  assert.equal(w.check().status, 0);
});

test("ignores a missing decision outside the examined selection but rejects it in the audit", (t) => {
  const w = workspace(t);
  const records = w.load("requirements");
  delete records[0].decision;
  w.save(records, "requirements");
  const result = w.read();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).counts, {
    selected: 4,
    examined: 3,
    settled: 2,
  });
  const audit = w.check();
  assert.equal(audit.status, 1);
  assert.match(audit.stderr, /requirements.yaml:requirements\[0\].decision/);
});

for (const deferredOnly of [false, true]) {
  test(
    "reports a duplicate requirement identity once " +
      (deferredOnly
        ? "when every question is deferred"
        : "outside the examined selection"),
    (t) => {
      const w = workspace(t);
      if (deferredOnly) {
        const saved = w.load();
        saved.entries = [saved.entries[3]];
        w.save(saved);
      }
      const records = w.load("requirements");
      records.push(records[0]);
      w.save(records, "requirements");
      const result = w.read();
      assert.equal(result.status, 1);
      assert.match(
        result.stderr,
        /requirements\[5\].variant: expected a unique variant ID/,
      );
      assert.equal(result.stderr.trim().split("\n").length, 1);
      assert.equal(result.stdout, "");
    },
  );
}
