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
} else {
  console.log(JSON.stringify(reports, null, 2));
}
