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

const { findings, reports } = readSources();
if (findings.length) {
  for (const finding of findings) console.error(file + ":" + finding);
  process.exitCode = 1;
} else if (process.argv.length === 2) {
  console.log(JSON.stringify(reports, null, 2));
} else {
  const [use, scope] = process.argv.slice(2);
  const report = reports.find((item) => item.origin === scope);
  if (use !== "inventory" || process.argv.length !== 4 || !report) {
    console.error(file + ": expected inventory and one known scope ID");
    process.exitCode = 1;
  } else {
    const decision = report.permissions.inventory;
    if (decision.result === "usable") {
      console.log(JSON.stringify(decision, null, 2));
    } else {
      console.error(
        file + ": " + report.origin + ".inventory: " + decision.result,
      );
      process.exitCode = 1;
    }
  }
}
