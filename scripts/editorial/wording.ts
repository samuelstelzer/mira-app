import { isDeepStrictEqual } from "node:util";
import {
  checkDrafts,
  draftRange,
  type DraftEntry,
  type DraftFile,
  type Report,
} from "./drafts.ts";
import { fields } from "./record.ts";
import {
  checkedDraft,
  evidence,
  readGaps,
  readReview,
  recordReview,
  type Finding,
  type Gap,
} from "./wording-review.ts";

function position(scope: string, entry: DraftEntry) {
  return scope + "." + (entry.part ?? entry.kind) + " (p. " + entry.page + ")";
}

type Progress = DraftEntry & { reason?: string; gap?: Gap; reviewRef?: string };

// Inspect evidence independently of the disclosure rules for dependent drafts.
function inspect(
  report: Report,
  item: string,
  files: DraftFile[],
  previous: unknown,
) {
  const range = draftRange(report, item, []);
  if (typeof range === "string") return range;
  const { scope } = range;
  if (range.entries[1]?.kind !== "spell" || item !== range.entries[1].id)
    return scope + ": expected a bounded spell";
  const missing = range.unmatched[0];
  if (missing)
    return (
      scope +
      "." +
      missing.part +
      " (p. " +
      missing.page +
      "): no matching inventory location"
    );
  const parts = range.entries.slice(1);
  const review =
    previous === undefined
      ? undefined
      : readReview(report, item, parts, previous);
  if (typeof review === "string") return review;
  const { findings, drafts, problems } = checkDrafts(report, files);
  const entries = parts.map((entry, index): Progress => {
    const { part } = entry;
    if (!part) return { ...entry, reason: "missing excerpt assignment" };
    const saved = review?.examined[index];
    const draft = drafts.get(part);
    const blocker = problems.get(part) || entry.inRangeBlockers?.join(", ");
    const prior = {
      ...entry,
      reviewRef: saved?.ref,
      ...(!draft && saved && "gap" in saved && { gap: saved.gap }),
    };
    if (blocker) return { ...prior, status: "blocked", reason: blocker };
    if (!saved)
      return draft
        ? { ...entry, status: "draft", reason: "awaiting comparison" }
        : { ...entry, reason: "missing draft" };
    if (saved.basis !== evidence(report, entry, saved.ref))
      return {
        ...prior,
        status: "stale",
        reason: "mismatched comparison basis",
      };
    if ("gap" in saved)
      return draft
        ? { ...prior, status: "draft", reason: "awaiting comparison" }
        : { ...prior, status: "gap" };
    if (!draft || saved.digest !== checkedDraft(draft))
      return {
        ...prior,
        status: "stale",
        reason: draft ? "changed since comparison" : "missing draft",
      };
    return { ...prior, status: "verified" };
  });
  const completeness: "verified" | "open" = entries.every(
    (e) => e.status === "verified",
  )
    ? "verified"
    : "open";
  const result = {
    ...range,
    entries: [range.entries[0] as Progress, ...entries],
    workPackage: review?.workPackage ?? "open",
    completeness,
  };
  return { result, review, drafts, findings, parts };
}

export function resumeWording(
  report: Report,
  item: string,
  files: DraftFile[],
  previous?: unknown,
) {
  const state = inspect(report, item, files, previous);
  return typeof state === "string" ? state : state.result;
}

export function compareWording(
  report: Report,
  item: string,
  files: DraftFile[],
  input: unknown,
  previous?: unknown,
) {
  const state = inspect(report, item, files, previous);
  if (typeof state === "string") return state;
  const { result, review, drafts, findings } = state;
  const path = report.origin + ".comparison";
  const {
    ref,
    scope,
    copyRef,
    examined,
    gaps = [],
    workPackage = "open",
  } = fields(
    input,
    path,
    ["ref", "scope", "copyRef"],
    ["examined", "gaps", "workPackage"],
    findings,
  );
  const remaining = readGaps(gaps, path + ".gaps", findings);
  if (findings.length) return findings.join("\n");
  if (scope !== report.origin || copyRef !== report.copy.copyRef)
    return report.origin + ": different original";
  if (typeof ref !== "string" || !Array.isArray(examined))
    return path + ": expected source observations";
  if (workPackage !== "open" && workPackage !== "closed")
    return path + ": expected open or closed work package";
  if (review?.ref === ref || review?.examined.some((f) => f.ref === ref))
    return path + ": duplicate comparison reference";
  const checks: Finding[] = [];
  let next = 0;
  for (const [index, entry] of result.entries.slice(1).entries()) {
    const at = position(report.origin, entry);
    const { part, parent, page, kind, qualifies, cell } = entry;
    if (!part) return at + ": missing draft assignment";
    const draft = drafts.get(part);
    const gap = remaining.get(part);
    const prior = review?.examined[index];
    if (
      prior &&
      (entry.status === "verified" || entry.status === "gap") &&
      !gap &&
      examined[next]?.part !== part
    ) {
      checks.push(prior);
      continue;
    }
    const basis = evidence(report, state.parts[index], ref);
    if (gap) {
      if (draft) return at + ": gap conflicts with draft";
      remaining.delete(part);
      checks.push({ part, ref, basis, gap });
      continue;
    }
    if (!draft) return at + ": missing draft";
    const expected = {
      part,
      parent,
      page,
      kind,
      ...(qualifies ? { qualifies } : {}),
      ...(cell ? { cell } : {}),
      wording: draft.wording,
    };
    if (!isDeepStrictEqual(examined[next++], expected))
      return at + ": original wording, order or association differs";
    checks.push({ part, ref, basis, digest: checkedDraft(draft) });
  }
  if (next !== examined.length || remaining.size)
    return path + ": extra source observations or gaps";
  if (
    !next &&
    Array.isArray(gaps) &&
    !gaps.length &&
    review?.workPackage === workPackage
  )
    return path + ": no new observations";
  return recordReview(report.origin, item, ref, workPackage, checks);
}

export function wordingRange(
  report: Report,
  item: string,
  files: DraftFile[],
  review?: unknown,
) {
  const range = draftRange(report, item, files);
  if (typeof range === "string") return range;
  if (review === undefined) return { ...range, workPackage: "open" as const };
  const result = resumeWording(report, item, files, review);
  if (typeof result === "string") return result;
  const stale = result.entries.find((e) => e.status === "stale");
  if (stale) return position(report.origin, stale) + ": " + stale.reason;
  return {
    ...result,
    review,
    entries: result.entries.map((entry, index): Progress => ({
      ...entry,
      draft: range.entries[index].draft,
    })),
  };
}
