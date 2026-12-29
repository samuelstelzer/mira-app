import {
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { isDeepStrictEqual } from "node:util";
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

export function saveDraft(draft: Draft, previous?: unknown) {
  return save(draft.scope + "." + draft.part, draft, previous);
}

export function saveReview(review: { scope: string }, previous?: unknown) {
  return save(review.scope, review, previous);
}

function save(name: string, value: unknown, previous: unknown) {
  try {
    mkdirSync(directory, { recursive: true });
    const path = directory + "/" + name + ".json";
    const json = JSON.stringify(value, null, 2) + "\n";
    if (previous === undefined)
      return writeFileSync(path, json, { flag: "wx" });
    const pending = path + ".tmp";
    writeFileSync(pending, json, { flag: "wx" });
    try {
      if (!isDeepStrictEqual(JSON.parse(readFileSync(path, "utf8")), previous))
        throw new Error("changed since read");
      renameSync(pending, path);
    } catch (error) {
      rmSync(pending, { force: true });
      throw error;
    }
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
