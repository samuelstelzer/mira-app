import { execFileSync } from "node:child_process";
export function fixture(sql: string, detached = false) {
  const project = process.env.MIRA_TEST_PROJECT;
  if (!project || !/^mira-app-test-[0-9a-f]{32}$/.test(project))
    throw new Error("Missing isolated sheet project");
  return execFileSync(
    "docker",
    [
      "exec",
      ...(detached ? ["-d"] : []),
      project + "-db-1",
      "sh",
      "/migrator-psql.sh",
      "-qAt",
      "-c",
      "SET ROLE mira_owner",
      "-c",
      sql,
    ],
    { encoding: "utf8" },
  ).trim();
}
