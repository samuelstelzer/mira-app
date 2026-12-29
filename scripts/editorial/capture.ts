import { readFileSync } from "node:fs";
import { readSources } from "./source-file.ts";
import { saveDraft } from "./draft-files.ts";
import { capture } from "./drafts.ts";

function run([scope, item, part, ...extra]: string[]) {
  if (!part || extra.length > 1 || (extra.length && extra[0] !== "--in-range"))
    return "expected <scope> <item> <part> [--in-range]";
  let input: unknown;
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return "expected draft JSON on standard input";
  }
  const { findings, reports } = readSources();
  if (findings.length) return findings.join("\n");
  const report = reports.find((r) => r.origin === scope);
  if (!report) return "unknown scope";
  const result = capture(report, item, part, input, extra[0] === "--in-range");
  if (!result.draft) return result.findings.join("\n");
  return saveDraft(result.draft);
}

const error = run(process.argv.slice(2));
if (error) {
  console.error("editorial: " + error);
  process.exitCode = 1;
}
