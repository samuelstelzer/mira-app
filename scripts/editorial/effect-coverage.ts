import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { inventoryOutcome } from "./inventory-outcome.ts";
import { fields, identity, isIdentifier, type Fields } from "./record.ts";
import type { Selection } from "./variants.ts";

type Effect = {
  item: string;
  position: number;
  page: unknown;
  capability: string;
  conditions: string[];
  inputs: string[];
};

type Support = "supported" | "manual" | "unverified";

function identifiers(value: unknown, at: string, issues: string[]): string[] {
  if (
    !Array.isArray(value) ||
    !value.every(isIdentifier) ||
    new Set(value).size !== value.length
  ) {
    issues.push(at + ": expected distinct identifiers");
    return [];
  }
  return value;
}

function assessEffect(
  effect: Effect,
  check: Fields | undefined,
  basis: string,
  at: string,
  issues: string[],
) {
  const gaps: string[] = [];
  const current = check?.basis === basis;
  if (!check) gaps.push("review this effect");
  else if (!current) gaps.push("renew review against current effect survey");
  for (const key of ["conditions", "inputs"] as const) {
    const checked =
      check && key in check
        ? identifiers(check[key], at + "." + key, issues)
        : [];
    if (current && checked.some((id) => !effect[key].includes(id)))
      issues.push(at + "." + key + ": outside the selected effect");
    for (const id of effect[key]) {
      if (!current || !checked.includes(id))
        gaps.push(
          (key === "conditions" ? "check condition " : "supply input ") + id,
        );
    }
  }
  let support: Support = "unverified";
  let evidence: string | undefined;
  if (check && "capability" in check) {
    const proof = fields(
      check.capability,
      at + ".capability",
      ["id", "support", "ref"],
      [],
      issues,
    );
    if (
      !isIdentifier(proof.ref) ||
      !isIdentifier(proof.id) ||
      (proof.support !== "supported" && proof.support !== "manual")
    )
      issues.push(
        at + ".capability: expected supported or manual with a check ID",
      );
    else if (current) {
      if (proof.id !== effect.capability)
        issues.push(at + ".capability.id: wrong capability for this effect");
      support = proof.support;
      evidence = proof.ref;
    }
  }
  const status: Support = gaps.length ? "unverified" : support;
  if (support === "manual") gaps.push("support " + effect.capability);
  if (support === "unverified")
    gaps.push("verify capability " + effect.capability);
  return {
    ...effect,
    review: current ? check?.ref : undefined,
    support,
    evidence,
    status,
    gaps,
  };
}

// Compare only the editor's simulated parts with the confirmed original.
// Neither the reading nor the presence of wording supplies capability evidence.
export function checkEffectCoverage(
  raw: unknown,
  source: Report,
  assignment: Selection,
  issues: string[],
) {
  const path = "coverage.application";
  const {
    basis,
    checks = [],
    ...survey
  } = fields(
    raw,
    path,
    ["ref", "occurrence", "rulesEdition", "revision", "basis"],
    ["parts", "checks"],
    issues,
  );
  const { parts } = survey;
  if (
    !isIdentifier(survey.ref) ||
    survey.occurrence !== assignment.original ||
    survey.rulesEdition !== source.sourceDetails.rulesEdition ||
    survey.revision !== source.copy.revision
  )
    issues.push(
      path + ": expected the governing occurrence, rules edition and printing",
    );
  if (!Array.isArray(parts) || !parts.length || !Array.isArray(checks)) {
    issues.push(path + ": expected the surveyed parts and a list of checks");
    return;
  }
  const ids = new Map<string, string>();
  const effects: Effect[] = [];
  const examples = [];
  const { inventory } = source;
  function examined(position: number) {
    const entry = inventory?.entries[position];
    const comparison = inventory?.comparison;
    if (!entry || !comparison) return false;
    // Dependent positions can be named only by their linked excerpt.
    // A structural match alone never clears a gap against that same part.
    const linked = source.excerpts.filter(
      ({ entry: link, page }) =>
        link &&
        page === entry.page &&
        link.parent === entry.parent &&
        link.order === entry.order &&
        link.kind === entry.kind &&
        link.locator === entry.locator,
    );
    return (
      source.permissions.inventory.result === "usable" &&
      !inventory?.recheck &&
      comparison.examined.includes(position) &&
      !comparison.gaps.some(
        ({ part, locator }) =>
          part === entry.kind ||
          part === entry.id ||
          locator === entry.locator ||
          linked.some((link) => link.part === part),
      )
    );
  }
  let known = true;
  for (const [index, entry] of parts.entries()) {
    const at = path + ".parts[" + index + "]";
    const example = entry?.kind === "example";
    const part = fields(
      entry,
      at,
      ["id", "kind", ...(example ? ["reason"] : ["capability"])],
      example ? ["position"] : ["position", "conditions", "inputs"],
      issues,
    );
    const item = identity(part.id, at, ids, issues);
    const position = part.position;
    if (
      typeof position !== "number" ||
      !Number.isInteger(position) ||
      position < 1 ||
      !source.inventory?.entries[position]
    ) {
      issues.push(at + ".position: expected a position in the selected spell");
      continue;
    }
    const page = source.inventory.entries[position].page;
    if (example) {
      if (part.reason !== "explanation-only")
        issues.push(at + ".reason: expected explanation-only");
      if (!examined(position)) {
        known = false;
        continue;
      }
      examples.push({
        item,
        position,
        page,
        reason: "explanation-only" as const,
      });
      continue;
    }
    if (part.kind !== "effect" || !isIdentifier(part.capability)) {
      issues.push(at + ": expected an effect and its required capability");
      continue;
    }
    effects.push({
      item,
      position,
      page,
      capability: part.capability,
      conditions: identifiers(part.conditions, at + ".conditions", issues),
      inputs: identifiers(part.inputs, at + ".inputs", issues),
    });
  }
  if (issues.length) return;
  const expectedBasis = digest({ survey, original: assignment.originalBasis });
  if (basis !== expectedBasis) {
    issues.push(
      path +
        ".basis: recheck the complete survey against the original " +
        expectedBasis,
    );
    return;
  }
  const reviews = new Map<string, { check: Fields; at: string }>();
  for (const [index, value] of checks.entries()) {
    const at = path + ".checks[" + index + "]";
    const check = fields(
      value,
      at,
      ["part", "basis", "ref"],
      ["conditions", "inputs", "capability"],
      issues,
    );
    const { part } = check;
    if (
      !isIdentifier(check.ref) ||
      !isIdentifier(part) ||
      !effects.some((e) => e.item === part)
    )
      issues.push(at + ": expected a review of a surveyed effect");
    else if (reviews.has(part))
      issues.push(at + ".part: duplicate effect review");
    else reviews.set(part, { check, at });
  }
  const findings = effects.map((effect) => {
    const review = reviews.get(effect.item);
    const result = assessEffect(
      effect,
      review?.check,
      expectedBasis,
      review?.at ?? path,
      issues,
    );
    if (examined(effect.position)) return result;
    return {
      item: effect.item,
      position: effect.position,
      page: undefined,
      support: "unverified" as const,
      status: "unverified" as const,
      gaps: ["compare this position against the permitted original"],
    };
  });
  const result = inventoryOutcome(
    findings,
    known,
    (e) => e.status === "supported",
  );
  return {
    unit: "effect" as const,
    expected: known ? effects.length : null,
    ...(!known && {
      needed: "recheck the example position before excluding it",
    }),
    ...result,
    inapplicable: examples.map((e) => e.item),
    counts: { ...result.counts, inapplicable: examples.length },
    variant: assignment.variant.id,
    occurrence: assignment.original,
    basis,
    rulesEdition: survey.rulesEdition,
    revision: survey.revision,
    ref: survey.ref,
    effects: findings,
    examples,
  };
}
