import { readFileSync } from "node:fs";
import { readSources, readEditorialFile, variantFile } from "./source-file.ts";
import { checkVariants } from "./variants.ts";
import { readDrafts } from "./draft-files.ts";
import { directory, loadDuration } from "./duration-files.ts";
import { reopenDuration, reviewDuration } from "./duration.ts";
import { saveRecord } from "./save-record.ts";

function compare(variant: string, previous: unknown, readInput: () => string) {
  // The editor may leave standard input open while the terms change.
  let input: unknown;
  try {
    input = JSON.parse(readInput());
  } catch {
    return "expected duration comparison JSON on standard input";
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
  return reviewDuration(
    { reports, variants, drafts },
    variant,
    input,
    previous,
  );
}

export function recordDuration(
  [variant, mode, ...extra]: string[],
  readInput: () => string,
) {
  if (!variant || extra.length || (mode !== undefined && mode !== "--reopen"))
    return "expected <variant> [--reopen]";
  const { value, error } = loadDuration(variant);
  if (error) return error;
  const record =
    mode === "--reopen"
      ? reopenDuration(value)
      : compare(variant, value, readInput);
  if (typeof record === "string") return variant + ".json: " + record;
  return saveRecord(directory, variant, record, value, "duration");
}

if (import.meta.main) {
  const error = recordDuration(process.argv.slice(2), () =>
    readFileSync(0, "utf8"),
  );
  if (error) {
    console.error(directory + "/" + error);
    process.exitCode = 1;
  }
}
