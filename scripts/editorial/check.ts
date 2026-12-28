import { readFileSync } from "node:fs";
import { LineCounter, parseDocument, visit } from "yaml";
import { assess } from "./assessment.ts";

const file = "editorial/sources.yaml";

function readSources() {
  let input: string;
  try {
    input = readFileSync(file, "utf8");
  } catch {
    return { findings: ["cannot read sources"], reports: [] };
  }
  let sources: unknown;
  try {
    const lineCounter = new LineCounter();
    const doc = parseDocument(input, { stringKeys: true, lineCounter });
    const issue = doc.errors[0] ?? doc.warnings[0];
    if (issue) {
      const line = issue.linePos?.[0].line ?? 1;
      return {
        findings: [line + ": invalid YAML (" + issue.code + ")"],
        reports: [],
      };
    }
    const aliases: string[] = [];
    visit(doc, {
      Alias(_, node) {
        const { line } = lineCounter.linePos(node.range?.[0] ?? 0);
        aliases.push(line + ": unsupported YAML alias");
      },
    });
    if (aliases.length) return { findings: aliases, reports: [] };
    sources = doc.toJS({ maxAliasCount: 0 });
  } catch {
    return { findings: ["cannot decode YAML"], reports: [] };
  }
  return assess(sources);
}

function reject(reason: string) {
  console.error(file + ": " + reason);
  process.exitCode = 1;
}

function check([use, scope, ...requested]: string[]) {
  const { findings, reports } = readSources();
  if (findings.length) {
    for (const finding of findings) console.error(file + ":" + finding);
    process.exitCode = 1;
    return;
  }
  if (use === undefined) {
    console.log(JSON.stringify(reports, null, 2));
    return;
  }
  const report = reports.find((item) => item.origin === scope);
  if (use === "range" && (!report || requested.length !== 1))
    return reject("expected range <scope> <item> with a known scope");
  if ((use === "range" || (use === "parts" && !requested.length)) && report) {
    if (!report.inventory)
      return reject(
        scope +
          ".inventory: " +
          (report.inventoryBlocker ?? "missing inventory"),
      );
    if (use === "range") {
      if (report.inventory.item !== requested[0])
        return reject(scope + ".inventory: item outside the assessed range");
      if (report.inventory.completeness !== "complete")
        return reject(scope + ".inventory: range open");
    }
    console.log(JSON.stringify(report.inventory, null, 2));
    return;
  }
  if (use === "inventory" && report && !requested.length) {
    const decision = report.permissions.inventory;
    if (decision.result !== "usable")
      return reject(report.origin + ".inventory: " + decision.result);
    console.log(JSON.stringify(decision, null, 2));
    return;
  }
  if (use !== "excerpt")
    return reject(
      "expected inventory <scope>, parts <scope>, range <scope> <item> or excerpt <scope> <part> ... with a known scope",
    );
  if (!report) return reject("excerpt: missing or unknown scope");
  if (!requested.length)
    return reject(scope + ": expected at least one excerpt part");

  const parts = [];
  for (const [index, id] of requested.entries()) {
    const entry = report.excerpts.find((item) => item.part === id);
    if (!entry) {
      reject(
        scope + ": excerpt part at index " + index + " outside this scope",
      );
      continue;
    }
    const { part, page, blockers } = entry;
    if (blockers.length) {
      reject(scope + "." + part + " (p. " + page + "): " + blockers.join(", "));
      continue;
    }
    parts.push({ part, page });
  }
  if (parts.length === requested.length)
    console.log(JSON.stringify({ scope, parts }, null, 2));
}

check(process.argv.slice(2));
