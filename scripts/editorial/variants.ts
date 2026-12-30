import type { Report } from "./drafts.ts";
import type { AssignmentPermissions } from "./permissions.ts";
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

type AssignmentBases = { current?: string; previous?: string };

function assignmentBasis(
  {
    id,
    comparison,
    observations,
    printing,
  }: Pick<Occurrence, "id" | "comparison" | "observations" | "printing">,
  variant: unknown,
  questions: Map<string, Fields>,
) {
  if (!printing) return digest({ id, comparison, observations, variant });
  const { fidelity, reason, correction, observed, change } = printing;
  return digest({
    id,
    variant,
    comparison,
    observations,
    fidelity,
    reason,
    question:
      fidelity === "revision"
        ? questions.get(String(printing.question))
        : undefined,
    correction,
    observed,
    change,
  });
}

function comparePrintings(
  assignments: Assignments,
  questions: Map<string, Fields>,
  paths: Map<string, string>,
  findings: string[],
  withheld: string[],
  invalidAssignments?: Set<string>,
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
  const { id } = original;
  const originalBasis = assignmentBasis(original, variant.id, questions);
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
    const reject = (message: string) => {
      if (invalidAssignments) invalidAssignments.add(evidence.origin);
      else findings.push(at + message);
    };
    if (printing.scope !== evidence.origin)
      reject(".scope: expected this printing");
    if (
      printing.original !== id ||
      evidence.originalScope !== original.evidence.origin
    )
      reject(".original: expected the governing occurrence and scope");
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
      reject(".fidelity: expected matches, earlier or revision");
      continue;
    }
    if (
      printing.fidelity === "earlier" &&
      !original.evidence.errata.some((e) => e.id === correction)
    )
      reject(".correction: expected an applicable erratum of the original");
    if (revision && !evidence.errata.some((e) => e.id === correction))
      reject(".correction: expected an erratum for this printing");
    if (invalidAssignments?.has(evidence.origin)) continue;
    const localBasis = assignmentBasis(occurrence, variant.id, questions);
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
  coverage?: {
    previousAssignments?: ReadonlyMap<string, AssignmentPermissions>;
  },
) {
  const findings: string[] = [];
  const withheld: string[] = [];
  const bases = new Map<string, AssignmentBases>();
  const previousOriginals = new Map<string, string>();
  const invalidAssignments = new Set<string>();
  // Keep only the links needed to distinguish a restricted printing from
  // a dangling reference. They are never confirmed occurrences.
  const restrictedPrintings = new Map<
    string,
    {
      origin: string;
      item: string;
      language: "en" | "de";
      originalScope: string;
      variant: string;
      original: string;
      status: "restricted" | "unverified";
      reason: string;
      needed: string;
    }
  >();
  const selections: PrintingSelection[] = [];
  if (value === undefined)
    return {
      findings,
      withheld,
      restrictedPrintings,
      invalidAssignments,
      previousOriginals,
      variants: [],
      questions: [],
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
    // Catalogue structure and ambiguous identities always fail globally.
    // A reference tied to one known copy invalidates only its consumers in
    // coverage. Direct checks and the audit still report the full error.
    const rejectReference = (issue: string) => {
      if (!coverage) findings.push(at + issue);
      else {
        invalidAssignments.add(report.origin);
        if (selection && !report.originalScope) unavailable.add(selection);
      }
    };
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
          rejectReference(
            ".printing.question: expected a question about this printing",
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
    const corrections = comparison.corrections;
    if (
      !Array.isArray(corrections) ||
      !corrections.every((entry) => typeof entry === "string" && entry.trim())
    ) {
      findings.push(
        path + ".comparison.corrections: expected a list of references",
      );
      continue;
    }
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
      if (wrongItem) rejectReference(".item: " + evidence);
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
    const current =
      comparison.decision === evidence.permission.id &&
      comparison.basis === evidence.basis;
    const occurrence = { id, comparison, observations, printing };
    const checked: AssignmentBases = {};
    if (current)
      checked.current = assignmentBasis(occurrence, variant.id, questionsById);
    // Replay the exact preceding permission pair against this same copy,
    // evidence and assessment. Never infer a renewal from a digest's shape.
    const priorPermissions = coverage?.previousAssignments?.get(report.origin);
    if (priorPermissions && comparison.copyRef === report.copy.copyRef) {
      const prior = identityEvidence(
        {
          ...report,
          permissions: { ...report.permissions, ...priorPermissions },
        },
        record.item,
        "wordingRef" in comparison ? drafts() : undefined,
      );
      if (
        typeof prior !== "string" &&
        (current ||
          (comparison.decision === prior.permission.id &&
            comparison.basis === prior.basis))
      ) {
        checked.previous = assignmentBasis(
          {
            ...occurrence,
            comparison: {
              ...comparison,
              decision: prior.permission.id,
              basis: prior.basis,
            },
          },
          variant.id,
          questionsById,
        );
      }
    }
    if (current || checked.previous) {
      if (variant.kind !== evidence.item.kind)
        rejectReference(".variant: incompatible rule kind");
      if (variant.rulesEdition !== evidence.source.rulesEdition)
        rejectReference(".variant: different rules edition");
      if (comparison.copyRef !== evidence.copy.copyRef)
        rejectReference(".comparison.copyRef: different original");
      if (comparison.wordingRef !== evidence.wording?.ref)
        rejectReference(".comparison.wordingRef: different wording review");
      if (
        corrections.length !== evidence.errata.length ||
        !evidence.errata.every((e) => corrections.includes(e.id))
      )
        rejectReference(".comparison.corrections: expected applicable errata");
    }
    if (invalidAssignments.has(report.origin)) continue;
    if (current && !printing && checked.previous)
      previousOriginals.set(id, checked.previous);
    bases.set(id, checked);
    // Reassess a changed copy before comparing its old references to current errata.
    if (!current) {
      const reason =
        comparison.decision !== evidence.permission.id
          ? "decision: expected current identity decision"
          : "basis: evidence changed, repeat comparison";
      withhold(".comparison." + reason);
      continue;
    }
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
      coverage ? invalidAssignments : undefined,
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
    invalidAssignments,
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
  // Only an intact link can explain a missing assignment. A withheld original
  // also prevents confirmation of the printings that depend on it.
  const confirmed = new Set(
    variants.flatMap((v) => v.occurrences.map((o) => o.id)),
  );
  const byId = new Map(occurrences.map((o) => [o.id, o.record]));
  for (const { id, record } of occurrences) {
    if (confirmed.has(id)) continue;
    const local = reports.find((r) => r.origin === record.scope);
    if (local && invalidAssignments.has(local.origin)) continue;
    const link = record.printing as Fields | undefined;
    const originalId = local?.originalScope ? link?.original : id;
    if (
      !local ||
      (local.copy.language !== "de" && local.copy.language !== "en") ||
      typeof originalId !== "string" ||
      (local.originalScope && link?.scope !== local.origin) ||
      typeof record.variant !== "string" ||
      typeof record.item !== "string"
    )
      continue;
    const original = byId.get(originalId);
    if (
      !original ||
      original.scope !== (local.originalScope ?? local.origin) ||
      original.variant !== record.variant
    )
      continue;
    const parent = reports.find((r) => r.origin === original.scope);
    if (!parent) continue;
    if (invalidAssignments.has(parent.origin)) {
      invalidAssignments.add(local.origin);
      continue;
    }
    const comparison = record.comparison as Fields | undefined;
    if (
      comparison?.copyRef !== local.copy.copyRef ||
      !hasDigest(comparison?.basis) ||
      (local.inventoryScope && local.inventoryScope.item !== record.item)
    )
      continue;
    if (
      link &&
      (!hasDigest(link.originalBasis) ||
        !hasDigest(link.localBasis) ||
        variants.some(
          (v) =>
            v.original !== originalId && v.originalBasis === link.originalBasis,
        ))
    )
      continue;
    const pending = assignmentLimit(
      parent,
      local,
      bases.get(originalId),
      bases.get(id),
      link,
    );
    if (!pending) continue;
    restrictedPrintings.set(id, {
      origin: local.origin,
      item: record.item,
      language: local.copy.language,
      originalScope: parent.origin,
      variant: record.variant,
      original: originalId,
      ...pending,
    });
  }
  // Keep failed links separate from permission gaps. The selected range can
  // report the error even when its own inventory cannot supply a location.
  for (const { id, record } of occurrences) {
    if (confirmed.has(id) || restrictedPrintings.has(id)) continue;
    const local = reports.find((r) => r.origin === record.scope);
    if (!local?.originalScope) continue;
    const parent = reports.find((r) => r.origin === local.originalScope);
    if (
      assignmentBlocker(local, "printing") ||
      (parent && assignmentBlocker(parent, "original"))
    )
      invalidAssignments.add(local.origin);
  }
  if (!variants.length && !questions.length)
    findings.push(...withheld.splice(0));
  return {
    findings,
    withheld,
    restrictedPrintings,
    invalidAssignments,
    previousOriginals,
    questions: findings.length ? [] : questions,
    variants: findings.length ? [] : variants,
  };
}

function hasDigest(value: unknown) {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function assignmentBlocker(report: Report, role: "original" | "printing") {
  for (const use of ["inventory", "identity"] as const) {
    const decision = report.permissions[use];
    if (decision.result !== "usable")
      return {
        status: "restricted" as const,
        reason: role + " " + use + " permission " + decision.result,
        needed: "Recheck the permission before comparing the assignment.",
      };
  }
  if (report.inventoryBlocker)
    return {
      status: "unverified" as const,
      reason: role + " inventory decision changed",
      needed: "Recheck the inventory against the renewed permission.",
    };
}

function matchesAssignment(value: unknown, bases?: AssignmentBases) {
  return (
    typeof value === "string" &&
    (value === bases?.current || value === bases?.previous)
  );
}

function assignmentLimit(
  parent: Report,
  local: Report,
  original: AssignmentBases | undefined,
  printing: AssignmentBases | undefined,
  link?: Fields,
) {
  const parentBlocker = assignmentBlocker(parent, "original");
  const localBlocker = link && assignmentBlocker(local, "printing");
  // Each permission limits its own side only. Validate every accessible
  // comparison before reporting a restriction on the other side.
  if (link) {
    if (!parentBlocker && !matchesAssignment(link.originalBasis, original))
      return;
    if (!localBlocker && !matchesAssignment(link.localBasis, printing)) return;
  }
  if (parentBlocker || localBlocker) return parentBlocker ?? localBlocker;
  if (!original || (!original.current && !original.previous)) return;
  if (!original.current)
    return {
      status: "unverified" as const,
      reason: "original identity comparison needs renewal",
      needed: "Recheck the identity of the governing original.",
    };
  if (
    link &&
    (link.originalBasis === original.previous ||
      link.localBasis === printing?.previous)
  )
    return {
      status: "unverified" as const,
      reason: "printing identity comparison needs renewal",
      needed: "Recheck the printing against the current original.",
    };
}
