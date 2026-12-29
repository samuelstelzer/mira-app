import { readFileSync } from "node:fs";
import { readSources } from "./source-file.ts";
import { readDrafts, saveReview } from "./draft-files.ts";
import { compareWording } from "./wording.ts";

function run([scope, item, ...extra]: string[]) {
  if (!item || extra.length) return "expected <scope> <item>";
  const { findings, reports } = readSources();
  if (findings.length) return findings.join("\n");
  const report = reports.find((r) => r.origin === scope);
  if (!report) return "unknown scope";
  const saved = readDrafts(reports);
  if (saved.findings.length) return saved.findings.join("\n");
  let input: unknown;
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return "expected comparison JSON on standard input";
  }
  const previous = saved.reviews.get(scope);
  const result = compareWording(report, item, saved.drafts, input, previous);
  return typeof result === "string" ? result : saveReview(result, previous);
}

const error = run(process.argv.slice(2));
if (error) {
  console.error("editorial: " + error);
  process.exitCode = 1;
}
