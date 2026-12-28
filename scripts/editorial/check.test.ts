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

const file = "editorial/sources.yaml";
const fixture = readFileSync(new URL("../../" + file, import.meta.url), "utf8");

function workspace(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-editorial-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, "editorial"));
  return (input: string, ...args: string[]) => {
    writeFileSync(join(cwd, file), input);
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(import.meta.dirname, "check.ts"), ...args],
      { cwd, encoding: "utf8" },
    );
    return { status, stdout, stderr };
  };
}

test("reopens the Field Guide in a fresh process with no inventory or source texts", (t) => {
  const run = workspace(t);
  const first = run(fixture);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(run(fixture), first);
  const report = JSON.parse(first.stdout).find(
    (item: { origin: string }) => item.origin === "guide-v1-en-lantern",
  );
  assert.equal(report.purpose, "locate-and-assess");
  assert.deepEqual(report.basis, ["guide-v1-en-lantern", "e1"]);
  assert.deepEqual(report.editorReview, [{ id: "reply", conflictsWith: "e1" }]);
  assert.equal(report.captures.length, 3);
  const old = report.captures.find(
    (c: { result: string }) => c.result === "excluded",
  );
  assert.equal(old.id, "index-old");
  const saved = parse(fixture).find(
    (s: { id: string }) => s.id === report.origin,
  );
  assert.match(
    saved.captures.find((c: { id: string }) => c.id === old.id).reason,
    /omits the second page/,
  );
  const { lookup, inventory, storage, translation, redistribution } =
    report.permissions;
  assert.equal(lookup.result, "usable");
  assert.equal(inventory.result, "usable");
  assert.match(inventory.terms.material, /page ranges/);
  assert.match(inventory.terms.restrictions, /headings/);
  assert.equal(storage.result, "open");
  assert.match(storage.reason, /conflict/);
  assert.match(storage.next, /publisher/);
  assert.equal(translation.result, "open");
  assert.equal(redistribution.result, "excluded");
  assert.match(redistribution.reason, /prohibits/);
});

test("rejects an unsupported claim, accepts explicit uncertainty and rechecks only inventory", (t) => {
  const run = workspace(t);
  const source = parse(fixture).find(
    (s: { id: string }) => s.id === "guide-v1-en-lantern",
  );
  const original = JSON.parse(run(stringify([source])).stdout)[0].permissions;
  const index = source.decisions.findIndex(
    (d: { use: string }) => d.use === "inventory",
  );
  const claim = source.decisions[index];
  const restored = { ...claim, id: "restored", supersedes: "pending" };
  delete claim.termsRef;
  claim.reason = "PRIVATE SENTINEL";
  const invalid = stringify([source]);
  const failure = run(invalid);
  assert.deepEqual(failure, {
    status: 1,
    stdout: "",
    stderr:
      file +
      ":sources[0].decisions[" +
      index +
      "].termsRef: expected terms for inventory in this scope\n",
  });
  assert.deepEqual(run(invalid), failure);
  const pending = {
    id: "pending",
    use: "inventory",
    result: "open",
    reason: "Missing notice",
    next: "Request a copy",
  };
  source.decisions[index] = pending;
  const read = () => JSON.parse(run(stringify([source])).stdout)[0].permissions;
  assert.deepEqual(read(), { ...original, inventory: pending });
  source.decisions.push(restored);
  const resolved = read();
  assert.deepEqual(resolved, {
    ...original,
    inventory: { ...restored, terms: original.inventory.terms },
  });
  const dispute = {
    ...pending,
    id: "review",
    supersedes: "restored",
    reason: "Notice disputed",
    next: "Check revision",
  };
  source.decisions.push(dispute);
  const reopened = read();
  assert.deepEqual(reopened, { ...original, inventory: dispute });
  const history = parse(stringify([source]))[0].decisions;
  const previous = history.find(
    (d: { id: string }) => d.id === reopened.inventory.supersedes,
  );
  assert.equal(previous.termsRef, "inventory-notice");
  assert.equal(
    history.find((d: { id: string }) => d.id === previous.supersedes).reason,
    "Missing notice",
  );
});

test("flags a storage claim left standing despite the conflicting insert", (t) => {
  const source = parse(fixture).find(
    (s: { id: string }) => s.id === "guide-v1-en-lantern",
  );
  source.decisions = source.decisions.filter(
    (d: { id: string }) => d.id !== "disputed-storage",
  );
  const check = workspace(t)(stringify([source]));
  assert.equal(check.status, 1);
  assert.equal(check.stdout, "");
  assert.match(check.stderr, /terms\[3\].*storage/);
});

for (const result of ["open", "excluded"]) {
  test("withholds inventory after reassessment as " + result, (t) => {
    const source = parse(fixture).find(
      (s: { id: string }) => s.id === "guide-v1-en-lantern",
    );
    source.decisions.push({
      id: "recheck",
      supersedes: "record-structure",
      use: "inventory",
      result,
      reason: "Unreliable pagination",
      ...(result === "open" && { next: "Check page range" }),
    });
    const check = workspace(t)(stringify([source]), "inventory", source.id);
    assert.deepEqual(check, {
      status: 1,
      stdout: "",
      stderr: file + ": guide-v1-en-lantern.inventory: " + result + "\n",
    });
  });
}

for (const scope of [
  [],
  ["guide-v1-en-beacon"],
  ["guide-v1-de-lantern"],
  ["guide-v2-en-lantern"],
]) {
  test("blocks inventory outside its scope: " + scope.join(" "), (t) => {
    const result = workspace(t)(fixture, "inventory", ...scope);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /scope/);
  });
}

test("returns only applicable inventory facts for the requested scope", (t) => {
  const result = workspace(t)(fixture, "inventory", "guide-v1-en-lantern");
  assert.equal(result.status, 0, result.stderr);
  const decision = JSON.parse(result.stdout);
  assert.equal(decision.result, "usable");
  assert.equal(decision.terms.appliesTo, "guide-v1-en-lantern");
  assert.equal(decision.use, "inventory");
  assert.match(decision.terms.restrictions, /headings/);
});

const scope = "guide-v1-en-lantern";
const spell = ["opening", "scaling", "table", "notes"];

function resolvedSource() {
  const source = parse(fixture).find((s: { id: string }) => s.id === scope);
  const notice = source.terms.find(
    (term: { id: string }) => term.id === "storage-notice",
  );
  source.terms.push({
    ...notice,
    id: "answer",
    ref: "Publisher clarification C for notice B",
  });
  source.decisions.push({
    id: "resolved",
    use: "storage",
    result: "usable",
    supersedes: "disputed-storage",
    termsRef: "answer",
    reason: "Publisher confirms private storage",
  });
  return source;
}

test("keeps all four approved parts blocked by the saved storage conflict", (t) => {
  const check = workspace(t)(fixture, "excerpt", scope, ...spell);
  assert.equal(check.status, 1);
  assert.equal(check.stdout, "");
  assert.deepEqual(
    check.stderr.trimEnd().split("\n"),
    spell.map(
      (part, index) =>
        file +
        ": " +
        scope +
        "." +
        part +
        " (p. " +
        (index === 0 ? 8 : 9) +
        "): storage open (disputed terms)",
    ),
  );
});

test("checks one saved excerpt approval for both pages after storage is resolved", (t) => {
  const run = workspace(t);
  const source = resolvedSource();
  const { excerptApproval, ...pending } = source;
  const missing = run(stringify([pending]), "excerpt", scope, "opening");
  assert.deepEqual(missing, {
    status: 1,
    stdout: "",
    stderr: file + ": " + scope + ".opening (p. 8): approval missing\n",
  });
  assert.equal(excerptApproval.ref, "Simulated editor log, decision D1");
  const input = stringify([source]);
  const first = run(input, "excerpt", scope, ...spell);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(JSON.parse(first.stdout), {
    scope,
    parts: [
      { part: "opening", page: "8" },
      { part: "scaling", page: "9" },
      { part: "table", page: "9" },
      { part: "notes", page: "9" },
    ],
  });
  assert.deepEqual(run(input, "excerpt", scope, ...spell), first);
  assert.equal(run(input, "excerpt", scope, "notes").status, 0);
});

test("withholds the approved excerpt when storage is disputed again without leaking notes", (t) => {
  const run = workspace(t);
  const source = resolvedSource();
  const before = JSON.parse(run(stringify([source])).stdout)[0].permissions;
  source.decisions.push({
    id: "reopened",
    use: "storage",
    result: "open",
    termsRef: "storage-conflict",
    supersedes: "resolved",
    reason: "PRIVATE SENTINEL",
    next: "PRIVATE SENTINEL",
  });
  source.excerptApproval.ref = "PRIVATE SENTINEL";
  const input = stringify([source]);
  const check = run(input, "excerpt", scope, "table");
  assert.deepEqual(check, {
    status: 1,
    stdout: "",
    stderr:
      file + ": " + scope + ".table (p. 9): storage open (disputed terms)\n",
  });
  assert.deepEqual(run(input, "excerpt", scope, "table"), check);
  const after = JSON.parse(run(input).stdout)[0].permissions;
  assert.deepEqual(after.inventory, before.inventory);
  for (const decisions of [before, after]) {
    assert.equal(decisions.translation.result, "open");
    assert.equal(decisions.redistribution.result, "excluded");
  }
});

test("blocks both missing prerequisites separately for a saved excerpt", (t) => {
  const source = parse(fixture).find((s: { id: string }) => s.id === scope);
  delete source.excerptApproval;
  const check = workspace(t)(stringify([source]), "excerpt", scope, "notes");
  assert.equal(check.status, 1);
  assert.equal(check.stdout, "");
  assert.match(check.stderr, /storage open .*approval missing/);
});

test("rejects a saved excerpt approval without its decision reference", (t) => {
  const source = resolvedSource();
  delete source.excerptApproval.ref;
  const check = workspace(t)(stringify([source]), "excerpt", scope, "table");
  assert.equal(check.status, 1);
  assert.equal(check.stdout, "");
  assert.match(check.stderr, /sources\[0\]\.excerptApproval\.ref/);
});

test("blocks an ambiguous excerpt without blocking the clear part on the same page", (t) => {
  const run = workspace(t);
  const source = resolvedSource();
  source.excerptParts.find((p: { id: string }) => p.id === "notes").boundary =
    "uncertain";
  const input = stringify([source]);
  const both = run(input, "excerpt", scope, "table", "notes");
  assert.deepEqual(both, {
    status: 1,
    stdout: "",
    stderr: file + ": " + scope + ".notes (p. 9): uncertain boundary\n",
  });
  assert.equal(run(input, "excerpt", scope, "table").status, 0);
});

for (const args of [
  [scope],
  [scope, "table", "beacon"],
  ["guide-v1-en-beacon", "opening"],
  ["guide-v1-de-lantern", "table"],
  ["guide-v2-en-lantern", "notes"],
  [scope, "PRIVATE SENTINEL"],
]) {
  test("rejects an unmatched excerpt request for " + args.join(" "), (t) => {
    const check = workspace(t)(
      stringify([resolvedSource()]),
      "excerpt",
      ...args,
    );
    assert.equal(check.status, 1);
    assert.equal(check.stdout, "");
    assert.match(check.stderr, /excerpt/);
    assert.doesNotMatch(check.stderr, /PRIVATE SENTINEL/);
  });
}

const duplicate =
  "editorial/sources.yaml:sources[0].evidence[6].id: duplicate of sources[0].evidence[5].id";
const missing =
  "editorial/sources.yaml:sources[0].captures[2].from: expected non-empty text";
for (const errors of [[duplicate], [missing], [missing, duplicate]]) {
  test("reports only unrepaired errors: " + errors.join(", "), (t) => {
    const run = workspace(t);
    const source = parse(fixture).find(
      (s: { id: string }) => s.id === "guide-v1-en-lantern",
    );
    source.location = "PRIVATE SENTINEL";
    if (errors.includes(duplicate))
      source.evidence[6].id = source.evidence[5].id;
    if (errors.includes(missing)) delete source.captures[2].from;
    const input = stringify([source]);
    const result = run(input);
    assert.deepEqual(result, {
      status: 1,
      stdout: "",
      stderr: errors.join("\n") + "\n",
    });
    assert.deepEqual(run(input), result);
  });
}

test("rejects malformed input without parser excerpts", (t) => {
  const result = workspace(t)("- publication: [PRIVATE SENTINEL");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /sources.yaml:1/);
  assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE SENTINEL/);
});

test("locates unsupported aliases without exposing their names or values", (t) => {
  const result = workspace(t)(
    "- issuer: &private PRIVATE SENTINEL\n  revision: *private\n",
  );
  assert.deepEqual(result, {
    status: 1,
    stdout: "",
    stderr: "editorial/sources.yaml:2: unsupported YAML alias\n",
  });
});
