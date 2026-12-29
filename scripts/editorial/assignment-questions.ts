import type { Report } from "./drafts.ts";
import { identityEvidence } from "./identity-evidence.ts";
import { fields, type Fields } from "./record.ts";
import { digest } from "./evidence-digest.ts";
import type { Assignments, PrintingSelection } from "./variants.ts";

type RecordAt = { id: string; record: Fields; path: string };
type QuestionStatus = "resolved" | "review" | "open";

export function assignmentQuestions(
  records: RecordAt[],
  occurrences: RecordAt[],
  assignments: Assignments[],
  selections: PrintingSelection[],
  reports: Report[],
  findings: string[],
  withheld: string[],
) {
  const seen = new Set<string>();
  const questions = [];
  for (const { id, record, path } of records) {
    const { scope, item, candidates } = record;
    const report = reports.find((r) => r.origin === scope);
    if (!report || typeof item !== "string") {
      findings.push(path + ".scope: expected a known source and item");
      continue;
    }
    const at = path + " (" + report.origin + ")";
    if (seen.has(report.origin))
      findings.push(at + ": duplicate question for this printing");
    seen.add(report.origin);
    if (
      !Array.isArray(candidates) ||
      !candidates.length ||
      new Set(candidates).size !== candidates.length ||
      !candidates.every((candidate) =>
        assignments.some((a) => a.variant.id === candidate),
      )
    ) {
      findings.push(at + ".candidates: expected distinct known variants");
      continue;
    }
    const assigned = occurrences.find(
      (o) => o.record.scope === scope && o.record.item === item,
    );
    if (assigned) {
      const printing = assigned.record.printing as Fields | undefined;
      if (
        printing?.fidelity !== "revision" ||
        printing.question !== id ||
        !candidates.includes(assigned.record.variant)
      )
        findings.push(
          at + ": unresolved question conflicts with confirmed assignment",
        );
    }
    const evidence = identityEvidence(report, item);
    if (typeof evidence === "string") {
      if (report.inventory && report.inventory.item !== item)
        findings.push(at + ".item: " + evidence);
      else withheld.push(at + ".item: " + evidence);
      continue;
    }
    if (record.permissionBasis !== evidence.permissionBasis) {
      withheld.push(
        at +
          ".permissionBasis: review the question under the current local terms",
      );
      continue;
    }
    const { concept, ...question } = record;
    if (
      assignments.some(
        (a) =>
          candidates.includes(a.variant.id) &&
          a.variant.kind !== evidence.item.kind,
      )
    )
      findings.push(at + ".candidates: incompatible rule kind");
    let confirmed;
    if ("concept" in record) {
      const claim = fields(
        concept,
        at + ".concept",
        ["id", "ref", "reason", "basis"],
        [],
        findings,
      );
      const target = assignments.find((a) => a.concept.id === claim.id);
      const reference = selections.find(
        (s) => s.variant.id === target?.concept.reference,
      );
      if (
        !target ||
        !assignments.some(
          (a) =>
            a.concept === target.concept && candidates.includes(a.variant.id),
        )
      )
        findings.push(at + ".concept.id: expected a concept of a candidate");
      else if (!reference)
        withheld.push(at + ".concept: expected a supported reference");
      else {
        const current = digest({
          local: evidence.basis,
          original: reference.originalBasis,
          concept: claim.id,
          ref: claim.ref,
          reason: claim.reason,
        });
        if (claim.basis === current) confirmed = claim;
        else
          withheld.push(
            at + ".concept.basis: repeat concept comparison " + current,
          );
      }
    }
    const selected =
      assigned &&
      selections.find((s) => s.variant.id === assigned.record.variant);
    const revision = selected?.revisions.find(
      (r) => r.occurrence === assigned?.id,
    );
    const printing = selected?.occurrences.find(
      (o) => o.id === assigned?.id,
    )?.printing;
    const resolution = revision &&
      printing && {
        occurrence: revision.occurrence,
        variant: selected?.variant.id,
        correction: revision.correction,
        reason: printing.reason,
      };
    if (confirmed && resolution && confirmed.id !== selected?.concept.id)
      findings.push(
        at + ".concept: resolution contradicts the confirmed concept",
      );
    const status: QuestionStatus = resolution
      ? "resolved"
      : assigned
        ? "review"
        : "open";
    questions.push({
      ...question,
      id,
      candidates,
      status,
      concept: confirmed,
      resolution,
    });
  }
  return questions.sort((a, b) => a.id.localeCompare(b.id));
}
