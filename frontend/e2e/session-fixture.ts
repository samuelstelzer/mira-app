import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

export const hour = 3600000,
  start = Date.UTC(2026, 11, 29, 17);
export const activity = "/api/session/activity";
export const target = process.env.MIRA_TEST_TARGET;
const clock = process.env.MIRA_TEST_CLOCK;
const project = process.env.MIRA_TEST_PROJECT;
if (
  !clock ||
  !target ||
  !project ||
  !/^mira-app-test-[a-f0-9]{32}$/.test(project)
)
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
  writeFileSync(String(clock), String(start + hours * hour));
}
