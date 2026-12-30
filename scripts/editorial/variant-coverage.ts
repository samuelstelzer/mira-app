import type { Context } from "./properties.ts";
import { fields, type Fields } from "./record.ts";
import { inventoryOutcome } from "./inventory-outcome.ts";
import {
  materialFinding,
  type checkMaterialReview,
} from "./material-review.ts";
import { checkMaterialCoverage } from "./material-coverage.ts";
import { checkPropertyCoverage } from "./property-coverage.ts";
import type { checkVariants } from "./variants.ts";

export type VariantEvidence = Context & {
  questions: ReturnType<typeof checkVariants>["questions"];
  requirements: unknown;
  weights?: unknown;
  materialReview?: ReturnType<typeof checkMaterialReview>["result"];
};

function printing(
  raw: unknown,
  path: string,
  context: VariantEvidence,
  issues: string[],
) {
  const { scope, item, rulesEdition, revision } = fields(
    raw,
    path,
    ["scope", "item", "rulesEdition", "revision"],
    [],
    issues,
  );
  const report = context.reports.find((r) => r.origin === scope);
  const position = report?.inventory?.entries[1];
  if (
    !report ||
    !position ||
    position.id !== item ||
    position.kind !== "spell" ||
    report.inventory?.item !== item
  ) {
    issues.push(
      path + ".item: expected a bounded inventoried spell in this scope",
    );
    return;
  }
  if (
    report.copy.revision !== revision ||
    report.sourceDetails.rulesEdition !== rulesEdition
  ) {
    issues.push(
      path + ".revision: expected the selected printing and rules edition",
    );
    return;
  }
  const location = {
    scope: report.origin,
    item,
    copy: report.copy,
    rulesEdition,
    page: position.page,
    pageTo: position.pageTo ?? position.page,
    locator: position.locator,
    endBefore: position.endBefore,
    inventory: report.inventory.comparison?.ref,
    decision: report.permissions.inventory.id,
  };
  for (const { variant, occurrences } of context.variants) {
    const occurrence = occurrences.find(
      (o) => o.evidence.origin === scope && o.evidence.item.id === item,
    );
    if (!occurrence) continue;
    const { id, comparison, printing } = occurrence;
    return {
      ...location,
      variant: String(variant.id),
      assignment: {
        occurrence: id,
        ref: comparison.ref,
        decision: comparison.decision,
        corrections: comparison.corrections,
        printing,
      },
    };
  }
  const question: Fields | undefined = context.questions.find(
    (q: Fields) =>
      q.scope === scope && q.item === item && q.status !== "resolved",
  );
  if (question) {
    const { id, status, candidates, locator, reason, needed } = question;
    return {
      ...location,
      variant: undefined,
      assignment: {
        question: id,
        status,
        candidates,
        locator,
        reason,
        needed,
        decision: report.permissions.identity.id,
      },
    };
  }
  issues.push(
    path + ".scope: expected current assignment evidence or an open question",
  );
}

type Range = NonNullable<ReturnType<typeof printing>>;

function distinct(ranges: Range[]) {
  return [...new Set(ranges.flatMap((r) => (r.variant ? [r.variant] : [])))];
}

export function checkVariantCoverage(
  saved: Fields,
  evidence?: VariantEvidence,
) {
  if ("review" in saved) return checkMaterialCoverage(saved, evidence);
  if ("minimum" in saved || "weight" in saved)
    return checkPropertyCoverage(saved, evidence);
  const issues: string[] = [];
  const { id, kind, unit, outcomes, ranges } = fields(
    saved,
    "coverage",
    ["id", "kind", "unit"],
    ["outcomes", "ranges"],
    issues,
  );
  if (
    kind !== "spell" ||
    !Array.isArray(outcomes) ||
    outcomes.length !== 1 ||
    outcomes[0] !== "material"
  )
    issues.push("coverage.outcomes: expected the spell material question");
  if (!evidence || !Array.isArray(ranges) || !ranges.length)
    return {
      issues: [
        ...issues,
        "coverage.ranges: expected spell ranges and assignment evidence",
      ],
    };
  const members: Range[] = [];
  for (const [index, raw] of ranges.entries()) {
    const path = "coverage.ranges[" + index + "]";
    const range = printing(raw, path, evidence, issues);
    if (!range) continue;
    if (members.some((r) => r.scope === range.scope))
      issues.push(path + ".scope: duplicate printing");
    else members.push(range);
  }
  if (issues.length) return { issues };
  const findings = [];
  for (const variant of distinct(members)) {
    const finding = materialFinding(
      variant,
      evidence.requirements,
      evidence,
      "coverage.material (" + variant + ")",
      issues,
    );
    if (finding) findings.push(finding);
  }
  if (issues.length) return { issues };
  const settled = new Set(
    findings.filter((f) => f.status === "settled").map((f) => f.variant),
  );
  function summarize(group: Range[]) {
    const variants = distinct(group);
    const unresolved = group.filter((r) => !r.variant).map((r) => r.scope);
    const known = unresolved.length === 0;
    return {
      occurrences: group.map((r) => r.scope),
      variants,
      unresolved,
      counts: {
        occurrences: group.length,
        confirmed: variants.length,
        unresolved: unresolved.length,
      },
      expected: known ? variants.length : null,
      material: inventoryOutcome(
        variants.map((item) => ({ item })),
        known,
        (m) => settled.has(m.item),
      ),
    };
  }
  const languages = Object.fromEntries(
    [...new Set(members.map((r) => r.copy.language))].map((language) => [
      language,
      summarize(members.filter((r) => r.copy.language === language)),
    ]),
  );
  return {
    issues,
    result: {
      id,
      kind,
      unit,
      outcomes,
      ranges: members.map((member) => ({ ...member, ...summarize([member]) })),
      languages,
      combined: summarize(members),
      findings,
    },
  };
}
