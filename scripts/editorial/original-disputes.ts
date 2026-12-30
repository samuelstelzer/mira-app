import type { Report } from "./drafts.ts";
import type { AssessedConcordance } from "./alignment.ts";
import {
  usableAlignment,
  alignmentUses,
  checkedRenewal,
  type AlignmentAssessments,
} from "./alignment-permissions.ts";
import { checkedPosition } from "./alignment-observations.ts";
import { fields, identity, type Fields } from "./record.ts";

type Dispute = {
  path: string;
  concordance: Fields;
  translation: Report;
  question: Fields & { candidates: Fields[] };
  candidateEvidence: Fields[];
  publisherRefs: Set<string>;
  resolution?: Fields;
  permitted: boolean;
  sources: Set<Report>;
};

function inventoryPosition(report: Report, order: unknown) {
  const inventory = report.inventory;
  return inventory?.entries
    .slice(2)
    .find((entry) =>
      entry.parent === inventory.item
        ? entry.order === order
        : entry.parent + "/" + entry.order === order,
    );
}

export function originalDisputes(
  value: unknown,
  concordances: ReadonlyMap<string, AssessedConcordance | "ambiguous">,
  assessments: AlignmentAssessments,
  recordedAssignments: ReadonlyMap<string, string>,
  ids: Map<string, string>,
  issues: string[],
  withheld: string[],
) {
  const disputes: Dispute[] = [];
  if (value === undefined) return disputes;
  if (!Array.isArray(value)) {
    issues.push("disputes: expected a list");
    return disputes;
  }
  for (const [i, raw] of value.entries()) {
    const path = "disputes[" + i + "]";
    const record = fields(
      raw,
      path,
      ["id", "concordance", "locator", "reason", "question", "needed"],
      ["translation", "candidates", "resolution", "renewal"],
      issues,
    );
    const id = identity(record.id, path, ids, issues);
    const assessed = concordances.get(String(record.concordance));
    if (assessed === "ambiguous") continue;
    const concordance = assessed?.record;
    const translation = assessed?.translation;
    const named =
      usableAlignment(translation) &&
      Array.isArray(record.candidates) &&
      record.candidates.every((candidate) =>
        usableAlignment(assessments.byScope(candidate?.scope)),
      );
    const at = named ? path + " (" + id + ")" : path;
    if (
      !concordance ||
      !translation ||
      !inventoryPosition(translation, record.translation) ||
      disputes.some(
        (d) =>
          d.translation === translation &&
          d.question.translation === record.translation,
      )
    ) {
      issues.push(
        at +
          ".translation: expected a unique disputed position in the German entry",
      );
      continue;
    }
    if (!Array.isArray(record.candidates) || !record.candidates.length) {
      issues.push(at + ".candidates: expected at least one original");
      continue;
    }
    const sources = new Set([translation]);
    const before = withheld.length;
    const translated = inventoryPosition(translation, record.translation);
    if (
      !translated ||
      !translation.inventory ||
      !checkedPosition(
        translation.inventory,
        translation.inventory.entries.indexOf(translated),
      )
    )
      withheld.push(at + ".translation: expected a checked position");
    const publisherRefs = new Set<string>();
    const candidates: Fields[] = [];
    const candidateEvidence: Fields[] = [];
    for (const [j, raw] of record.candidates.entries()) {
      const location = at + ".candidates[" + j + "]";
      const candidate = fields(
        raw,
        location,
        ["scope", "item", "copyRef", "ref"],
        ["order"],
        issues,
      );
      const source = assessments.byScope(candidate.scope);
      if (source === "ambiguous") {
        withheld.push(
          location +
            ".scope: expected a unique assessment for the printing and entry",
        );
        // Retain the disputed position as a blocker even if this candidate
        // was named by an older resolution. No evidence can be returned.
        candidates.push(candidate);
        continue;
      }
      const position = source && inventoryPosition(source, candidate.order);
      if (
        !source ||
        source.originalScope ||
        source.copy.language !== "en" ||
        source.copy.issuer !== concordance.issuer ||
        source.copy.copyRef !== candidate.copyRef ||
        source.inventory?.item !== candidate.item ||
        !position
      ) {
        issues.push(
          location +
            ": expected an English original and position from this publisher",
        );
        continue;
      }
      const ref = String(candidate.ref).trim();
      const inventory = source.inventory;
      if (
        !inventory ||
        !checkedPosition(inventory, inventory.entries.indexOf(position))
      )
        withheld.push(
          location + ".order: expected a checked candidate position",
        );
      if (
        publisherRefs.has(ref) ||
        candidates.some(
          (c) =>
            c.copyRef === candidate.copyRef &&
            c.item === candidate.item &&
            c.order === candidate.order,
        )
      )
        issues.push(location + ": repeated publisher record or candidate");
      publisherRefs.add(ref);
      sources.add(source);
      candidates.push(candidate);
      const { label, ...part } = position;
      candidateEvidence.push({
        part,
        copy: source.copy,
        inventoryRef: source.inventory?.comparison?.ref,
        variant: recordedAssignments.get(source.origin),
        facts: source.permissions["alignment-facts"],
        locators: source.permissions["alignment-locators"],
        evidence: source.permissions["alignment-evidence"],
      });
    }
    publisherRefs.add(String(concordance.ref).trim());
    const { resolution: rawResolution, ...question } = record;
    let resolution =
      "resolution" in record
        ? fields(
            rawResolution,
            at + ".resolution",
            ["pair", "scope", "kind", "ref", "reason"],
            ["order"],
            issues,
          )
        : undefined;
    if (resolution) {
      const { kind, ref, scope, order } = resolution;
      if (
        kind !== "corrected-concordance" ||
        typeof ref !== "string" ||
        publisherRefs.has(ref.trim()) ||
        !candidates.some((c) => c.scope === scope && c.order === order)
      ) {
        issues.push(
          at +
            ".resolution: expected a new corrected concordance identifying a candidate",
        );
        resolution = undefined;
      } else publisherRefs.add(ref.trim());
    }
    for (const source of sources) {
      for (const use of alignmentUses)
        if (source.permissions["alignment-" + use].result !== "usable")
          withheld.push(
            at +
              " (" +
              source.origin +
              "): expected current permission for alignment-" +
              use,
          );
    }
    if (resolution && "renewal" in question && before === withheld.length)
      checkedRenewal(question, sources, publisherRefs, at, withheld);
    disputes.push({
      path: at,
      concordance,
      sources,
      translation,
      question: { ...question, candidates },
      candidateEvidence,
      publisherRefs,
      resolution,
      permitted: withheld.length === before,
    });
  }
  return disputes;
}
