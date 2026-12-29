import { createHash } from "node:crypto";
import { fields } from "./record.ts";
import type { DraftEntry, Report } from "./drafts.ts";

function digest(value: unknown) {
  const normalized = JSON.stringify(value, (_, item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    return Object.fromEntries(
      Object.entries(item).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
  });
  return createHash("sha256").update(normalized).digest("hex");
}

export type Gap = { part: string; reason: string; needed: string };
type WorkPackage = "open" | "closed";
export type Finding = {
  part: string;
  ref: string;
  basis: string;
} & ({ gap: Gap } | { digest: string });

export function readGaps(value: unknown, path: string, errors: string[]) {
  const gaps = new Map<string, Gap>();
  if (!Array.isArray(value)) {
    errors.push(path + ": expected gaps list");
    return gaps;
  }
  for (const [index, item] of value.entries()) {
    const at = path + "[" + index + "]";
    const gap = fields(
      item,
      at,
      ["part", "reason", "needed"],
      [],
      errors,
    ) as Gap;
    if (gaps.has(gap.part)) errors.push(at + ": duplicate gap");
    gaps.set(gap.part, gap);
  }
  return gaps;
}

// A correction to a table affects its contents, not independent paragraphs.
// Without an explicit assignment the correction applies to the whole scope.
function corrections(report: Report, entry: DraftEntry) {
  return report.errata.filter(({ id }) => {
    const links = report.excerpts.filter((p) => p.correction === id);
    return (
      !links.length ||
      links.some(
        (p) =>
          p.part === entry.part ||
          p.entry?.kind === "spell" ||
          (p.entry?.kind === "table" &&
            report.inventory?.entries.some(
              (table) =>
                table.id === entry.parent &&
                table.parent === p.entry?.parent &&
                table.order === p.entry?.order,
            )),
      )
    );
  });
}

function sharedBasis(report: Report) {
  return {
    source: report.sourceDetails,
    storage: report.permissions.storage,
    inventory: report.permissions.inventory,
    comparison: report.inventory?.comparison,
  };
}

export function evidence(report: Report, entry: DraftEntry, ref: string) {
  const { label: chapterLabel, ...chapter } = report.inventory?.entries[0] ?? {
    label: undefined,
  };
  const { label, ...position } = entry;
  return digest({
    ...sharedBasis(report),
    chapter,
    ref,
    copy: report.copy,
    errata: corrections(report, entry),
    entry: position,
  });
}

export function checkedDraft(draft: unknown) {
  return digest(draft);
}

export function recordReview(
  scope: string,
  item: string,
  ref: string,
  workPackage: WorkPackage,
  examined: Finding[],
) {
  const record = { scope, item, ref, workPackage, examined };
  return { ...record, basis: digest(record) };
}

export function readReview(
  report: Report,
  item: string,
  entries: DraftEntry[],
  value: unknown,
) {
  const path = report.origin + ".review";
  const errors: string[] = [];
  const saved = fields(
    value,
    path,
    ["ref", "scope", "item", "basis"],
    ["examined", "workPackage"],
    errors,
  );
  if (errors.length) return errors.join("\n");
  const { basis, ...record } = saved;
  const { ref, examined, workPackage } = record;
  if (
    record.scope !== report.origin ||
    record.item !== item ||
    !Array.isArray(examined) ||
    examined.length !== entries.length
  )
    return path + ": mismatched comparison range";
  // Earlier complete reviews used a single shared basis and a digest per draft.
  const legacy = !("workPackage" in record);
  const state = legacy ? "open" : workPackage;
  const legacyStale =
    legacy &&
    basis !==
      digest({
        ...sharedBasis(report),
        chapter: report.inventory?.entries[0],
        ref,
        errata: report.errata,
      });
  if (
    typeof basis !== "string" ||
    !/^[a-f0-9]{64}$/.test(basis) ||
    (state !== "open" && state !== "closed") ||
    (!legacy && digest(record) !== basis)
  )
    return path + ": mismatched comparison basis";
  const findings: Finding[] = [];
  for (const [index, entry] of entries.entries()) {
    const at = path + ".examined[" + index + "]";
    const check = fields(
      examined[index],
      at,
      legacy ? ["part", "digest"] : ["part", "ref", "basis"],
      legacy ? [] : ["gap", "digest"],
      errors,
    );
    if (!entry.part || check.part !== entry.part)
      return at + ": missing or out of order comparison";
    if ("gap" in check) {
      const gap = readGaps([check.gap], at, errors);
      if ("digest" in check || !gap.has(entry.part))
        errors.push(at + ": mismatched gap");
    } else if (
      typeof check.digest !== "string" ||
      !/^[a-f0-9]{64}$/.test(check.digest)
    )
      errors.push(at + ": expected draft digest");
    if (errors.length) return errors.join("\n");
    findings.push(
      legacy
        ? {
            part: entry.part,
            ref: String(ref),
            basis: legacyStale ? "" : evidence(report, entry, String(ref)),
            digest: String(check.digest),
          }
        : (check as Finding),
    );
  }
  const checkedState: WorkPackage = state;
  return {
    ref: String(ref),
    workPackage: checkedState,
    examined: findings,
  };
}
