import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";

// Only the trusted, sequential statements of a single health test belong here.
// Each call commits before the browser reads from its own connection.
export async function withHealthDatabase(
  check: (query: (sql: string) => Promise<string>) => Promise<void>,
) {
  const project = process.env.MIRA_TEST_PROJECT;
  if (!project || !/^mira-app-test-[0-9a-f]{32}$/.test(project))
    throw new Error("Missing isolated health project");

  const child = spawn(
    "docker",
    ["exec", "-i", project + "-db-1", "sh", "/migrator-psql.sh", "-qAt"],
    { stdio: ["pipe", "pipe", "ignore"] },
  );
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  const reader = lines[Symbol.asyncIterator]();
  const closed = new Promise<number | null>((resolve) => {
    child.once("close", resolve);
  });
  const stop = () => {
    lines.close();
    child.kill();
  };
  child.once("error", () => lines.close());
  child.stdin.on("error", stop);
  child.stdout.on("error", stop);
  const marker = randomUUID();
  let active = false;
  let operation = 0;
  async function query(sql: string) {
    if (active) throw new Error("Concurrent health fixture operation");
    active = true;
    operation++;
    const deadline = setTimeout(stop, 30_000);
    try {
      // psql -c previously sent multi-statement fixtures as one transaction.
      child.stdin.write(`BEGIN;\n${sql}\n;\nCOMMIT;\n\\echo ${marker}\n`);
      const result: string[] = [];
      while (true) {
        const line = await reader.next();
        if (line.done) {
          // With ON_ERROR_STOP, psql exits 3 on script errors. Closing the
          // session rolls back the transaction. Never log SQL or stderr.
          const reason =
            (await closed) === 3
              ? "SQL failed, transaction rolled back"
              : "connection lost, commit unconfirmed";
          throw new Error(
            "Health fixture operation " + operation + ": " + reason,
          );
        }
        if (line.value === marker) return result.join("\n").trim();
        result.push(line.value);
      }
    } finally {
      clearTimeout(deadline);
      active = false;
    }
  }

  let status: number | null;
  try {
    child.stdin.write("SET ROLE mira_owner;\n");
    await check(query);
  } finally {
    child.stdin.end();
    const deadline = setTimeout(stop, 5_000);
    status = await closed;
    clearTimeout(deadline);
    lines.close();
  }
  if (status !== 0) throw new Error("Health fixture process failed");
}
