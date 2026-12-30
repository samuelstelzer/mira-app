import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { propertyWorkspace } from "./property-workspace.fixture.ts";
import { digest } from "./evidence-digest.ts";
import { assess } from "./assessment.ts";
import { checkVariants } from "./variants.ts";
import { checkTermReferences } from "./term-references.ts";
import { checkReferenceReview, savedChecks } from "./reference-review.ts";

function workspace(t: TestContext) {
  return propertyWorkspace(t, "term-references", "ward");
}
type Workspace = ReturnType<typeof workspace>;
const review = (w: Workspace) => w.check("reference-review", "ward-pointers");
const proof = /[a-f0-9]{64}/;

function permissionNotice(w: Workspace, item: string) {
  if (item === "storage-notice" || item === "storage-conflict") {
    const notice = w
      .load("sources")[0]
      .terms.find((term: { id: string }) => term.id === item);
    return "  " + notice.ref.replaceAll(" ", "  ") + " ";
  }
  const { mentions, permissions } = w.load();
  const owner =
    item === "correction"
      ? mentions[8].correction
      : permissions.find((p: { item: string }) => p.item === item);
  const ref = owner.terms.find(
    (term: { use: string }) => term.use === "record",
  ).ref;
  return "  " + ref.replaceAll(" ", "  ") + " ";
}

const storageNotices = ["storage-notice", "storage-conflict"];
for (const owner of [
  "einheit",
  "watch-care",
  "correction",
  ...storageNotices,
]) {
  test(
    "rejects the permission notice for " +
      owner +
      " as a correction before offering either comparison",
    (t) => {
      const w = workspace(t);
      const refs = w.load();
      refs.mentions[8].correction.ref = permissionNotice(w, owner);
      Object.assign(refs.mentions[8].corrected, {
        ref: "New correction review",
        basis: "pending",
      });
      Object.assign(refs.mentions[9].recheck, {
        ref: "New recheck",
        basis: "pending",
      });
      w.save(refs);
      for (const spell of ["ward", "wacht"]) {
        const result = w.read(spell);
        assert.equal(result.status, 1);
        assert.match(
          result.stderr,
          /mentions\[8\].*correction.*already assigned/,
        );
        assert.doesNotMatch(result.stderr, proof);
        const links = JSON.parse(result.stdout);
        if (spell === "ward") assert.equal(links[4].status, "withheld");
        else {
          assert.equal(links[0].target.id, "einheit");
          assert.equal(links[0].comparison, undefined);
        }
      }
      const audit = w.check();
      assert.equal(audit.status, 1);
      assert.match(audit.stderr, /mentions\[8\].*correction.*already assigned/);
      assert.doesNotMatch(audit.stderr, proof);
    },
  );
}

for (const [part, owner] of [
  ["scaling", "einheit"],
  ["table", "watch-care"],
  ["closure", "correction"],
  ...storageNotices.flatMap((owner) =>
    ["scaling", "table", "closure"].map((part) => [part, owner]),
  ),
]) {
  test(
    "rejects " + owner + " as the " + part + " check even before binding",
    (t) => {
      const w = workspace(t);
      const saved = w.load("reference-review");
      Object.assign(saved[part], {
        ref: permissionNotice(w, owner),
        basis: "pending",
      });
      w.save(saved, "reference-review");
      const result = review(w);
      assert.match(
        result.stderr,
        new RegExp("review\\." + part + ".*independent review"),
      );
      assert.doesNotMatch(result.stderr, proof);
      assert.equal(JSON.parse(result.stdout).status, "open");
      const audit = w.check();
      assert.equal(audit.status, 1);
      assert.match(
        audit.stderr,
        new RegExp("review\\." + part + ".*independent review"),
      );
      assert.doesNotMatch(audit.stderr, proof);
    },
  );
}

test("reserves a source condition even before its first decision without exposing it", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const terms = sources[0].terms;
  const unused = {
    ...terms.find((term: { id: string }) => term.id === "storage-notice"),
    id: "unused-storage",
    ref: "PRIVATE SENTINEL additional condition",
  };
  terms.push(unused);
  w.save(sources, "sources");
  const audit = w.check();
  assert.equal(audit.status, 0, audit.stderr);
  assert.doesNotMatch(audit.stdout + audit.stderr, /PRIVATE SENTINEL/);
  const refs = w.load();
  refs.mentions[5].review.ref = unused.ref;
  refs.mentions[5].basis = "pending";
  w.save(refs);
  const denied = w.read("beacon");
  assert.match(denied.stderr, /mentions\[5\].*fresh comparison/);
  assert.doesNotMatch(denied.stderr, proof);
  assert.doesNotMatch(denied.stdout + denied.stderr, /PRIVATE SENTINEL/);
});

test("reserves every permission notice across all reference and review roles", (t) => {
  const w = workspace(t);
  const sources = w.load("sources");
  const refs = w.load();
  const review = w.load("reference-review");
  const { mentions: m } = refs;
  const { reports, findings } = assess(sources);
  const drafts = () => assert.fail("direct comparison opened drafts");
  const { variants } = checkVariants(w.load("variants"), reports, drafts);
  const checks = savedChecks(review, findings);
  assert.deepEqual(findings, []);
  const context = { reports, drafts, variants, checks };
  const { results, issues } = checkTermReferences(refs, context);
  assert.deepEqual(issues, []);
  const bounded = () =>
    checkReferenceReview(review, refs, results, context).issues;
  assert.deepEqual(bounded(), []);
  const claims = [
    m[0].review,
    m[1].review,
    m[2].review,
    m[3].review,
    ...m[4].assertions,
    m[5].review,
    m[6].review,
    m[7].review,
    m[7].resolution,
    m[8].printed,
    m[8].correction,
    m[8].corrected,
    m[9].printed,
    m[9].comparison,
    m[9].recheck,
  ];
  for (const owner of [...sources, ...refs.permissions, m[8].correction]) {
    for (const term of owner.terms ?? []) {
      const padded = "  " + term.ref.replaceAll(" ", "  ") + " ";
      for (const claim of claims) {
        const original = claim.ref;
        claim.ref = padded;
        const errors = checkTermReferences(refs, context).issues;
        claim.ref = original;
        assert.match(
          errors.join("\n"),
          /fresh comparison|evidence already assigned/,
          term.id + " as " + original,
        );
      }
      for (const part of ["scaling", "table", "closure"]) {
        const original = review[part].ref;
        review[part].ref = padded;
        const errors = bounded();
        review[part].ref = original;
        assert.match(
          errors.join("\n"),
          /independent review/,
          term.id + " as " + part,
        );
      }
    }
  }
});

test("isolates an identity shared by a sense and a footnote citation from unrelated mentions", (t) => {
  const w = workspace(t);
  const old = w.read("old-ward");
  const ward = JSON.parse(w.read().stdout);
  const refs = w.load();
  refs.mentions[5].id = refs.senses[0].id;
  w.save(refs);
  const unaffected = w.read("old-ward");
  assert.equal(unaffected.status, 0, unaffected.stderr);
  assert.equal(unaffected.stdout, old.stdout);
  assert.equal(JSON.parse(unaffected.stdout)[0].id, "ward-maintenance");
  const collision = /mentions\[5\].*duplicate.*senses\[0\]/;
  const affected = w.read();
  assert.match(affected.stderr, collision);
  assert.deepEqual(JSON.parse(affected.stdout), ward.slice(1));
  const beacon = w.read("beacon");
  assert.match(beacon.stderr, collision);
  assert.deepEqual(
    JSON.parse(beacon.stdout).map((m: { id: string }) => m.id),
    ["beacon-reminder"],
  );
  const selected = review(w);
  assert.match(selected.stderr, collision);
  assert.deepEqual(
    JSON.parse(selected.stdout).entries.map(
      (e: { status: string }) => e.status,
    ),
    ["recheck", "absent", "disputed", "deferred"],
  );
  const audit = w.check();
  assert.equal(audit.status, 1);
  assert.match(audit.stderr, collision);
});

test("withholds shared explanations when one candidate loses recording rights", (t) => {
  const w = workspace(t);
  const refs = w.load();
  const claim = refs.mentions[4].assertions[1];
  const mark = "PRIVATE SENTINEL v-light-watch";
  claim.question.needed = mark;
  claim.question.reason = mark;
  claim.reason = mark;
  claim.ref = "Watch comparison " + mark;
  claim.basis = "pending";
  w.save(refs);
  const pending = w.read();
  claim.basis = pending.stderr.match(
    /assertions\[1\].*basis: repeat comparison ([a-f0-9]{64})/,
  )?.[1];
  assert.ok(claim.basis, pending.stderr);
  w.save(refs);
  const allowed = w.read();
  assert.equal(allowed.status, 0, allowed.stderr);
  assert.match(allowed.stdout, /PRIVATE SENTINEL/);
  refs.permissions
    .find((p: { item: string }) => p.item === "watch-care")
    .decisions.push({
      id: "withdraw",
      supersedes: "allow-record",
      use: "record",
      result: "excluded",
      reason: mark,
    });
  w.save(refs);
  const denied = w.read();
  assert.equal(denied.status, 1);
  assert.match(denied.stderr, /record permission excluded/);
  assert.doesNotMatch(
    denied.stdout + denied.stderr,
    /PRIVATE SENTINEL|v-light-watch|watch-care/,
  );
  const audit = w.check();
  assert.equal(audit.status, 1);
  assert.doesNotMatch(
    audit.stdout + audit.stderr,
    /PRIVATE SENTINEL|v-light-watch|watch-care/,
  );
  const [fixed, choice] = JSON.parse(denied.stdout)[2].assertions;
  assert.equal(fixed.target.variant, "v-light-2014");
  assert.equal(choice.target.binding, "edition");
  assert.equal(choice.question.status, "withheld");
  assert.equal(choice.question.candidates.length, 1);
  assert.equal(choice.question.candidates[0].variant, "v-light-2024");
});

test("keeps a completed log bound to a single evidence digest", (t) => {
  const w = workspace(t);
  const saved = w.load("reference-review");
  saved.checks.push({ ...saved.checks[0], basis: saved.checks[1].basis });
  w.save(saved, "reference-review");
  const result = review(w);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /checks\[3\].*unique log/);
  assert.doesNotMatch(result.stdout + result.stderr, proof);
});

test("identifies a collision at the opening without losing the other three positions", (t) => {
  const w = workspace(t);
  const refs = w.load();
  const duplicate = structuredClone(refs.mentions[0]);
  duplicate.id = "ward-twin";
  refs.mentions.push(duplicate);
  w.save(refs);
  const result = review(w);
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /mentions\[10\].*duplicate position.*mentions\[0\]/,
  );
  const reopened = JSON.parse(result.stdout);
  assert.equal(reopened.status, "open");
  assert.deepEqual(
    reopened.entries.map((e: { status: string }) => e.status),
    ["recheck", "absent", "disputed", "deferred"],
  );
});

for (const prior of ["informal source", "printed review"] as const)
  test(
    "rejects a previously classified " + prior + " as an official correction",
    (t) => {
      const w = workspace(t);
      const refs = w.load();
      const reply = w
        .load("sources")[0]
        .evidence.find((e: { id: string }) => e.id === "reply");
      const previous =
        prior === "informal source" ? reply.ref : refs.mentions[8].printed.ref;
      refs.mentions[8].correction.ref = " " + previous.replaceAll(" ", "  ");
      refs.mentions[8].corrected.basis = "pending";
      w.save(refs);
      const denied = w.read("wacht");
      assert.match(denied.stderr, /correction.*already assigned/);
      assert.doesNotMatch(denied.stderr, proof);
      assert.equal(JSON.parse(denied.stdout)[0].comparison, undefined);
      assert.equal(JSON.parse(w.read().stdout)[4].previous.ref, "FG-R10");
    },
  );

for (const collision of ["id", "ref"] as const) {
  test(
    "rejects a second correction with the same " +
      collision +
      " even through a dependent lookup",
    (t) => {
      const w = workspace(t);
      const refs = w.load();
      const first = refs.mentions[8];
      const second = structuredClone(first);
      second.id = second.correction.mention = "ward-other";
      second.occurrence = 6;
      second.printed.ref = "Other printed pointer";
      second.printed.basis = "pending";
      second.corrected.ref = "Other corrected pointer";
      second.corrected.basis = "pending";
      if (collision === "id") second.correction.ref = "Another notice";
      else {
        second.correction.ref = "  " + first.correction.ref + " ";
        second.correction.id = "another-notice";
        for (const term of second.correction.terms)
          term.appliesTo = "another-notice";
      }
      refs.mentions.push(second);
      w.save(refs);
      const pending = w.read();
      second.printed.basis = pending.stderr.match(
        /mentions\[10\].*printed.* ([a-f0-9]{64})/,
      )?.[1];
      assert.ok(second.printed.basis, pending.stderr);
      w.save(refs);
      const denied = w.read("wacht");
      assert.equal(denied.status, 1);
      assert.match(
        denied.stderr,
        /mentions\[8\].*correction.*already assigned/,
      );
      assert.doesNotMatch(denied.stderr, proof);
      assert.equal(JSON.parse(denied.stdout)[0].comparison, undefined);
      const both = w.read();
      assert.match(both.stderr, /mentions\[10\].*correction.*already assigned/);
      assert.doesNotMatch(both.stderr, proof);
      assert.deepEqual(
        JSON.parse(both.stdout)
          .slice(4)
          .map((m: { status: string }) => m.status),
        ["withheld", "withheld"],
      );
    },
  );
}

for (const part of ["scaling", "table", "closure"]) {
  test(
    "requires an independent " +
      part +
      " log distinct from the source assessment",
    (t) => {
      const w = workspace(t);
      const saved = w.load("reference-review");
      const source = w.load("sources")[0];
      saved[part].ref =
        "  " +
        (part === "scaling"
          ? source.evidence[0].ref
          : source.inventory.comparison.ref) +
        " ";
      saved[part].basis = "pending";
      w.save(saved, "reference-review");
      const result = review(w);
      assert.match(
        result.stderr,
        new RegExp("review\\." + part + ".*independent review"),
      );
      assert.doesNotMatch(result.stderr, proof);
      assert.equal(JSON.parse(result.stdout).status, "open");
    },
  );
}

test("keeps the original table finding when another position tries to use its log", (t) => {
  const w = workspace(t);
  const saved = w.load("reference-review");
  saved.scaling.ref = " " + saved.table.ref + " ";
  saved.scaling.basis = "pending";
  w.save(saved, "reference-review");
  const result = review(w);
  assert.match(result.stderr, /scaling.*independent review/);
  assert.doesNotMatch(result.stderr, proof);
  const reopened = JSON.parse(result.stdout);
  assert.equal(reopened.entries[1].status, "recheck");
  assert.equal(reopened.entries[2].status, "disputed");
});

test("does not offer either digest for two new checks sharing one log", (t) => {
  const w = workspace(t);
  const saved = w.load("reference-review");
  for (const part of ["scaling", "table"]) {
    saved[part].ref = "Shared log";
    saved[part].basis = "pending";
  }
  w.save(saved, "reference-review");
  const result = review(w);
  assert.match(result.stderr, /scaling.*independent review/);
  assert.match(result.stderr, /table.*independent review/);
  assert.doesNotMatch(result.stderr, proof);
});

test("does not reissue the old negative review on renewed permission", (t) => {
  const w = workspace(t);
  const refs = w.load();
  const grants = refs.permissions.find(
    (p: { paragraph: number }) => p.paragraph === 2,
  );
  const record = grants.decisions[2];
  grants.decisions.push(
    {
      id: "denied",
      use: "record",
      result: "excluded",
      reason: "Withdrawn",
      supersedes: record.id,
    },
    { ...record, id: "renew", supersedes: "denied" },
  );
  w.save(refs);
  const saved = w.load("reference-review");
  saved.scaling.basis = "pending";
  saved.closure.basis = "pending";
  w.save(saved, "reference-review");
  const result = review(w);
  assert.match(result.stderr, /scaling.*fresh review/);
  assert.doesNotMatch(result.stderr, proof);
  assert.equal(JSON.parse(result.stdout).entries[1].status, "recheck");
});

test("rejects a shared comparison for the two footnote mentions before renewal", (t) => {
  const w = workspace(t);
  const refs = w.load();
  refs.mentions[6].review.ref = " " + refs.mentions[5].review.ref + " ";
  refs.mentions[6].basis = "pending";
  w.save(refs);
  const result = w.read("beacon");
  assert.match(result.stderr, /mentions\[6\].*fresh comparison/);
  assert.doesNotMatch(result.stderr, proof);
  assert.deepEqual(
    JSON.parse(result.stdout).map((m: { id: string }) => m.id),
    ["beacon-first"],
  );
});

test("does not let a different mention claim a retired comparison", (t) => {
  const w = workspace(t);
  const refs = w.load();
  refs.mentions[0].retired = [digest("Old inspection")];
  refs.mentions[5].review.ref = "Old  inspection";
  refs.mentions[5].basis = "pending";
  w.save(refs);
  const result = w.read("beacon");
  assert.match(result.stderr, /mentions\[5\].*fresh comparison/);
  assert.doesNotMatch(result.stderr, proof);
  assert.equal(JSON.parse(result.stdout).length, 2);
});

for (const original of [
  "guide-v1-en-lantern",
  "threshold-v1-en-light",
  "watch-v1-en-light",
]) {
  test(
    "does not treat " +
      original +
      " as the original definition of the translated passage",
    (t) => {
      const w = workspace(t);
      const sources = w.load("sources");
      sources.find(
        (s: { id: string }) => s.id === "guide-v1-de-units",
      ).originalScope = original;
      const refs = w.load();
      Object.assign(refs.mentions[9].comparison, {
        result: "divergent",
        basis: "pending",
      });
      w.save(refs);
      w.save(sources, "sources");
      const result = w.read("wacht");
      assert.match(result.stderr, /comparison.*original definition/);
      assert.doesNotMatch(result.stderr, proof);
      const [local] = JSON.parse(result.stdout);
      assert.equal(local.target.id, "einheit");
      assert.equal(local.comparison, undefined);
      assert.equal(w.read().status, 0);
    },
  );
}

for (const collision of ["position", "identity"] as const) {
  test(
    "isolates a duplicate beacon " +
      collision +
      " from the other spell and its closure",
    (t) => {
      const w = workspace(t);
      const ward = w.read();
      const closed = review(w);
      const refs = w.load();
      const duplicate = structuredClone(refs.mentions[5]);
      if (collision === "position") duplicate.id = "beacon-double";
      else duplicate.occurrence = 4;
      duplicate.review.ref = "Second review";
      refs.mentions.push(duplicate);
      w.save(refs);
      const unaffected = w.read();
      assert.equal(unaffected.status, 0, unaffected.stderr);
      assert.equal(unaffected.stdout, ward.stdout);
      const repeated = review(w);
      assert.equal(repeated.status, 0, repeated.stderr);
      assert.equal(repeated.stdout, closed.stdout);
      const beacon = w.read("beacon");
      assert.equal(beacon.status, 1);
      assert.match(beacon.stderr, /mentions\[10\].*duplicate.*mentions\[5\]/);
      assert.deepEqual(
        JSON.parse(beacon.stdout).map((m: { id: string }) => m.id),
        ["beacon-first", "beacon-reminder"],
      );
      const audit = w.check();
      assert.equal(audit.status, 1);
      assert.match(audit.stderr, /mentions\[10\].*duplicate.*mentions\[5\]/);
    },
  );
}
