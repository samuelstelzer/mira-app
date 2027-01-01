import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";

const workflow = parse(readFileSync(".github/workflows/ci.yml", "utf8"));
const { verify, required } = workflow.jobs;

test("only candidate, pipeline and main pushes and main PRs run read-only", () => {
  assert.deepEqual(workflow.on, {
    push: { branches: ["main", "chore/integration-*", "chore/ci-pipeline"] },
    pull_request: { branches: ["main"] },
  });
  assert.deepEqual(workflow.permissions, {});
  assert.deepEqual(verify.permissions, { contents: "read" });
  assert.equal(required.permissions, undefined);
  const [checkout] = verify.steps;
  assert.match(checkout.uses, /^actions\/checkout@[a-f0-9]{40}$/);
  assert.deepEqual(checkout.with, { "persist-credentials": false });
});

test("the integration gate runs even when verification was skipped", () => {
  assert.deepEqual(Object.keys(workflow.jobs).sort(), ["required", "verify"]);
  assert.equal(required.name, "Mira CI required");
  assert.equal(required.needs, "verify");
  assert.equal(required.if, "always()");
  const [gate, rejectCancellation] = required.steps;
  assert.equal(gate.if, "always()");
  assert.equal(gate.shell, "pwsh");
  assert.equal(gate.env.RESULT, "${{ needs.verify.result }}");
  assert.equal(rejectCancellation.if, "cancelled()");
  assert.equal(rejectCancellation.run, "exit 1");
});

for (const [result, exitCode] of [
  ["success", 0],
  ["failure", 1],
  ["skipped", 1],
  ["cancelled", 1],
  ["", 1],
] as const) {
  test(`gate with result '${result}' exits ${exitCode}`, () => {
    const processResult = spawnSync(
      "pwsh",
      ["-NoProfile", "-NonInteractive", "-Command", required.steps[0].run],
      { env: { ...process.env, RESULT: result } },
    );
    if (processResult.error) throw processResult.error;
    assert.equal(processResult.status, exitCode);
  });
}

test("the browser step keeps pipefail and publishes only scenario and source markers", () => {
  const browser = verify.steps.at(-1);
  assert.equal(browser.shell, "bash");
  assert.equal(
    browser.run,
    "mise run test:e2e 2>&1 | mise exec -- node scripts/ci-e2e.ts",
  );
  const result = spawnSync(process.execPath, ["scripts/ci-e2e.ts"], {
    encoding: "utf8",
    input: [
      "Mira scenario: registration",
      "::error::unexpected private content",
      "Mira scenario: secret@example.test",
      "Error: password or cookie",
      "    at corrections (/workspace/frontend/e2e/registration.spec.ts:123:9)",
      "    at /workspace/frontend/e2e/private-data.ts:9:9",
      "Mira scenario: sign-in",
      "Mira scenario: first",
      "Mira scenario: correction",
      "Mira scenario: correction private data",
    ].join("\n"),
  });
  assert.equal(result.status, 0);
  assert.equal(result.stderr, "");
  assert.equal(
    result.stdout,
    "Mira scenario: registration\nregistration.spec.ts:123:9\nMira scenario: sign-in\nMira scenario: first\nMira scenario: correction\n",
  );
});

test("all required tasks block verification on failure", () => {
  const tasks = verify.steps
    .slice(0, -1)
    .map(
      (step) =>
        step.run?.match(/^mise run ([\w:-]+)(?: > \/dev\/null 2>&1)?$/)?.[1],
    )
    .filter(Boolean);
  assert.deepEqual(tasks, [
    "dependencies",
    "check",
    "test:local",
    "test:roles",
    "test:migration",
    "test:import",
    "test:stories",
  ]);
  for (const step of verify.steps) assert.equal(step.if, undefined);
  for (const job of [verify, required]) {
    assert.equal(job["continue-on-error"], undefined);
    for (const step of job.steps) {
      assert.equal(step["continue-on-error"], undefined);
    }
  }
});
