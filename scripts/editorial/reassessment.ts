import type { Report } from "./drafts.ts";
import type { WordingRecords } from "./identity-evidence.ts";
import {
  assessDisplay,
  inspectOfficialWording,
  selectSpellRange,
} from "./display-coverage.ts";
import { digest } from "./evidence-digest.ts";
import { weightCoverage } from "./property-coverage.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import type { VariantEvidence } from "./variant-coverage.ts";

export function isReassessment(selection: Fields) {
  return "passages" in selection || "status" in selection;
}

function rejectClaims(record: object, path: string, issues: string[]) {
  if ("complete" in record)
    issues.push(path + ".complete: unsupported completion claim");
  for (const key of ["counts", "expected", "total"] as const)
    if (key in record)
      issues.push(
        path + "." + key + ": derive totals from the selected records",
      );
}

function reassessPassage(
  raw: unknown,
  path: string,
  reports: Report[],
  drafts: WordingRecords,
  issues: string[],
) {
  if (raw && typeof raw === "object") rejectClaims(raw, path, issues);
  const selected = selectSpellRange(raw, path, reports, issues, [
    "wording",
    "basis",
    "complete",
    "counts",
    "expected",
    "total",
  ]);
  if (!selected?.context) return selected;
  const { context, location } = selected;
  const { report, range } = context;
  if (
    "basis" in range &&
    (typeof range.basis !== "string" || !/^[a-f0-9]{64}$/.test(range.basis))
  )
    issues.push(path + ".basis: expected a display comparison digest");
  const text = inspectOfficialWording(context, drafts);
  const permission = report.permissions.redistribution;
  const pending = [...location.inventory.gaps, ...text.gaps];
  // A renewed decision or comparison invalidates the earlier display review.
  const basis =
    text.verified && permission.result === "usable" && range.wording
      ? digest({
          review: drafts.reviews.get(report.origin),
          permission,
          presentation: range.wording,
        })
      : undefined;
  if (basis && basis !== range.basis) pending.push("renew display review");
  return {
    ...location,
    unit: "spell" as const,
    basis,
    wording: {
      ...text,
      ...assessDisplay(context, "wording", pending),
    },
  };
}

export function checkReassessment(
  selection: Fields,
  reports: Report[],
  drafts: WordingRecords,
  evidence?: VariantEvidence,
) {
  const issues: string[] = [];
  const { id, ref, status, weight, passages } = fields(
    selection,
    "coverage",
    ["id", "status", "ref", "weight"],
    ["passages", "complete", "counts", "expected", "total"],
    issues,
  );
  rejectClaims(selection, "coverage", issues);
  if (status !== "closed" || !isIdentifier(ref))
    issues.push(
      "coverage.status: expected a closed pass and its review reference",
    );
  if (!Array.isArray(passages) || !passages.length)
    return {
      issues: ["coverage.passages: expected bounded spell contributions"],
    };
  if (!isIdentifier(weight) || !evidence)
    return {
      issues: ["coverage.weight: expected independent equipment evidence"],
    };
  if (drafts.findings.length)
    return { issues: ["coverage.passages: invalid draft or comparison file"] };
  const seen = new Set<string>();
  const current = passages.map((passage, index) => {
    const at = "coverage.passages[" + index + "]";
    if (seen.has(passage?.scope))
      issues.push(at + ".scope: duplicate passage contribution");
    seen.add(passage?.scope);
    return reassessPassage(passage, at, reports, drafts, issues);
  });
  const equipment = weightCoverage(weight, evidence, issues);
  if (issues.length || !equipment) return { issues };
  return {
    issues,
    result: {
      id,
      ref,
      status,
      passages: current,
      weight: { unit: "variant" as const, ...equipment },
    },
  };
}
