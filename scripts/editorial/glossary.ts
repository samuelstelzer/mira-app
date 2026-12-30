import { capture, type Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { fields, identity, isIdentifier } from "./record.ts";
import { verifiedWording, type WordingRecords } from "./identity-evidence.ts";
import type { Selection } from "./variants.ts";

export type GlossaryContext = {
  variants: Selection[];
  reports: Report[];
  drafts: () => WordingRecords;
};

export function reviewName(context: GlossaryContext, input: unknown) {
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
    ["corrections", "wordingRef"],
    issues,
  );
  if (issues.length) return issues.join("\n");
  if (!isIdentifier(name.id)) return "name.id: expected a lowercase identifier";
  const selection = context.variants.find((v) => v.variant.id === name.variant);
  if (!selection) return "name.variant: expected a confirmed variant";
  if (selection.variant.concept !== name.concept)
    return "name.concept: expected the confirmed concept of this variant";
  if (selection.original !== name.occurrence)
    return "name.occurrence: expected the governing original of this variant";
  const occurrence = selection.occurrences.find(
    (o) => o.id === name.occurrence,
  );
  if (!occurrence) return "name.occurrence: missing confirmed assignment";
  const { evidence } = occurrence;
  const report = context.reports.find((r) => r.origin === name.scope);
  if (
    !report ||
    report.origin !== evidence.origin ||
    name.item !== evidence.item.id
  )
    return "name.scope: expected the assigned source and item";
  if (name.language !== "en" || report.copy.language !== name.language)
    return "name.language: expected the English original";
  const storage = report.permissions.storage;
  if (storage.result !== "usable") {
    const conflict =
      storage.terms?.effect === "disputed" ? " (disputed terms)" : "";
    return report.origin + ": storage " + storage.result + conflict;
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
  const { errata } = evidence;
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

  const basis = digest({
    name,
    draft,
    assignment: selection.originalBasis,
    wording,
  });
  return {
    record: { name, basis },
    result: {
      ...name,
      spelling: name.spelling,
      variant: name.variant,
      review,
      kind: selection.variant.kind,
      rulesEdition: selection.variant.rulesEdition,
      origin: "publisher",
      usage: "current",
      copy: draft.copy,
      chapter: evidence.chapter.locator,
      entry: draft.entry,
      credit: draft.credit,
      terms: draft.terms,
      approval: draft.approval,
      assignmentRef: occurrence.comparison.ref,
      errata,
    },
  };
}

export function checkGlossary(context: GlossaryContext, records: unknown[]) {
  const issues: string[] = [];
  const ids = new Map<string, string>();
  const occurrences = new Set<string>();
  const names = [];
  for (const [index, value] of records.entries()) {
    const path = "records[" + index + "]";
    const record = fields(value, path, ["basis"], ["name"], issues);
    const checked = reviewName(context, record.name);
    if (typeof checked === "string") {
      issues.push(path + "." + checked);
      continue;
    }
    const { name, basis } = checked.record;
    identity(name.id, path + ".name", ids, issues);
    const occurrence = String(name.occurrence);
    if (occurrences.has(occurrence))
      issues.push(path + ".name.occurrence: duplicate current heading");
    occurrences.add(occurrence);
    if (basis !== record.basis)
      issues.push(path + ".basis: evidence changed, repeat name comparison");
    else names.push(checked.result);
  }
  return { issues, names: issues.length ? [] : names };
}
