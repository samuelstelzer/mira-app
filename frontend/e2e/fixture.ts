import { test as base, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

function sql(statement: string) {
  const project = process.env.MIRA_PROJECT;
  if (!project || !/^mira-test-[a-f0-9]{16}$/.test(project)) {
    throw new Error("Testdatenbank fehlt.");
  }
  return execFileSync(
    "docker",
    [
      "compose",
      "-f",
      "compose.yaml",
      "-p",
      project,
      "exec",
      "-T",
      "db",
      "psql",
      "-U",
      "mira",
      "-d",
      "mira",
      "-At",
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      statement,
    ],
    {
      cwd: fileURLToPath(new URL("../../", import.meta.url)),
      encoding: "utf8",
    },
  ).trim();
}

export const test = base.extend<{ db: typeof sql }>({
  db: [
    async ({}, use) => {
      // Capture the real seed once per disposable stack, before any scenario changes it.
      sql(`CREATE TABLE IF NOT EXISTS e2e_seed AS TABLE characters;
         DELETE FROM characters;
         INSERT INTO characters SELECT * FROM e2e_seed`);
      await use(sql);
    },
    { auto: true },
  ],
});
export { expect };
