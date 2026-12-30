import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { identityEvidence, type WordingRecords } from "./identity-evidence.ts";
import { fields, identity, type Fields } from "./record.ts";
import { compareOptions } from "./option-comparisons.ts";
import { assignmentQuestions } from "./assignment-questions.ts";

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
  revisions: Fields[];
};
export type Selection = ReturnType<typeof compareOptions>[number];

function comparePrintings(
  assignments: Assignments,
  questions: Map<string, Fields>,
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
    revisions: [],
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
    const revision = printing.fidelity === "revision";
    if (
      !revision &&
      printing.fidelity !== "earlier" &&
      printing.fidelity !== "matches"
    ) {
      findings.push(at + ".fidelity: expected matches, earlier or revision");
      continue;
    }
    if (
      printing.fidelity === "earlier" &&
      !original.evidence.errata.some((e) => e.id === correction)
    )
      findings.push(
        at + ".correction: expected an applicable erratum of the original",
      );
    if (revision && !evidence.errata.some((e) => e.id === correction))
      findings.push(at + ".correction: expected an erratum for this printing");
    const localBasis = digest({
      id: occurrence.id,
      variant: variant.id,
      comparison: occurrence.comparison,
      observations: occurrence.observations,
      fidelity: printing.fidelity,
      reason: printing.reason,
      question: revision ? questions.get(String(printing.question)) : undefined,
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
    const changes = revision ? selection.revisions : selection.discrepancies;
    changes.push({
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
  // A stale whole-printing review can hide an occurrence without changing
  // its recorded assignment. Passage reviews track the latter separately.
  const recordedAssignments = new Map<string, string>();
  if (value === undefined)
    return {
      findings,
      withheld,
      variants: [],
      questions: [],
      recordedAssignments,
    };

  const ids = new Map<string, string>();
  const groups = fields(
    value,
    "catalogue",
    [],
    ["concepts", "variants", "occurrences", "relationships", "questions"],
    findings,
  );
  function records(
    group: string,
    required: string[],
    optional: string[] = [],
    extra?: (item: Fields) => string[],
  ) {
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
        ["id", ...required, ...(extra?.(item ?? {}) ?? [])],
        optional,
        findings,
      );
      const id = identity(record.id, path, ids, findings);
      return { id, record, path };
    });
  }
  const concepts = records("concepts", ["kind", "reference"]);
  for (const { record, path } of concepts) {
    if (record.kind !== "spell" && record.kind !== "equipment")
      findings.push(path + ".kind: expected a spell or equipment concept");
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
  const questionRecords =
    "questions" in groups
      ? records(
          "questions",
          ["scope", "item", "name", "locator", "reason", "needed"],
          ["candidates", "concept"],
        )
      : [];
  const questionsById = new Map(
    questionRecords.map(({ id, record }) => [id, record]),
  );
  const occurrences = records(
    "occurrences",
    ["scope", "item", "variant", "name"],
    ["comparison", "observations", "printing"],
  );
  for (const { id, record, path } of occurrences) {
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
      const fidelity = (record.printing as Fields | null)?.fidelity;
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
          ...(fidelity === "revision" ? ["question"] : []),
          ...(fidelity === "earlier" || fidelity === "revision"
            ? ["correction", "observed", "change"]
            : []),
        ],
        [],
        findings,
      );
      if (fidelity === "revision") {
        const question = questionsById.get(String(printing.question));
        if (
          !question ||
          question.scope !== record.scope ||
          question.item !== record.item
        )
          findings.push(
            at + ".printing.question: expected a question about this printing",
          );
      }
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
    if (
      selection &&
      typeof record.variant === "string" &&
      report.inventory?.item === record.item
    )
      recordedAssignments.set(report.origin, record.variant);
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
    const selection = comparePrintings(
      assignments,
      questionsById,
      ids,
      findings,
      withheld,
    );
    if (selection) selections.push(selection);
  }
  const relationships = records(
    "relationships",
    ["reference", "subject", "result", "ref", "reason"],
    [],
    (r) =>
      r.result === "open"
        ? ["needed"]
        : ["differences", "counterevidence", "basis"],
  );
  const questions = assignmentQuestions(
    questionRecords,
    occurrences,
    groupsByVariant,
    selections,
    reports,
    findings,
    withheld,
  );
  const variants = compareOptions(
    groupsByVariant,
    selections,
    relationships,
    reports,
    ids,
    findings,
    withheld,
  ).map((selection) => ({
    ...selection,
    questions: questions.filter((q) =>
      q.candidates.includes(selection.variant.id),
    ),
  }));
  if (!variants.length && !questions.length)
    findings.push(...withheld.splice(0));
  return {
    findings,
    withheld,
    recordedAssignments,
    questions: findings.length ? [] : questions,
    variants: findings.length ? [] : variants,
  };
}
