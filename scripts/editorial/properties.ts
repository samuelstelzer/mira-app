import type { Report } from "./drafts.ts";
import type {
  ComparisonLimits,
  MaterialObservation,
} from "./material-observations.ts";
import type { WordingRecords } from "./identity-evidence.ts";
import { fields, isIdentifier } from "./record.ts";
import { reviewRequirements } from "./requirements.ts";
import type { Selection } from "./variants.ts";
import { reviewWeight } from "./weight.ts";

export type Context = {
  limits?: ComparisonLimits;
  observations: MaterialObservation[];
  materialOnly?: boolean;
  language?: string;
  variants: Selection[];
  reports: Report[];
  drafts: () => WordingRecords;
};

export type PropertyContext = {
  limits?: ComparisonLimits;
  observations: MaterialObservation[];
  selection: Selection;
  original: Selection["occurrences"][number];
  source: Report;
  inventory: NonNullable<Report["inventory"]>;
  drafts: Context["drafts"];
};

export function checkProperties(
  property: "requirements" | "weight",
  saved: unknown,
  context: Context,
  requested?: string,
) {
  const issues: string[] = [];
  if (saved === undefined && !requested) return { issues };
  if (!Array.isArray(saved) || !saved.length)
    return { issues: ["expected " + property + " records"] };
  const seen = new Set<string>();
  const weight = property === "weight";
  let result;
  for (const [index, raw] of saved.entries()) {
    const path = property + "[" + index + "]";
    const start = issues.length;
    const record = fields(
      raw,
      path,
      ["variant", "occurrence", "decision"],
      weight
        ? [
            "table",
            "cell",
            "unit",
            "quantity",
            "withoutCase",
            "withCase",
            "adjacent",
          ]
        : ["wordingRef", "targets", "components"],
      issues,
    );
    const { variant, occurrence, decision } = record;
    if (!isIdentifier(variant) || seen.has(variant))
      return { issues: [path + ".variant: expected a unique variant ID"] };
    seen.add(variant);
    if (issues.length !== start || (requested && requested !== variant))
      continue;
    const selection = context.variants.find((v) => v.variant.id === variant);
    const original = selection?.occurrences.find(
      (o) => o.id === occurrence && o.id === selection.original,
    );
    const source = context.reports.find(
      (r) => r.origin === original?.evidence.origin,
    );
    if (
      !original ||
      !selection ||
      !source ||
      selection.variant.kind !== (weight ? "equipment" : "spell")
    ) {
      issues.push(
        path + ".occurrence: expected the confirmed original of this variant",
      );
      continue;
    }
    const permission = source.permissions[property];
    // Coverage can depend on an original outside the requested ranges.
    const at = context.limits ? path : path + " (" + source.origin + ")";
    if (permission.result !== "usable" || decision !== permission.id) {
      issues.push(
        at +
          ".decision: " +
          property +
          " permission " +
          (permission.result === "usable" ? "changed" : permission.result),
      );
      continue;
    }
    if (source.inventory?.completeness !== "complete") {
      issues.push(at + ": check the complete inventory first");
      continue;
    }
    const review = weight ? reviewWeight : reviewRequirements;
    const answer = review(
      record,
      {
        selection,
        observations: context.observations,
        limits: context.limits,
        original,
        source,
        inventory: source.inventory,
        drafts: context.drafts,
      },
      at,
      issues,
      context.materialOnly,
    );
    if (requested && answer) {
      const { language } = context;
      const local =
        language === "de"
          ? selection.occurrences.find(
              (o) => o.evidence.copy.language === language,
            )
          : undefined;
      const reading = language && {
        language: local?.evidence.copy.language ?? source.copy.language,
        name: local?.name ?? original.name,
      };
      result = { ...answer, reading };
    }
  }
  if (requested && !seen.has(requested))
    issues.push("missing " + property + " for this variant");
  return { issues, result };
}
