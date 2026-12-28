import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import type { DraftFile, Draft, Report } from "./drafts.ts";

const directory = "editorial/drafts";

export function readDrafts(reports: Report[]) {
  const findings: string[] = [];
  const drafts: DraftFile[] = [];
  let files: string[];
  try {
    files = readdirSync(directory).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT")
      findings.push("cannot read draft directory");
    return { findings, drafts };
  }
  for (const [index, file] of files.entries()) {
    const [scope, part, extension, ...extra] = file.split(".");
    const report = reports.find((r) => r.origin === scope);
    if (
      !report ||
      !report.excerpts.some((p) => p.part === part) ||
      extension !== "json" ||
      extra.length
    ) {
      findings.push(
        "file at index " +
          index +
          ": expected <scope>.<part>.json for a known part",
      );
      continue;
    }
    let value: unknown;
    try {
      value = JSON.parse(readFileSync(directory + "/" + file, "utf8"));
    } catch {
      findings.push(file + ": cannot read draft JSON");
      continue;
    }
    drafts.push({ scope, part, value });
  }
  return { findings, drafts };
}

export function saveDraft(draft: Draft) {
  const name = draft.scope + "." + draft.part;
  try {
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      directory + "/" + name + ".json",
      JSON.stringify(draft, null, 2) + "\n",
      { flag: "wx" },
    );
  } catch (error) {
    return (
      name +
      ": " +
      ((error as NodeJS.ErrnoException).code === "EEXIST"
        ? "duplicate draft"
        : "cannot write draft")
    );
  }
}
