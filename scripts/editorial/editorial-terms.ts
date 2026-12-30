import { digest } from "./evidence-digest.ts";
import { fields, identity, isIdentifier } from "./record.ts";
import type { Selection } from "./variants.ts";

export function checkEditorialTerms(value: unknown, variants: Selection[]) {
  const issues: string[] = [];
  const terms = [];
  if (value === undefined) return { issues, terms: [] };
  if (!Array.isArray(value))
    return { issues: ["expected a list of editorial terms"], terms: [] };
  const confirmed = variants.filter((v) => "concept" in v);
  const ids = new Map<string, string>();
  const associations = new Map<string, string>();
  const rejected = new Set<string>();
  for (const [index, input] of value.entries()) {
    const path = "terms[" + index + "]";
    const before = issues.length;
    const term = fields(
      input,
      path,
      [
        "id",
        "spelling",
        "language",
        "concept",
        "scope",
        "decision",
        "evidence",
        "reason",
        "ref",
        "basis",
      ],
      ["variant", "rulesEdition", "candidates", "needed"],
      issues,
    );
    if (typeof term.id === "string" && ids.has(term.id)) rejected.add(term.id);
    const id = identity(term.id, path, ids, issues);
    if (issues.length !== before) continue;
    if (term.language !== "en" && term.language !== "de") {
      issues.push(path + ".language: expected en or de");
      continue;
    }
    const family = confirmed.filter((v) => v.concept.id === term.concept);
    if (!family.length) {
      issues.push(path + ".concept: missing confirmed concept");
      continue;
    }
    const { basis, ...decision } = term;
    const { scope, variant, rulesEdition, candidates, needed } = term;
    const concept = family[0].concept;
    const selected = family.find((v) => v.variant.id === variant);
    if (scope === "variant") {
      if (!selected || rulesEdition !== selected.variant.rulesEdition) {
        issues.push(
          path +
            ".variant: expected a confirmed variant in this concept and edition",
        );
        continue;
      }
    } else if (
      (scope !== "concept" && scope !== "open") ||
      "variant" in term ||
      "rulesEdition" in term
    ) {
      issues.push(
        path + ".scope: expected concept or open without a variant or edition",
      );
      continue;
    }
    let available: string[] = [];
    if (scope === "open") {
      if (
        !Array.isArray(candidates) ||
        !candidates.length ||
        new Set(candidates).size !== candidates.length ||
        !candidates.every(isIdentifier) ||
        typeof needed !== "string" ||
        !needed.trim()
      ) {
        issues.push(
          path +
            ".candidates: expected distinct available candidates and missing evidence",
        );
        continue;
      }
      available = candidates.filter((c) =>
        family.some((v) => v.variant.id === c),
      );
    } else if ("candidates" in term || "needed" in term) {
      issues.push(path + ".scope: unresolved target cannot confirm a term");
      continue;
    }
    const current = digest({
      decision,
      concept,
      assignment: selected?.originalBasis,
    });
    // A lapsed assignment narrows a saved question without erasing its evidence.
    if (Array.isArray(candidates) && available.length !== candidates.length) {
      issues.push(
        path + ".candidates: missing confirmed assignment in this concept",
      );
      if (current !== basis) continue;
    }
    if (current !== basis) {
      issues.push(path + ".basis: repeat editorial term review " + current);
      continue;
    }
    const key = JSON.stringify([
      term.language,
      term.spelling,
      term.concept,
      scope,
      variant,
    ]);
    const prior = associations.get(key);
    if (prior) {
      issues.push(path + ": duplicate editorial association");
      rejected.add(prior);
      continue;
    }
    associations.set(key, id);
    terms.push({
      ...decision,
      id,
      spelling: term.spelling,
      language: term.language,
      kind: concept.kind,
      origin: "editorial",
      usage: scope === "open" ? "unresolved" : "alternative",
      status: scope === "open" ? "open" : "reviewed",
      target: scope === "open" ? undefined : (variant ?? term.concept),
      rulesEdition,
      candidates: available,
    });
  }
  return { issues, terms: terms.filter((t) => !rejected.has(t.id)) };
}
