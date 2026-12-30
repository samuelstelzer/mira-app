import type { Report } from "./drafts.ts";
import type { MaterialObservation } from "./material-observations.ts";
import type { WordingRecords } from "./identity-evidence.ts";
import { fields, isIdentifier } from "./record.ts";
import { reviewRequirements } from "./requirements.ts";
import type { Selection } from "./variants.ts";
import { reviewWeight } from "./weight.ts";

export type Context = {
  observations: MaterialObservation[];
  materialOnly?: boolean;
  language?: string;
  variants: Selection[];
  reports: Report[];
  drafts: () => WordingRecords;
};

export type PropertyContext = {
  observations: MaterialObservation[];
  selection: Selection;
  original: Selection["occurrences"][number];
  source: Report;
  inventory: NonNullable<Report["inventory"]>;
  drafts: Context["drafts"];
};

type Property = "requirements" | "weight";
type PropertyIndex = {
  property: Property;
  records: Map<string, { variant: string; path: string; raw: unknown }>;
};

export function indexProperties(
  property: Property,
  saved: unknown,
): PropertyIndex | string {
  const records: PropertyIndex["records"] = new Map();
  if (saved === undefined) return { property, records };
  if (!Array.isArray(saved) || !saved.length)
    return "expected " + property + " records";
  for (const [index, raw] of saved.entries()) {
    const path = property + "[" + index + "]";
    const variant: unknown = raw?.variant;
    if (!isIdentifier(variant) || records.has(variant))
      return path + ".variant: expected a unique variant ID";
    records.set(variant, { variant, path, raw });
  }
  return { property, records };
}

export function checkProperties(
  property: Property,
  saved: unknown,
  context: Context,
  requested?: string,
) {
  const index = indexProperties(property, saved);
  if (typeof index === "string") return { issues: [index] };
  return checkIndexedProperties(index, context, requested);
}

export function checkIndexedProperties(
  { property, records }: PropertyIndex,
  context: Context,
  requested?: string,
) {
  const issues: string[] = [];
  const weight = property === "weight";
  const selected = requested && records.get(requested);
  if (requested && !selected)
    return { issues: ["missing " + property + " for this variant"] };
  let result;
  for (const { variant, path, raw } of selected
    ? [selected]
    : records.values()) {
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
    if (issues.length !== start) continue;
    const { occurrence, decision } = record;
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
    const at = path + " (" + source.origin + ")";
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
  return { issues, result };
}
