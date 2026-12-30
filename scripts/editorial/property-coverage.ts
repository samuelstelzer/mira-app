import { inventoryOutcome } from "./inventory-outcome.ts";
import { minimumOutcome } from "./material-coverage.ts";
import { materialFinding } from "./material-review.ts";
import { checkProperties } from "./properties.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import type { VariantEvidence } from "./variant-coverage.ts";

function originalRange(
  variant: string,
  kind: "spell" | "equipment",
  context: VariantEvidence,
) {
  const selection = context.variants.find(
    (v) => v.variant.id === variant && v.variant.kind === kind,
  );
  const original = selection?.occurrences.find(
    (o) => o.id === selection.original,
  );
  if (!original) return;
  const { origin, copy, item } = original.evidence;
  return {
    variant,
    kind,
    scope: origin,
    copy,
    item: item.id,
    page: item.page,
    pageTo: item.pageTo ?? item.page,
    locator: item.locator,
    endBefore: item.endBefore,
    occurrence: original.id,
    assignment: original.comparison.ref,
  };
}

function weightFinding(
  variant: string,
  scope: string,
  context: VariantEvidence,
  issues: string[],
) {
  const permission = context.reports.find((r) => r.origin === scope)
    ?.permissions.weight;
  if (permission?.id && permission.result !== "usable")
    return {
      status: "restricted",
      decision: permission.id,
      gaps: [
        {
          part: "weight",
          reason: "Weight permission " + permission.result,
          needed: "Obtain permission and recheck both weights.",
        },
      ],
    } as const;
  const { weights } = context;
  if (
    weights === undefined ||
    (Array.isArray(weights) && !weights.some((w) => w?.variant === variant))
  )
    return {
      status: "unexamined",
      gaps: [
        {
          part: "weight",
          reason: "No recorded weight review.",
          needed:
            "Check the table, headings and exceptions against the original.",
        },
      ],
    } as const;
  const checked = checkProperties("weight", weights, context, variant);
  for (const issue of checked.issues) issues.push("coverage.weight: " + issue);
  const result = checked.result;
  if (!result || !("withCase" in result) || checked.issues.length) return;
  const { withoutCase, withCase, evidence, unitGap } = result;
  const settled =
    withoutCase.status === "confirmed" && withCase.status === "confirmed";
  return {
    evidence,
    withoutCase,
    withCase,
    status: settled ? "settled" : "open",
    gaps: unitGap ? [unitGap] : [],
  } as const;
}

export function weightCoverage(
  weight: string,
  context: VariantEvidence,
  issues: string[],
) {
  const equipment = originalRange(weight, "equipment", context);
  if (!equipment) {
    issues.push("coverage.weight: expected a confirmed equipment variant");
    return;
  }
  const mass = weightFinding(weight, equipment.scope, context, issues);
  if (!mass) return;
  const members = [{ item: weight }];
  return {
    ...equipment,
    expected: members.length,
    examined: inventoryOutcome(
      members,
      true,
      () => mass.status !== "unexamined",
    ),
    settled: inventoryOutcome(members, true, () => mass.status === "settled"),
    finding: mass,
  };
}

export function checkPropertyCoverage(
  saved: Fields,
  context?: VariantEvidence,
) {
  const issues: string[] = [];
  const { id, unit, minimum, weight } = fields(
    saved,
    "coverage",
    ["id", "unit", "minimum", "weight"],
    [],
    issues,
  );
  if (!context || !isIdentifier(minimum) || !isIdentifier(weight))
    return {
      issues: [
        ...issues,
        "coverage: expected two variant IDs and current evidence",
      ],
    };
  const spell = originalRange(minimum, "spell", context);
  if (!spell)
    issues.push("coverage.minimum: expected a confirmed spell variant");
  const equipment = weightCoverage(weight, context, issues);
  if (!spell || !equipment || issues.length) return { issues };
  const material = materialFinding(
    minimum,
    context.requirements,
    context,
    "coverage.minimum",
    issues,
  );
  if (issues.length || !material) return { issues };
  const spells = [{ item: minimum, finding: material }];
  const settled = minimumOutcome(spells, "settled");
  return {
    issues,
    result: {
      id,
      unit,
      minimum: {
        ...spell,
        expected: settled.expected,
        examined: minimumOutcome(spells, "examined"),
        settled,
        finding: material,
      },
      weight: equipment,
    },
  };
}
