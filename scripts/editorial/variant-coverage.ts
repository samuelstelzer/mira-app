import type { Context } from "./properties.ts";
import { fields, type Fields } from "./record.ts";
import { inventoryLimit, inventoryOutcome } from "./inventory-outcome.ts";
import {
  materialFinding,
  type checkMaterialReview,
} from "./material-review.ts";
import { checkMaterialCoverage } from "./material-coverage.ts";
import { checkPropertyCoverage } from "./property-coverage.ts";
import type { checkVariants } from "./variants.ts";

export type VariantEvidence = Context & {
  questions: ReturnType<typeof checkVariants>["questions"];
  invalidAssignments?: ReadonlySet<string>;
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
  if (report && context.invalidAssignments?.has(report.origin)) {
    issues.push(path + ".scope: invalid printing comparison");
    return;
  }
  const limit = report && inventoryLimit(report);
  if (limit) return limit;
  const position = report?.inventory?.entries[1];
  if (
    !report?.inventory ||
    !position ||
    position.id !== item ||
    position.kind !== "spell" ||
    report.inventory.item !== item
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
  const pending =
    context.limits &&
    [...context.limits.printings.values()].find(
      (link) => link.origin === scope && link.item === item,
    );
  if (pending)
    return {
      ...location,
      variant: undefined,
      assignment: {
        status: pending.status,
        reason: pending.reason,
        needed: pending.needed,
      },
    };
  issues.push(
    path + ".scope: expected current assignment evidence or an open question",
  );
}

type Range = Extract<ReturnType<typeof printing>, { scope: string }>;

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
  const checked = [];
  const scopes = new Set<string>();
  const languages = ["en", "de"] as const;
  const incompleteLanguages = new Set<(typeof languages)[number]>();
  for (const [index, raw] of ranges.entries()) {
    const path = "coverage.ranges[" + index + "]";
    const range = printing(raw, path, evidence, issues);
    if (!range) continue;
    if (scopes.has(raw.scope)) issues.push(path + ".scope: duplicate printing");
    scopes.add(raw.scope);
    checked.push(range);
    if ("scope" in range) members.push(range);
    else {
      const language = evidence.reports.find((r) => r.origin === raw.scope)
        ?.copy.language;
      if (language === "en" || language === "de")
        incompleteLanguages.add(language);
    }
  }
  if (issues.length) return { issues };
  const findings = [];
  for (const variant of distinct(members)) {
    const selection = evidence.variants.find((v) => v.variant.id === variant);
    const previousOriginal =
      selection && evidence.limits?.previousOriginals.get(selection.original);
    const materialRecheck = previousOriginal
      ? { previousOriginal, pending: false }
      : undefined;
    const limits =
      evidence.limits && materialRecheck
        ? { ...evidence.limits, materialRecheck }
        : evidence.limits;
    const finding = materialFinding(
      variant,
      evidence.requirements,
      { ...evidence, limits },
      "coverage.material (" + variant + ")",
      issues,
    );
    if (!finding) continue;
    if (materialRecheck?.pending)
      findings.push({
        variant,
        occurrence: selection?.original,
        status: "open" as const,
        gaps: [
          {
            part: "material",
            status: "unverified" as const,
            reason: "Material evidence predates the confirmed assignment.",
            needed:
              "Recheck the material comparisons against the current original.",
          },
        ],
      });
    else findings.push(finding);
  }
  if (issues.length) return { issues };
  const settled = new Set(
    findings.filter((f) => f.status === "settled").map((f) => f.variant),
  );
  function summarize(group: Range[], allAvailable = true) {
    const variants = distinct(group);
    const unresolved = group.filter((r) => !r.variant).map((r) => r.scope);
    const known = allAvailable && unresolved.length === 0;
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
  const groups = Object.fromEntries(
    languages.flatMap((language) => {
      const permitted = members.filter((r) => r.copy.language === language);
      if (!permitted.length) return [];
      return [
        [language, summarize(permitted, !incompleteLanguages.has(language))],
      ];
    }),
  );
  return {
    issues,
    result: {
      id,
      kind,
      unit,
      outcomes,
      ranges: checked.map((range) =>
        "scope" in range ? { ...range, ...summarize([range]) } : range,
      ),
      languages: groups,
      combined: summarize(members, members.length === checked.length),
      findings,
    },
  };
}
