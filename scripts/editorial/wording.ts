import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { draftRange, type DraftFile, type Report } from "./drafts.ts";
import { fields } from "./record.ts";

type Range = Exclude<ReturnType<typeof draftRange>, string>;

function position(range: Range, index: number) {
  const entry = range.entries[index];
  return (
    range.scope + "." + (entry.part ?? entry.kind) + " (p. " + entry.page + ")"
  );
}

function digest(value: unknown) {
  const normalized = JSON.stringify(value, (_, item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    return Object.fromEntries(
      Object.entries(item).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
  });
  return createHash("sha256").update(normalized).digest("hex");
}

// Bind the editorial comparison to the exact ordered drafts without storing a second transcription.
function reviewFor(report: Report, range: Range, ref: unknown) {
  const inventory = report.inventory;
  if (
    !inventory ||
    range.entries[1]?.kind !== "spell" ||
    inventory.item !== range.entries[1].id
  )
    return range.scope + ": expected a bounded spell";
  const missing = range.unmatched[0];
  if (missing)
    return (
      range.scope +
      "." +
      missing.part +
      " (p. " +
      missing.page +
      "): no matching inventory location"
    );
  const examined = [];
  for (let index = 1; index < range.entries.length; index++) {
    const entry = range.entries[index];
    if (entry.status === "open")
      return position(range, index) + ": missing draft";
  }
  for (const { draft } of range.entries.slice(1)) {
    if (!draft) return range.scope + ": incomplete context";
    examined.push({ part: draft.part, digest: digest(draft) });
  }
  const basis = digest({
    ref,
    source: report.sourceDetails,
    errata: report.errata,
    storage: report.permissions.storage,
    inventory: report.permissions.inventory,
    comparison: inventory.comparison,
    chapter: inventory.entries[0],
  });
  return { ref, scope: range.scope, item: range.item, basis, examined };
}

export function compareWording(
  report: Report,
  item: string,
  files: DraftFile[],
  input: unknown,
) {
  const range = draftRange(report, item, files);
  if (typeof range === "string") return range;
  const findings: string[] = [];
  const { ref, scope, copyRef, examined } = fields(
    input,
    report.origin + ".comparison",
    ["ref", "scope", "copyRef"],
    ["examined"],
    findings,
  );
  if (findings.length) return findings.join("\n");
  if (scope !== report.origin || copyRef !== report.copy.copyRef)
    return report.origin + ": different original";
  const review = reviewFor(report, range, ref);
  if (typeof review === "string") return review;
  if (!Array.isArray(examined))
    return report.origin + ": expected source observations";
  for (const [index, entry] of range.entries.slice(1).entries()) {
    const { part, parent, page, kind, qualifies, cell, draft } = entry;
    const expected = {
      part,
      parent,
      page,
      kind,
      ...(qualifies ? { qualifies } : {}),
      ...(cell ? { cell } : {}),
      wording: draft?.wording,
    };
    if (!isDeepStrictEqual(examined[index], expected))
      return (
        position(range, index + 1) +
        ": original wording, order or association differs"
      );
  }
  if (examined.length !== review.examined.length)
    return report.origin + ": extra source observations";
  return review;
}

export function wordingRange(
  report: Report,
  item: string,
  files: DraftFile[],
  review?: unknown,
) {
  const range = draftRange(report, item, files);
  if (typeof range === "string" || review === undefined) return range;
  const findings: string[] = [];
  const saved = fields(
    review,
    report.origin + ".review",
    ["ref", "scope", "item", "basis"],
    ["examined"],
    findings,
  );
  if (findings.length) return findings.join("\n");
  const current = reviewFor(report, range, saved.ref);
  if (typeof current === "string") return current;
  if (!Array.isArray(saved.examined))
    return report.origin + ": missing wording comparison";
  for (const [index, entry] of current.examined.entries()) {
    if (!isDeepStrictEqual(entry, saved.examined[index]))
      return (
        position(range, index + 1) +
        ": changed or out of order since comparison"
      );
  }
  if (!isDeepStrictEqual(current, saved))
    return report.origin + ": mismatched comparison basis";
  return {
    ...range,
    completeness: "verified",
    review: current,
    entries: range.entries.map((entry) =>
      entry.draft ? { ...entry, status: "verified" } : entry,
    ),
  };
}
