import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

export const hour = 3600000,
  start = Date.UTC(2026, 11, 29, 17);
const clock = process.env.MIRA_TEST_CLOCK;
const project = process.env.MIRA_TEST_PROJECT;
if (!clock || !project || !/^mira-app-test-[a-f0-9]{32}$/.test(project))
  throw Error("Missing isolated session fixture");
export function sql(statement: string) {
  return execFileSync(
    "docker",
    [
      "compose",
      "--env-file",
      ".env.example",
      "-f",
      "compose.yaml",
      "-p",
      String(project),
      "exec",
      "-T",
      "db",
      "sh",
      "/migrator-psql.sh",
      "-qAt",
      "-c",
      "SET ROLE mira_owner",
      "-c",
      statement,
    ],
    { cwd: "..", encoding: "utf8" },
  ).trim();
}
export function at(hours: number) {
  const instant = start + hours * hour;
  if (
    ["play", "spend", "dice", "counter", "choice"].includes(
      process.env.MIRA_TEST_CASE ?? "",
    )
  ) {
    if (!Number.isSafeInteger(instant)) throw Error("Invalid test clock");
    sql(`CREATE OR REPLACE FUNCTION app.play_clock() RETURNS timestamptz LANGUAGE sql VOLATILE
       SET search_path = pg_catalog, pg_temp AS $$ SELECT to_timestamp(${instant / 1000}) $$`);
  }
  writeFileSync(String(clock), String(instant));
}
