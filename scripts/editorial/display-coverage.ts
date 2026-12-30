import { draftRange, type Report } from "./drafts.ts";
import type { WordingRecords } from "./identity-evidence.ts";
import { inventoryOutcome } from "./inventory-outcome.ts";
import type { Decision, Use } from "./permissions.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import { checkProperties } from "./properties.ts";
import type { VariantEvidence } from "./variant-coverage.ts";
import { resumeWording } from "./wording.ts";

const outcomes = ["inventory", "catalogue", "targets", "wording"] as const;
const copyKeys = [
  "publication",
  "version",
  "revision",
  "language",
  "copyRef",
] as const;

export function decision({ id, result, terms }: Decision) {
  return result === "usable" ? { id, result, terms: terms?.id } : { result };
}

type RangeContext = {
  report: Report;
  item: string;
  range: Fields;
  path: string;
  issues: string[];
  presentationKey?: "presentation";
};

const uses = {
  catalogue: "catalogue",
  targets: "target-display",
  wording: "redistribution",
} as const satisfies Record<
  Exclude<(typeof outcomes)[number], "inventory">,
  Use
>;

// Reject a wrong unit before loading unrelated variant diagnostics.
export function isDisplaySelection(selection: Fields) {
  return (
    selection.unit === "spell" ||
    (Array.isArray(selection.outcomes) &&
      selection.outcomes.some(
        (output) => typeof output === "string" && Object.hasOwn(uses, output),
      ))
  );
}

export const obligations = ["credit", "changes", "restrictions"] as const;

export function checkObligations(
  review: Fields,
  at: string,
  permission: Decision,
  gaps: string[],
  issues: string[],
  use?: "translation" | "redistribution",
) {
  for (const key of obligations)
    if (key in review && typeof review[key] !== "string")
      issues.push(at + "." + key + ": expected a notice");
  if (permission.result !== "usable") return;
  const prefix = use ? use + ": " : "";
  if (review.decision !== permission.id)
    gaps.push(prefix + "recheck current decision");
  for (const key of obligations)
    if (review[key] !== permission.terms?.[key])
      gaps.push(prefix + "check " + key);
}

export function assessDisplay(
  { report, item, range, path, issues, presentationKey }: RangeContext,
  output: keyof typeof uses,
  gaps: string[],
  translation?: string,
) {
  const use = uses[output];
  const permission = report.permissions[use];
  if (permission.result !== "usable") gaps.push(use + " " + permission.result);
  const field = presentationKey ?? output;
  const at = path + "." + field;
  let support: "supported" | "unsupported" | "unverified" = "unverified";
  let reviewId: string | undefined;
  if (field in range) {
    const review = fields(
      range[field],
      at,
      ["scope", "language", "use", "ref", "support", "decision"],
      translation ? [...obligations, "translation"] : [...obligations],
      issues,
    );
    if (
      review.scope !== report.origin ||
      review.language !== (translation ? "de" : report.copy.language) ||
      review.translation !== translation ||
      review.use !== use ||
      !isIdentifier(review.ref) ||
      !isIdentifier(review.decision)
    )
      issues.push(
        at +
          ": expected a presentation review for this use, source and language",
      );
    if (review.support === "supported" || review.support === "unsupported")
      support = review.support;
    else issues.push(at + ".support: expected supported or unsupported");
    if (support !== "supported") gaps.push("presentation " + support);
    checkObligations(
      review,
      at,
      permission,
      gaps,
      issues,
      translation ? "redistribution" : undefined,
    );
    if (
      permission.result === "usable" &&
      review.decision === permission.id &&
      isIdentifier(review.ref)
    )
      reviewId = review.ref;
  } else gaps.push("presentation unverified");
  return {
    ...inventoryOutcome([{ item }], true, () => !gaps.length),
    use,
    support,
    review: reviewId,
    decision: decision(permission),
    gaps,
  };
}

export function inspectOfficialWording(
  context: Pick<RangeContext, "report" | "item" | "path" | "issues">,
  saved: WordingRecords,
) {
  const { report, item } = context;
  const { storage } = report.permissions;
  const gaps: string[] = [];
  if (storage.result !== "usable") gaps.push("storage " + storage.result);
  // Approval concerns positions even when a draft or comparison is stale.
  const range = draftRange(report, item, []);
  const pending =
    typeof range === "string"
      ? []
      : range.entries.flatMap((e, position) =>
          position &&
          (!e.part || e.inRangeBlockers?.some((b) => !b.startsWith("storage ")))
            ? [position]
            : [],
        );
  if (!report.approval) gaps.push("approval missing");
  else if (typeof range === "string" || pending.length)
    gaps.push("approval incomplete");
  const state = resumeWording(
    report,
    item,
    saved.drafts,
    saved.reviews.get(report.origin),
  );
  if (typeof range !== "string" && typeof state === "string")
    context.issues.push(
      context.path + ".wording: invalid excerpt or comparison link",
    );
  const verified =
    typeof state !== "string" && state.completeness === "verified";
  const pendingVerification =
    typeof state === "string"
      ? []
      : state.entries.flatMap((entry, position) =>
          position && entry.status !== "verified" ? [position] : [],
        );
  if (!verified) gaps.push("verify complete wording");
  return {
    gaps,
    verified,
    storage: decision(storage),
    approval: report.approval?.id,
    ...(pending.length ? { pendingApprovalPositions: pending } : {}),
    ...(pendingVerification.length
      ? { pendingVerificationPositions: pendingVerification }
      : {}),
  };
}

function inspectWording(context: RangeContext, saved: WordingRecords) {
  const { gaps, ...text } = inspectOfficialWording(context, saved);
  return { ...assessDisplay(context, "wording", gaps), ...text };
}

function inspectTargets(
  context: RangeContext,
  evidence: VariantEvidence | undefined,
  gaps: string[],
) {
  const { report, issues, path } = context;
  const permission = report.permissions.requirements;
  let comparison: { variant: string; occurrence: string } | undefined;
  const parts: {
    part: "count" | "restriction" | "distance";
    status: "confirmed" | "unknown";
  }[] = [];
  if (permission.result !== "usable")
    gaps.push("requirements " + permission.result);
  if (
    report.permissions["target-display"].result === "usable" &&
    !gaps.length
  ) {
    const assignment = evidence?.variants.find((v) =>
      v.occurrences.some(
        (o) => o.id === v.original && o.evidence.origin === report.origin,
      ),
    );
    const variant = assignment?.variant.id;
    const records =
      Array.isArray(evidence?.requirements) && isIdentifier(variant)
        ? evidence.requirements.filter((r) => r?.variant === variant)
        : [];
    if (
      evidence?.invalidAssignments?.has(report.origin) ||
      records.length > 1 ||
      (evidence?.requirements !== undefined &&
        !Array.isArray(evidence.requirements))
    )
      issues.push(path + ".targets: recheck the requirements comparison");
    else if (
      !evidence ||
      !isIdentifier(variant) ||
      !records.length ||
      !("targets" in records[0]) ||
      permission.terms?.requirementScope !== "targets-and-components"
    )
      gaps.push("check targets for this printing");
    else {
      // The target comparison is independent of components and their supplements.
      const checked = checkProperties(
        "requirements",
        records.map(({ components, ...record }) => record),
        evidence,
        variant,
      );
      const answer = checked.result;
      if (
        checked.issues.length ||
        !answer ||
        !("targets" in answer) ||
        !answer.targets
      )
        issues.push(path + ".targets: recheck the requirements comparison");
      else {
        comparison = { variant, occurrence: String(answer.occurrence) };
        for (const part of ["count", "restriction", "distance"] as const) {
          const status =
            answer.targets[part].status === "confirmed"
              ? "confirmed"
              : "unknown";
          parts.push({ part, status });
          if (status !== "confirmed") gaps.push("verify " + part);
        }
      }
    }
  }
  return {
    ...assessDisplay(context, "targets", gaps),
    requirements: decision(permission),
    comparison,
    ...(parts.length && {
      parts,
      partial:
        parts.some((p) => p.status === "confirmed") &&
        parts.some((p) => p.status === "unknown"),
    }),
  };
}

export function selectSpellRange(
  raw: unknown,
  path: string,
  reports: Report[],
  issues: string[],
  optional: string[],
) {
  const range = fields(
    raw,
    path,
    ["scope", "item", ...copyKeys, "page", "pageTo"],
    optional,
    issues,
  );
  const report = reports.find((r) => r.origin === range.scope);
  if (!report) {
    issues.push(path + ".scope: unknown source");
    return;
  }
  const { inventory, permissions, origin, copy } = report;
  if (permissions.inventory.result !== "usable")
    return {
      expected: null,
      reason: "inventory " + permissions.inventory.result,
    };
  if (!inventory) return { expected: null, reason: "recheck inventory" };
  const entry = inventory.entries[1];
  if (
    copyKeys.some((key) => range[key] !== copy[key]) ||
    entry?.kind !== "spell" ||
    inventory.item !== range.item ||
    entry.id !== range.item ||
    entry.page !== range.page ||
    (entry.pageTo ?? entry.page) !== range.pageTo
  ) {
    issues.push(path + ": expected the selected printing and bounded spell");
    return;
  }
  const item = String(entry.id);
  const complete = inventory.completeness === "complete";
  const gaps = complete ? [] : ["check inventory"];
  const context = { report, item, range, path, issues };
  const location = {
    scope: origin,
    item,
    copy,
    page: entry.page,
    pageTo: range.pageTo,
    expected: 1,
    inventory: {
      ...inventoryOutcome([{ item }], true, () => complete),
      decision: decision(permissions.inventory),
      gaps,
    },
  };
  return { location, context };
}

export function checkDisplayCoverage(
  selection: Fields,
  reports: Report[],
  saved: WordingRecords,
  evidence?: VariantEvidence,
) {
  const issues: string[] = [];
  if (selection.unit !== "spell")
    return { issues: ["coverage.unit: expected spell for display outcomes"] };
  if (saved.findings.length)
    return { issues: ["coverage: invalid draft or comparison file"] };
  const {
    id,
    unit,
    ranges,
    outcomes: requested,
  } = fields(
    selection,
    "coverage",
    ["id", "unit"],
    ["outcomes", "ranges"],
    issues,
  );
  if (
    !Array.isArray(requested) ||
    requested.length !== outcomes.length ||
    !outcomes.every((o) => requested.includes(o))
  )
    issues.push(
      "coverage.outcomes: expected inventory, catalogue, targets and wording",
    );
  if (!Array.isArray(ranges) || !ranges.length)
    return { issues: ["coverage.ranges: expected spell ranges"] };
  const seen = new Set<string>();
  const results = ranges.map((range, index) => {
    const at = "coverage.ranges[" + index + "]";
    if (seen.has(range?.scope)) issues.push(at + ": duplicate range");
    seen.add(range?.scope);
    const selected = selectSpellRange(
      range,
      at,
      reports,
      issues,
      Object.keys(uses),
    );
    if (!selected?.context) return selected;
    const { context, location } = selected;
    const { gaps } = location.inventory;
    return {
      ...location,
      catalogue: assessDisplay(context, "catalogue", [...gaps]),
      targets: inspectTargets(context, evidence, [...gaps]),
      wording: inspectWording(context, saved),
    };
  });
  return {
    issues,
    result: issues.length ? undefined : { id, unit, ranges: results },
  };
}
