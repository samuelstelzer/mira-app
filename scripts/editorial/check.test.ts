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
  return (input: string) => {
    writeFileSync(join(cwd, file), input);
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(import.meta.dirname, "check.ts")],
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
  assert.equal(report.permissions, "open");
});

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
