import type { Report } from "./drafts.ts";
import { fields, identity, type Fields } from "./record.ts";

type Dispute = {
  concordance: Fields;
  translation: Report;
  question: Fields;
  candidateEvidence: Fields[];
  publisherRefs: Set<string>;
  resolution?: Fields;
  permitted: boolean;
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
  concordances: Map<string, Fields>,
  reports: Report[],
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
      ["translation", "candidates", "resolution"],
      issues,
    );
    const id = identity(record.id, path, ids, issues);
    const at = path + " (" + id + ")";
    const concordance = concordances.get(String(record.concordance));
    const translation = reports.find(
      (r) =>
        r.copy.copyRef === concordance?.translation &&
        r.copy.issuer === concordance?.issuer &&
        r.copy.language === "de" &&
        r.inventory?.item === concordance?.translationItem,
    );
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
      const source = reports.find((r) => r.origin === candidate.scope);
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
    const before = withheld.length;
    for (const source of sources) {
      for (const use of [
        "alignment-facts",
        "alignment-locators",
        "alignment-evidence",
      ])
        if (source.permissions[use].result !== "usable")
          withheld.push(
            at +
              " (" +
              source.origin +
              "): expected current permission for " +
              use,
          );
    }
    disputes.push({
      concordance,
      translation,
      question,
      candidateEvidence,
      publisherRefs,
      resolution,
      permitted: withheld.length === before,
    });
  }
  return disputes;
}
