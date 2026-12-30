import { readFileSync } from "node:fs";
import { readSources, readEditorialFile, variantFile } from "./source-file.ts";
import { checkVariants } from "./variants.ts";
import { readDrafts } from "./draft-files.ts";
import { glossaryFile, saveName, withdrawName } from "./glossary-file.ts";

function recordName([mode, ...extra]: string[]) {
  if (mode === "--withdraw" && extra.length === 1)
    return withdrawName(extra[0]);
  if (extra.length || (mode !== undefined && mode !== "--recheck"))
    return "expected [--recheck] or --withdraw <id>";
  let input: unknown;
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return "expected name comparison JSON on standard input";
  }
  const { findings, reports } = readSources();
  if (findings.length) return findings.join("\n");
  const catalogue = readEditorialFile(variantFile);
  if (catalogue.findings.length) return catalogue.findings.join("\n");
  const drafts = () => readDrafts(reports);
  const { variants, findings: issues } = checkVariants(
    catalogue.value,
    reports,
    drafts,
  );
  if (issues.length) return issues.join("\n");
  return saveName({ variants, reports, drafts }, input, mode === "--recheck");
}

const error = recordName(process.argv.slice(2));
if (error) {
  console.error(glossaryFile + ": " + error);
  process.exitCode = 1;
}
