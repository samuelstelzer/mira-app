import { fields, type Fields } from "./record.ts";
import { inventoryOutcome } from "./inventory-outcome.ts";
import { examined } from "./material-review.ts";
import type { VariantEvidence } from "./variant-coverage.ts";

type Review = NonNullable<VariantEvidence["materialReview"]>;
type Finding = Review["entries"][number];

export function minimumOutcome(
  members: { item: string; finding: Finding }[],
  outcome: "examined" | "settled",
) {
  const inapplicable = members
    .filter(
      ({ finding }) =>
        "minimum" in finding && finding.minimum?.status === "inapplicable",
    )
    .map((m) => m.item);
  const applicable = members.filter((m) => !inapplicable.includes(m.item));
  const minimum = inventoryOutcome(applicable, true, ({ finding }) =>
    outcome === "examined"
      ? examined(finding)
      : "materials" in finding &&
        !!finding.materials &&
        Object.values(finding.materials).every(
          ({ minimum }) =>
            minimum.status === "confirmed" || minimum.status === "absent",
        ),
  );
  return {
    ...minimum,
    expected: applicable.length,
    inapplicable,
    counts: { ...minimum.counts, inapplicable: inapplicable.length },
  };
}

function summarize(findings: Finding[]) {
  const members = findings.map((finding) => ({
    item: String(finding.variant),
    finding,
  }));
  const reasons = new Map<string, Set<string>>();
  for (const { item, finding } of members) {
    for (const gap of finding.gaps) {
      const status = String(gap.status);
      if (!reasons.has(status)) reasons.set(status, new Set());
      reasons.get(status)?.add(item);
    }
  }
  return {
    expected: members.length,
    examined: inventoryOutcome(members, true, ({ finding }) =>
      examined(finding),
    ),
    material: inventoryOutcome(
      members,
      true,
      ({ finding }) => finding.status === "settled",
    ),
    minimum: minimumOutcome(members, "settled"),
    reasons: Object.fromEntries(
      [...reasons].map(([key, ids]) => [key, [...ids]]),
    ),
  };
}

export function checkMaterialCoverage(
  saved: Fields,
  evidence?: VariantEvidence,
) {
  const issues: string[] = [];
  const { id, unit, kind, review, outcomes } = fields(
    saved,
    "coverage",
    ["id", "unit", "kind", "review"],
    ["outcomes"],
    issues,
  );
  if (
    kind !== "spell" ||
    !Array.isArray(outcomes) ||
    outcomes.length !== 3 ||
    !["examined", "material", "minimum"].every((key) => outcomes.includes(key))
  )
    issues.push(
      "coverage.outcomes: expected examined, material and minimum for spells",
    );
  const pass = evidence?.materialReview;
  if (!evidence || !pass || pass.id !== review)
    return {
      issues: [
        ...issues,
        "coverage.review: expected the current material review ID",
      ],
    };
  if (issues.length) return { issues };
  const ranges = [];
  const groups = new Map<string, Finding[]>();
  for (const finding of pass.entries) {
    const selection = evidence.variants.find(
      (v) => v.variant.id === finding.variant,
    );
    const original = selection?.occurrences.find(
      (o) => o.id === selection.original,
    );
    if (!original)
      return {
        issues: ["coverage.review: missing governing spell occurrence"],
      };
    const { origin, copy, item } = original.evidence;
    if (copy.language !== "en" && copy.language !== "de")
      return {
        issues: ["coverage.review: expected a supported source language"],
      };
    const group = groups.get(copy.language) ?? [];
    group.push(finding);
    groups.set(copy.language, group);
    ranges.push({
      scope: origin,
      copy,
      item: item.id,
      page: item.page,
      pageTo: item.pageTo ?? item.page,
      locator: item.locator,
      endBefore: item.endBefore,
      occurrence: original.id,
      assignment: original.comparison.ref,
      variant: finding.variant,
      ...summarize([finding]),
    });
  }
  return {
    issues,
    result: {
      id,
      kind,
      unit,
      outcomes,
      review: { id: pass.id, status: pass.status },
      ranges,
      languages: Object.fromEntries(
        [...groups].map(([language, group]) => [language, summarize(group)]),
      ),
      combined: summarize(pass.entries),
      findings: pass.entries,
    },
  };
}
