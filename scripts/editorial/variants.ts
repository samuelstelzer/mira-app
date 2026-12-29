import type { Report } from "./drafts.ts";
import { identityEvidence, type WordingRecords } from "./identity-evidence.ts";
import { fields, identity, type Fields } from "./record.ts";

type Occurrence = {
  id: string;
  evidence: Exclude<ReturnType<typeof identityEvidence>, string>;
  comparison: Fields;
};
export type Selection = {
  concept: Fields;
  variant: Fields;
  occurrences: Occurrence[];
};

export function checkVariants(
  value: unknown,
  reports: Report[],
  drafts: () => WordingRecords,
) {
  const findings: string[] = [];
  const variants: Selection[] = [];
  if (value === undefined) return { findings, variants };

  const ids = new Map<string, string>();
  const groups = fields(
    value,
    "catalogue",
    [],
    ["concepts", "variants", "occurrences"],
    findings,
  );
  function records(group: string, required: string[], optional: string[] = []) {
    const list = groups[group];
    if (!Array.isArray(list)) {
      findings.push(group + ": expected a list");
      return [];
    }
    return list.map((item, index) => {
      const path = group + "[" + index + "]";
      const record = fields(
        item,
        path,
        ["id", ...required],
        optional,
        findings,
      );
      const id = identity(record.id, path, ids, findings);
      return { id, record, path };
    });
  }
  const concepts = records("concepts", ["kind"]);
  for (const { record, path } of concepts) {
    if (record.kind !== "spell")
      findings.push(path + ".kind: expected a spell concept");
  }
  for (const { record: variant, path } of records("variants", [
    "kind",
    "concept",
    "rulesEdition",
    "label",
  ])) {
    const concept = concepts.find((c) => c.id === variant.concept)?.record;
    if (!concept) {
      findings.push(path + ".concept: unknown concept");
      continue;
    }
    if (variant.kind !== concept.kind)
      findings.push(path + ".kind: incompatible concept kind");
    variants.push({ concept, variant, occurrences: [] });
  }

  const assigned = new Map<string, string>();
  for (const { id, record, path } of records(
    "occurrences",
    ["scope", "item", "variant"],
    ["comparison"],
  )) {
    const selection = variants.find((v) => v.variant.id === record.variant);
    if (!selection) findings.push(path + ".variant: unknown variant");
    const report = reports.find((r) => r.origin === record.scope);
    if (!report) {
      findings.push(path + ".scope: unknown source scope");
      continue;
    }
    const at = path + " (" + report.origin + ")";
    const comparison = fields(
      record.comparison,
      at + ".comparison",
      [
        "ref",
        "decision",
        "copyRef",
        "basis",
        "role",
        "meaning",
        "differences",
        "reason",
      ],
      ["corrections", "wordingRef"],
      findings,
    );
    if (typeof record.item !== "string") continue;
    const evidence = identityEvidence(
      report,
      record.item,
      "wordingRef" in comparison ? drafts() : undefined,
    );
    if (typeof evidence === "string") {
      findings.push(at + ".item: " + evidence);
      continue;
    }
    // A new occurrence ID cannot turn the same printed definition into a second option.
    const key = JSON.stringify([
      report.origin,
      record.item,
      report.copy.revision,
    ]);
    const previous = assigned.get(key);
    if (previous)
      findings.push(at + ".variant: conflicting assignment with " + previous);
    else assigned.set(key, path);
    if (!selection) continue;
    const { variant } = selection;
    if (variant.kind !== evidence.item.kind)
      findings.push(at + ".variant: incompatible rule kind");
    if (variant.rulesEdition !== evidence.source.rulesEdition)
      findings.push(at + ".variant: different rules edition");
    if (comparison.decision !== evidence.permission.id)
      findings.push(
        at + ".comparison.decision: expected current identity decision",
      );
    if (comparison.copyRef !== evidence.copy.copyRef)
      findings.push(at + ".comparison.copyRef: different original");
    if (comparison.wordingRef !== evidence.wording?.ref)
      findings.push(at + ".comparison.wordingRef: different wording review");
    const corrections = comparison.corrections;
    if (
      !Array.isArray(corrections) ||
      corrections.length !== evidence.errata.length ||
      !evidence.errata.every((e) => corrections.includes(e.id))
    )
      findings.push(at + ".comparison.corrections: expected applicable errata");
    if (comparison.basis !== evidence.basis)
      findings.push(
        at + ".comparison.basis: evidence changed, repeat comparison",
      );
    selection.occurrences.push({ id, evidence, comparison });
  }
  return {
    findings,
    variants: findings.length
      ? []
      : variants.filter((v) => v.occurrences.length),
  };
}
