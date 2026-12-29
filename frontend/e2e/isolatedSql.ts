import { execFileSync } from "node:child_process";
const project = process.env.MIRA_TEST_PROJECT;
if (!project || !/^mira-app-test-[a-f0-9]{32}$/.test(project))
  throw Error("Missing isolated project");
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
