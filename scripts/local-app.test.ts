import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const passwords = [
  "MIRA_DB_ADMIN_PASSWORD=sample-admin",
  "MIRA_DB_IMPORTER_PASSWORD=sample-import",
  "MIRA_DB_MIGRATOR_PASSWORD=sample-migrate",
  "MIRA_DB_PASSWORD='sample-admin# $x=1'",
];

function start(mode: string, lines: string[], shell = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-local-"));
  try {
    // Stop after validation, before Docker or any workspace tasks can run.
    mkdirSync(join(cwd, ".tmp"));
    writeFileSync(join(cwd, ".tmp/local-compose"), "unknown");
    writeFileSync(join(cwd, ".env"), lines.join("\r\n"));
    const env = { ...process.env };
    for (const key of Object.keys(env)) {
      if (/^MIRA_DB_/i.test(key)) delete env[key];
    }
    const result = spawnSync(
      "pwsh",
      ["-NoProfile", "-File", resolve("local-app.ps1"), mode],
      {
        cwd,
        env: { ...env, ...shell },
        encoding: "utf8",
      },
    );
    if (result.error) throw result.error;
    assert.equal(result.status, 1);
    const output = result.stdout + result.stderr;
    assert.doesNotMatch(output, /sample-/);
    return output;
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("setup reads four different passwords including a quoted hash", () => {
  assert.match(start("setup", passwords), /Unknown Compose project/);
});

test("setup names the missing importer in a legacy file", () => {
  const legacy = passwords.filter((line) => !line.includes("IMPORTER"));
  assert.match(start("setup", legacy), /MIRA_DB_IMPORTER_PASSWORD/);
});

test("setup rejects duplicate values across the shell and file", () => {
  const shell = { MIRA_DB_IMPORTER_PASSWORD: "sample-admin" };
  assert.match(start("setup", passwords, shell), /distinct database passwords/);
});

test("setup fills empty shell settings from the file", () => {
  const shell = { MIRA_DB_PORT: "", MIRA_DB_ADMIN_PASSWORD: "" };
  assert.match(
    start("setup", [...passwords, "MIRA_DB_PORT=55433"], shell),
    /Unknown Compose project/,
  );
});

test("dev validates the file port", () => {
  assert.match(
    start("dev", [...passwords, "MIRA_DB_PORT=65536"]),
    /Invalid MIRA_DB_PORT/,
  );
});

test("dev accepts just the reader and prioritizes the shell port", () => {
  const shell = { MIRA_DB_PORT: "55433" };
  assert.match(
    start("dev", [passwords[3], "MIRA_DB_PORT=0"], shell),
    /Unknown Compose project/,
  );
});
