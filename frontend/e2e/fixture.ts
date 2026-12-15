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
  db: async ({}, use) => {
    await use(sql);
    sql(`INSERT INTO characters (id, name, level, current_hit_points, max_hit_points)
         VALUES ('mira-thalwind', 'Mira Thalwind', 5, 31, 42)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, level = EXCLUDED.level,
           current_hit_points = EXCLUDED.current_hit_points, max_hit_points = EXCLUDED.max_hit_points`);
  },
});
export { expect };
