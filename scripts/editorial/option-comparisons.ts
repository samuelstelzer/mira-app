import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import type { Fields } from "./record.ts";
import type { Assignments, PrintingSelection } from "./variants.ts";

type Comparison = Fields & { result: "alternative" | "separate" };

function originalEvidence(selection: PrintingSelection) {
  return selection.occurrences.find((o) => o.id === selection.original)!
    .evidence;
}

function comparisonSide(
  selection: PrintingSelection | undefined,
  reports: Report[],
) {
  if (!selection) return "expected a supported original";
  const { origin } = originalEvidence(selection);
  const inventory = reports.find((r) => r.origin === origin)?.inventory;
  if (inventory?.completeness !== "complete")
    return origin + ": expected a complete inventory comparison";
  return {
    concept: selection.concept.id,
    originalBasis: selection.originalBasis,
    inventoryRef: inventory.comparison?.ref,
  };
}

function summary(selection: PrintingSelection) {
  const { id, label, rulesEdition } = selection.variant;
  return {
    id,
    label,
    rulesEdition,
    publication: originalEvidence(selection).copy.publication,
  };
}

export function compareOptions(
  assignments: Assignments[],
  selections: PrintingSelection[],
  relationships: { record: Fields; path: string }[],
  reports: Report[],
  paths: Map<string, string>,
  findings: string[],
  withheld: string[],
) {
  const declared = new Set<unknown>();
  const pairs = new Set<string>();
  const comparisons: Comparison[] = [];
  const open: (Fields & { result: "open" })[] = [];
  const byId = new Map(selections.map((s) => [s.variant.id, s]));
  for (const { record, path } of relationships) {
    const { basis, ...decision } = record;
    const { reference, subject, result } = decision;
    const left = assignments.find((a) => a.variant.id === reference);
    const right = assignments.find((a) => a.variant.id === subject);
    if (!left || !right || left === right) {
      findings.push(path + ": expected two distinct known variants");
      continue;
    }
    const pair = [left.variant.id, right.variant.id].sort().join("/");
    if (pairs.has(pair)) findings.push(path + ": duplicate comparison");
    pairs.add(pair);
    if (result === "open") {
      if (left.concept === right.concept) {
        if (left.concept.reference !== reference)
          findings.push(path + ".reference: expected the concept reference");
        else declared.add(subject);
      }
      if (byId.has(left.variant.id) && byId.has(right.variant.id))
        open.push({ ...record, result });
      continue;
    }
    if (left.concept === right.concept) {
      if (result !== "alternative" || left.concept.reference !== reference) {
        findings.push(
          path + ".result: expected an alternative to the concept reference",
        );
        continue;
      }
      declared.add(subject);
    } else if (result !== "separate") {
      findings.push(path + ".result: expected separate concepts");
      continue;
    }
    const from = comparisonSide(byId.get(left.variant.id), reports);
    const to = comparisonSide(byId.get(right.variant.id), reports);
    if (typeof from === "string") withheld.push(path + ".reference: " + from);
    if (typeof to === "string") withheld.push(path + ".subject: " + to);
    if (typeof from === "string" || typeof to === "string") continue;
    const current = digest({ from, to, decision });
    if (basis !== current) {
      withheld.push(path + ".basis: repeat option comparison " + current);
      continue;
    }
    comparisons.push({ ...record, result });
  }
  for (const { variant, concept } of assignments) {
    if (variant.id !== concept.reference && !declared.has(variant.id))
      findings.push(
        paths.get(variant.id) + ".concept: missing alternative comparison",
      );
  }
  open.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return choices(selections, comparisons).map((choice) => ({
    ...choice,
    openRelationships: open.filter(
      (r) =>
        r.reference === choice.variant.id || r.subject === choice.variant.id,
    ),
  }));
}

function choices(selections: PrintingSelection[], comparisons: Comparison[]) {
  comparisons.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const supported = selections.filter(
    ({ variant, concept }) =>
      variant.id === concept.reference ||
      comparisons.some(
        (c) => c.result === "alternative" && c.subject === variant.id,
      ),
  );
  return selections.map((selection) => {
    const { variant, concept, ...printing } = selection;
    const membership = supported.includes(selection);
    const relevant = comparisons.filter((c) =>
      c.result === "separate"
        ? c.reference === variant.id || c.subject === variant.id
        : membership && c.reference === concept.reference,
    );
    if (!membership) {
      const { concept: _, ...standalone } = variant;
      return {
        ...printing,
        variant: standalone,
        alternatives: [],
        comparisons: relevant,
      };
    }
    const alternatives = supported
      .filter((s) => s !== selection && s.concept === concept)
      .map(summary)
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
    return { ...selection, alternatives, comparisons: relevant };
  });
}
