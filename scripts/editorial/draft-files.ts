import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import type { DraftFile, Draft, Report } from "./drafts.ts";

const directory = "editorial/drafts";

export function readDrafts(reports: Report[]) {
  const findings: string[] = [];
  const drafts: DraftFile[] = [];
  const reviews = new Map<string, unknown>();
  let files: string[];
  try {
    files = readdirSync(directory).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT")
      findings.push("cannot read draft directory");
    return { findings, drafts, reviews };
  }
  for (const [index, file] of files.entries()) {
    const [scope, part, extension, ...extra] = file.split(".");
    const report = reports.find((r) => r.origin === scope);
    const review = file === scope + ".json";
    if (
      !report ||
      (!review &&
        (!report.excerpts.some((p) => p.part === part) ||
          extension !== "json" ||
          extra.length))
    ) {
      findings.push(
        "file at index " +
          index +
          ": expected <scope>.json or <scope>.<part>.json for a known scope and part",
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
    if (review) reviews.set(scope, value);
    else drafts.push({ scope, part, value });
  }
  return { findings, drafts, reviews };
}

export function saveDraft(draft: Draft) {
  return save(draft.scope + "." + draft.part, draft);
}

export function saveReview(review: { scope: string }) {
  return save(review.scope, review);
}

function save(name: string, value: unknown) {
  try {
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      directory + "/" + name + ".json",
      JSON.stringify(value, null, 2) + "\n",
      { flag: "wx" },
    );
  } catch (error) {
    return (
      name +
      ": " +
      ((error as NodeJS.ErrnoException).code === "EEXIST"
        ? "duplicate draft or review"
        : "cannot write draft or review")
    );
  }
}
