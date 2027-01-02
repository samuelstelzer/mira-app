import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";

// Only the trusted, sequential statements of a single health test belong here.
// Each call commits before the browser reads from its own connection.
export async function withHealthDatabase(
  check: (query: (sql: string) => Promise<string>) => Promise<void>,
  statementTimeoutMs = 20_000,
) {
  if (
    !Number.isInteger(statementTimeoutMs) ||
    statementTimeoutMs < 1 ||
    statementTimeoutMs > 20_000
  )
    throw new Error("Invalid health fixture timeout");
  const project = process.env.MIRA_TEST_PROJECT;
  if (!project || !/^mira-app-test-[0-9a-f]{32}$/.test(project))
    throw new Error("Missing isolated health project");

  const child = spawn("docker", [
    "exec",
    "-i",
    project + "-db-1",
    "sh",
    "/migrator-psql.sh",
    "-qAt",
    "-v",
    "VERBOSITY=sqlstate",
  ]);
  // Classify only server errors. Never propagate the raw diagnostic stream.
  let failure: "statement cancelled" | "SQL failed" | undefined;
  const diagnostics = createInterface({
    input: child.stderr,
    crlfDelay: Infinity,
  });
  diagnostics.on("line", (line) => {
    const state = /^ERROR:\s+([A-Z0-9]{5})$/.exec(line)?.[1];
    if (state)
      failure = state === "57014" ? "statement cancelled" : "SQL failed";
  });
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
  lines.on("error", stop);
  diagnostics.on("error", stop);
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
        const line = await reader.next().catch(stop);
        if (!line || line.done) {
          // With ON_ERROR_STOP, psql exits 3 on script errors. Closing the
          // session rolls back the transaction. Never log SQL or stderr.
          const reason =
            (await closed) === 3 && failure
              ? failure + ", transaction rolled back"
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
    // Both server limits precede the client watchdog, even for a multi-step fixture.
    child.stdin.write(`SET ROLE mira_owner;
SET statement_timeout = ${statementTimeoutMs};
SET transaction_timeout = 25000;
\\echo ${marker}
`);
    const setupDeadline = setTimeout(stop, 30_000);
    try {
      const ready = await reader.next().catch(stop);
      if (!ready || ready.done || ready.value !== marker)
        throw new Error("Health fixture setup failed");
    } finally {
      clearTimeout(setupDeadline);
    }
    await check(query);
  } finally {
    child.stdin.end();
    const deadline = setTimeout(stop, 5_000);
    status = await closed;
    clearTimeout(deadline);
    lines.close();
    diagnostics.close();
  }
  if (status !== 0) throw new Error("Health fixture process failed");
}
