import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { identityEvidence, type WordingRecords } from "./identity-evidence.ts";
import { fields, identity, type Fields } from "./record.ts";
import { compareOptions } from "./option-comparisons.ts";

type Occurrence = {
  id: string;
  name: string;
  observations: Fields;
  printing?: Fields;
  evidence: Exclude<ReturnType<typeof identityEvidence>, string>;
  comparison: Fields;
};
export type Assignments = {
  concept: Fields;
  variant: Fields;
  occurrences: Occurrence[];
};
export type PrintingSelection = Assignments & {
  original: string;
  originalBasis: string;
  discrepancies: Fields[];
};
export type Selection = ReturnType<typeof compareOptions>[number];

function comparePrintings(
  assignments: Assignments,
  paths: Map<string, string>,
  findings: string[],
  withheld: string[],
) {
  const { occurrences, variant } = assignments;
  const originals = occurrences.filter((o) => !o.evidence.originalScope);
  if (originals.length !== 1) {
    findings.push(
      paths.get(String(variant.id)) +
        ": expected one governing English original",
    );
    return;
  }
  const [original] = originals;
  const { id, comparison, observations } = original;
  const originalBasis = digest({
    id,
    comparison,
    observations,
    variant: variant.id,
  });
  occurrences.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const selection: PrintingSelection = {
    concept: assignments.concept,
    variant,
    original: id,
    originalBasis,
    occurrences: [],
    discrepancies: [],
  };
  for (const occurrence of occurrences) {
    const { evidence, printing } = occurrence;
    if (!printing) {
      selection.occurrences.push(occurrence);
      continue;
    }
    const at = paths.get(occurrence.id) + " (" + evidence.origin + ").printing";
    if (printing.scope !== evidence.origin)
      findings.push(at + ".scope: expected this printing");
    if (
      printing.original !== id ||
      evidence.originalScope !== original.evidence.origin
    )
      findings.push(
        at + ".original: expected the governing occurrence and scope",
      );
    if (printing.originalBasis !== selection.originalBasis) {
      withheld.push(
        at + ".originalBasis: repeat comparison against the current original",
      );
      continue;
    }
    const { correction, observed, change, ...assessment } = printing;
    if (printing.fidelity !== "earlier" && printing.fidelity !== "matches") {
      findings.push(at + ".fidelity: expected matches or earlier");
      continue;
    }
    if (
      printing.fidelity === "earlier" &&
      !original.evidence.errata.some((e) => e.id === correction)
    )
      findings.push(
        at + ".correction: expected an applicable erratum of the original",
      );
    const localBasis = digest({
      id: occurrence.id,
      variant: variant.id,
      comparison: occurrence.comparison,
      observations: occurrence.observations,
      fidelity: printing.fidelity,
      reason: printing.reason,
      correction,
      observed,
      change,
    });
    if (printing.localBasis !== localBasis) {
      withheld.push(
        at +
          ".localBasis: repeat comparison against local evidence " +
          localBasis,
      );
      continue;
    }
    selection.occurrences.push({ ...occurrence, printing: assessment });
    if (printing.fidelity === "matches") continue;
    selection.discrepancies.push({
      occurrence: occurrence.id,
      original: id,
      correction,
      observed,
      change,
    });
  }
  return selection;
}

export function checkVariants(
  value: unknown,
  reports: Report[],
  drafts: () => WordingRecords,
) {
  const findings: string[] = [];
  const withheld: string[] = [];
  const selections: PrintingSelection[] = [];
  if (value === undefined) return { findings, withheld, variants: [] };

  const ids = new Map<string, string>();
  const groups = fields(
    value,
    "catalogue",
    [],
    ["concepts", "variants", "occurrences", "relationships"],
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
  const concepts = records("concepts", ["kind", "reference"]);
  for (const { record, path } of concepts) {
    if (record.kind !== "spell")
      findings.push(path + ".kind: expected a spell concept");
  }
  const groupsByVariant: Assignments[] = [];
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
    groupsByVariant.push({ concept, variant, occurrences: [] });
  }

  for (const { record, path } of concepts) {
    if (
      !groupsByVariant.some(
        ({ variant, concept }) =>
          concept === record && variant.id === record.reference,
      )
    )
      findings.push(path + ".reference: expected a variant of this concept");
  }
  const assigned = new Map<string, string>();
  const unavailable = new Set<Assignments>();
  for (const { id, record, path } of records(
    "occurrences",
    ["scope", "item", "variant", "name"],
    ["comparison", "observations", "printing"],
  )) {
    const selection = groupsByVariant.find(
      (v) => v.variant.id === record.variant,
    );
    if (!selection) findings.push(path + ".variant: unknown variant");
    const report = reports.find((r) => r.origin === record.scope);
    if (!report) {
      findings.push(path + ".scope: unknown source scope");
      continue;
    }
    const at = path + " (" + report.origin + ")";
    const observations = fields(
      record.observations,
      at + ".observations",
      ["publisherRef", "requirements", "effects", "conditions", "exceptions"],
      [],
      findings,
    );
    let printing: Fields | undefined;
    if (report.originalScope) {
      const earlier =
        (record.printing as Fields | null)?.fidelity === "earlier";
      printing = fields(
        record.printing,
        at + ".printing",
        [
          "scope",
          "original",
          "originalBasis",
          "localBasis",
          "fidelity",
          "reason",
          ...(earlier ? ["correction", "observed", "change"] : []),
        ],
        [],
        findings,
      );
    } else if ("printing" in record)
      findings.push(at + ".printing: unexpected comparison on the original");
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
    const withhold = (issue: string) => {
      if (selection && !report.originalScope) unavailable.add(selection);
      withheld.push(at + issue);
    };
    const evidence = identityEvidence(
      report,
      record.item,
      "wordingRef" in comparison ? drafts() : undefined,
    );
    if (typeof evidence === "string") {
      const wrongItem =
        report.inventory && report.inventory.item !== record.item;
      if (wrongItem) findings.push(at + ".item: " + evidence);
      else withhold(".item: " + evidence);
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
    // Reassess a changed copy before comparing its old references to current errata.
    if (
      comparison.decision !== evidence.permission.id ||
      comparison.basis !== evidence.basis
    ) {
      const reason =
        comparison.decision !== evidence.permission.id
          ? "decision: expected current identity decision"
          : "basis: evidence changed, repeat comparison";
      withhold(".comparison." + reason);
      continue;
    }
    if (variant.kind !== evidence.item.kind)
      findings.push(at + ".variant: incompatible rule kind");
    if (variant.rulesEdition !== evidence.source.rulesEdition)
      findings.push(at + ".variant: different rules edition");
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
    selection.occurrences.push({
      id,
      name: String(record.name),
      evidence,
      observations,
      comparison,
      printing,
    });
  }
  for (const assignments of groupsByVariant) {
    if (unavailable.has(assignments)) continue;
    const selection = comparePrintings(assignments, ids, findings, withheld);
    if (selection) selections.push(selection);
  }
  const relationships = records("relationships", [
    "reference",
    "subject",
    "result",
    "ref",
    "differences",
    "reason",
    "counterevidence",
    "basis",
  ]);
  const variants = compareOptions(
    groupsByVariant,
    selections,
    relationships,
    reports,
    ids,
    findings,
    withheld,
  );
  if (!variants.length)
    return { findings: findings.concat(withheld), withheld: [], variants };
  return {
    findings,
    withheld,
    variants: findings.length ? [] : variants,
  };
}
