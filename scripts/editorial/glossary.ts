import { capture, type Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { comparisonHistory, withdrawnLocation } from "./name-withdrawal.ts";
import { fields, identity, isIdentifier, type Fields } from "./record.ts";
import { verifiedWording, type WordingRecords } from "./identity-evidence.ts";
import type { Selection } from "./variants.ts";

export type GlossaryContext = {
  variants: (Selection & { questions: Fields[] })[];
  reports: Report[];
  drafts: () => WordingRecords;
};

export function termQuery(input: unknown) {
  const issues: string[] = [];
  const { spelling, rulesEdition, purpose } = fields(
    typeof input === "string" ? { spelling: input } : input,
    "term",
    ["spelling"],
    ["rulesEdition", "purpose"],
    issues,
  );
  if (issues.length) return issues.join("\n");
  if (
    rulesEdition !== undefined &&
    (typeof rulesEdition !== "string" || !rulesEdition.trim())
  )
    return "term.rulesEdition: expected a non-empty edition";
  if (purpose !== undefined && !isIdentifier(purpose))
    return "term.purpose: expected a lowercase identifier";

  return (name: {
    spelling: unknown;
    rulesEdition: unknown;
    review?: Fields;
  }) =>
    name.spelling === spelling &&
    (rulesEdition === undefined || name.rulesEdition === rulesEdition) &&
    (purpose === undefined || name.review?.purpose === purpose);
}

export function reviewName(
  context: GlossaryContext,
  input: unknown,
  previous?: Fields,
) {
  const checked = inspectName(context, input, undefined, previous);
  if (typeof checked === "string") return checked;
  if ("open" in checked) return "name.occurrence: missing confirmed assignment";
  return checked;
}

function headingLocation(report: Report, item: unknown) {
  const heading = report.inventory?.entries.find(
    (e) => e.id === item && e.kind === "spell",
  );
  return report.origin + (heading ? " (p. " + heading.page + ")" : "");
}

function inspectName(
  context: GlossaryContext,
  input: unknown,
  saved?: Fields,
  prior?: Fields,
) {
  const issues: string[] = [];
  const name = fields(
    input,
    "name",
    [
      "id",
      "occurrence",
      "variant",
      "concept",
      "scope",
      "item",
      "language",
      "part",
      "spelling",
      "changes",
    ],
    ["review"],
    issues,
  );
  const review = fields(
    name.review,
    "name.review",
    ["ref", "copyRef", "decision", "approval", "targetReason", "usageReason"],
    ["corrections", "wordingRef", "purpose"],
    issues,
  );
  if (issues.length) return issues.join("\n");
  if (!isIdentifier(name.id)) return "name.id: expected a lowercase identifier";
  if ("purpose" in review && !isIdentifier(review.purpose))
    return "name.review.purpose: expected a lowercase identifier";
  const selection = context.variants.find((v) => v.variant.id === name.variant);
  if (!selection) return "name.variant: expected a confirmed variant";
  if (selection.variant.concept !== name.concept)
    return "name.concept: expected the confirmed concept of this variant";
  const occurrence = selection.occurrences.find(
    (o) => o.id === name.occurrence,
  );
  const questionId = saved?.question;
  const question = selection.questions.find(
    (q) =>
      q.id === questionId &&
      q.status === "open" &&
      q.scope === name.scope &&
      q.item === name.item,
  );
  if (questionId !== undefined && (!question || occurrence))
    return "question: expected an open assignment for this heading, repeat name comparison after resolution";
  if (!occurrence && !question)
    return "name.occurrence: missing confirmed assignment";
  const report = context.reports.find((r) => r.origin === name.scope);
  if (!report || (occurrence && report.origin !== occurrence.evidence.origin))
    return "name.scope: expected the assigned source";
  if (occurrence && name.item !== occurrence.evidence.item.id)
    return "name.item: expected the assigned inventory item";
  if (report.copy.language !== name.language)
    return "name.language: expected the language of the assigned printing";
  const storage = report.permissions.storage;
  if (storage.result !== "usable") {
    const conflict =
      storage.terms?.effect === "disputed" ? " (disputed terms)" : "";
    return (
      headingLocation(report, name.item) +
      ": storage " +
      storage.result +
      conflict
    );
  }
  const { draft, findings } = capture(
    report,
    String(name.item),
    String(name.part),
    { wording: name.spelling, changes: name.changes },
    true,
  );
  if (!draft) return findings.join("\n");
  if (draft.entry.kind !== "spell" || draft.entry.id !== name.item)
    return report.origin + ": expected the spell heading";
  if (review.copyRef !== report.copy.copyRef)
    return "name.review.copyRef: different printing";
  if (
    review.decision !== draft.decision ||
    review.approval !== draft.approval?.id
  )
    return "name.review: expected current storage decision and approval";
  const errata = occurrence?.evidence.errata ?? report.errata;
  const corrections = review.corrections;
  if (
    !Array.isArray(corrections) ||
    corrections.length !== errata.length ||
    !errata.every((e) => corrections.includes(e.id))
  )
    return "name.review.corrections: expected applicable errata";
  const wording =
    "wordingRef" in review
      ? verifiedWording(report, String(name.item), context.drafts())
      : undefined;
  if (typeof wording === "string") return wording;
  if (review.wordingRef !== wording?.ref)
    return "name.review.wordingRef: different wording review";

  // Keep the earlier comparison verifiable while its occurrence is absent.
  const previous =
    question || saved?.printing !== undefined
      ? fields(saved?.printing, "printing", ["ref", "localBasis"], [], issues)
      : undefined;
  if (issues.length) return issues.join("\n");
  const printing = occurrence?.printing
    ? {
        ref: occurrence.comparison.ref,
        localBasis: occurrence.printing.localBasis,
      }
    : undefined;
  if (!draft.approval) return "name.review: expected approval";
  const references = comparisonHistory(review, draft.approval, saved, prior);
  if (typeof references === "string") return references;
  const basis = digest({
    name,
    references,
    draft,
    assignment: selection.originalBasis,
    localAssignment: question ? previous?.localBasis : printing?.localBasis,
    wording,
  });
  if (question) {
    if (basis !== saved?.basis)
      return "basis: expected the suspended comparison for this heading";
    if (question.name !== name.spelling)
      return "question: expected the local heading";
    const { id, status, candidates, reason, needed, locator } = question;
    if (!Array.isArray(candidates)) return "question: expected candidates";
    const available = candidates.filter((candidate) =>
      context.variants.some((v) => v.variant.id === candidate),
    );
    return {
      open: {
        id: name.id,
        occurrence: String(name.occurrence),
        spelling: name.spelling,
        language: name.language,
        rulesEdition: report.sourceDetails.rulesEdition,
        revision: report.copy.revision,
        result: {
          question: id,
          status,
          candidates: available,
          reason,
          needed,
          locator,
        },
      },
    };
  }
  if (!occurrence) return "name.occurrence: missing confirmed assignment";
  if (
    previous &&
    (previous.ref !== printing?.ref ||
      previous.localBasis !== printing?.localBasis)
  )
    return "printing: evidence changed, repeat name comparison";
  const { evidence } = occurrence;
  return {
    record: { name, basis, printing, references },
    result: {
      ...name,
      id: name.id,
      scope: report.origin,
      occurrence: occurrence.id,
      spelling: name.spelling,
      variant: name.variant,
      language: name.language,
      review,
      kind: selection.variant.kind,
      rulesEdition: selection.variant.rulesEdition,
      origin: "publisher",
      usage: "current" as const,
      appliesTo: undefined,
      copy: draft.copy,
      chapter: evidence.chapter.locator,
      entry: draft.entry,
      credit: draft.credit,
      terms: draft.terms,
      approval: draft.approval,
      assignmentRef: occurrence.comparison.ref,
      discrepancy: selection.discrepancies.find(
        (d) => d.occurrence === occurrence.id,
      ),
      errata,
    },
  };
}

export function checkGlossary(context: GlossaryContext, records: unknown[]) {
  const issues: string[] = [];
  const restrictions = [];
  const ids = new Map<string, string>();
  const occurrences = new Set<string>();
  const duplicateIds = new Set<string>();
  const duplicateOccurrences = new Set<string>();
  const names = [];
  const pending = [];
  const questions = new Set<unknown>();
  for (const [index, value] of records.entries()) {
    const path = "records[" + index + "]";
    const before = issues.length;
    const record = fields(
      value,
      path,
      ["basis"],
      ["name", "question", "printing", "references", "withdrawn"],
      issues,
    );
    if (issues.length !== before) continue;
    const checked =
      "withdrawn" in record
        ? inspectWithdrawal(context, record)
        : inspectName(context, record.name, record);
    if (typeof checked === "string") {
      issues.push(path + "." + checked);
      continue;
    }
    const { id, occurrence } =
      "restriction" in checked ? checked : (checked.open ?? checked.result);
    if (ids.has(id)) duplicateIds.add(id);
    identity(id, path + ".name", ids, issues);
    if (occurrences.has(occurrence)) {
      duplicateOccurrences.add(occurrence);
      issues.push(path + ".name.occurrence: duplicate current heading");
    }
    occurrences.add(occurrence);
    if ("restriction" in checked) {
      restrictions.push(checked.restriction);
    } else if (checked.open) {
      const { result } = checked.open;
      if (questions.has(result.question))
        issues.push(path + ".question: duplicate suspended heading");
      else {
        questions.add(result.question);
        pending.push(checked.open);
      }
    } else if (checked.record.basis !== record.basis)
      issues.push(path + ".basis: evidence changed, repeat name comparison");
    else names.push(checked.result);
  }
  // Neither side of a collision wins by file order.
  return {
    issues,
    restrictions,
    pending: pending.filter(
      (n) => !duplicateIds.has(n.id) && !duplicateOccurrences.has(n.occurrence),
    ),
    names: names.filter(
      (n) => !duplicateIds.has(n.id) && !duplicateOccurrences.has(n.occurrence),
    ),
  };
}

function inspectWithdrawal(context: GlossaryContext, record: Fields) {
  const location = withdrawnLocation(record);
  if (typeof location === "string") return location;
  const report = context.reports.find((r) => r.origin === location.scope);
  const selection = context.variants.find(
    (v) => v.variant.id === location.variant,
  );
  const assigned = selection?.occurrences.some(
    (o) =>
      o.id === location.occurrence &&
      o.evidence.origin === location.scope &&
      o.evidence.item.id === location.item,
  );
  const suspended = selection?.questions.some(
    (q) =>
      q.id === record.question &&
      q.status === "open" &&
      q.scope === location.scope &&
      q.item === location.item,
  );
  if (
    !report ||
    selection?.variant.concept !== location.concept ||
    (!assigned && !suspended)
  )
    return "withdrawn heading: expected the original assignment";
  const storage = report.permissions.storage.result;
  const reason =
    storage === "usable"
      ? "withdrawn heading requires fresh approval and comparison"
      : "storage " + storage;
  return {
    id: String(location.id),
    occurrence: String(location.occurrence),
    restriction: {
      origin: report.origin,
      variant: location.variant,
      language: report.copy.language,
      rulesEdition: report.sourceDetails.rulesEdition,
      revision: report.copy.revision,
      message: headingLocation(report, location.item) + ": " + reason,
    },
  };
}
