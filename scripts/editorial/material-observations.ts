import type { Report } from "./drafts.ts";
import type { PropertyContext } from "./properties.ts";
import { digest } from "./evidence-digest.ts";
import { fields, identity, isIdentifier, type Fields } from "./record.ts";
import { findingStatus } from "./requirement-finding.ts";

// A local reading can survive a reassignment. Only the comparison cites a variant.
export function materialObservations(
  saved: unknown,
  reports: Report[],
  issues: string[],
) {
  const observations = [];
  const ids = new Map<string, string>();
  const positions = new Map<string, string>();
  const ambiguous = new Set<string>();
  if (saved !== undefined && !Array.isArray(saved))
    issues.push("expected a list of material observations");
  for (const [index, raw] of (Array.isArray(saved) ? saved : []).entries()) {
    const path = "observations[" + index + "]";
    const start = issues.length;
    const { basis, ...claim } = fields(
      raw,
      path,
      ["id", "scope", "decision", "material", "ref", "basis"],
      ["order", "value"],
      issues,
    );
    if (isIdentifier(claim.id) && ids.has(claim.id)) ambiguous.add(claim.id);
    const id = identity(claim.id, path, ids, issues);
    const source = reports.find((r) => r.origin === claim.scope);
    if (!source) {
      issues.push(path + ".scope: expected a known source");
      continue;
    }
    const { origin, inventory, copy, permissions } = source;
    const permission = permissions.requirements;
    const at = path + " (" + origin + ")";
    if (permission.result !== "usable" || claim.decision !== permission.id) {
      issues.push(at + ".decision: expected current requirements permission");
      continue;
    }
    const position = inventory?.entries.find(
      (e) =>
        e.kind === "paragraph" &&
        e.parent === inventory.item &&
        e.order === claim.order,
    );
    if (
      !position ||
      inventory?.completeness !== "complete" ||
      inventory.entries[1]?.kind !== "spell"
    ) {
      issues.push(
        at + ".order: expected a paragraph in a fully inventoried spell",
      );
      continue;
    }
    if (!isIdentifier(claim.material))
      issues.push(at + ".material: expected a material ID");
    findingStatus("minimum", claim, at, issues);
    if (issues.length !== start) continue;
    const key = JSON.stringify([origin, position.order, claim.material]);
    const previous = positions.get(key);
    if (previous) {
      issues.push(at + ": duplicate material observation");
      ambiguous.add(previous);
      continue;
    }
    positions.set(key, id);
    const observation = {
      id,
      origin,
      copy,
      permission,
      position,
      material: claim.material,
      value: claim.value,
      ref: claim.ref,
    };
    const current = digest({
      observation,
      inventory: permissions.inventory,
      comparison: inventory.comparison?.ref,
      errata: source.errata,
    });
    if (basis !== current) {
      issues.push(
        at + ".basis: repeat comparison on p. " + position.page + " " + current,
      );
      continue;
    }
    observations.push(observation);
  }
  return observations.filter((o) => !ambiguous.has(o.id));
}

export type MaterialObservation = ReturnType<
  typeof materialObservations
>[number];

export function compareTranslation(
  raw: unknown,
  { selection, observations }: PropertyContext,
  item: string,
  scheduleBasis: string,
  before: unknown,
  at: string,
  issues: string[],
) {
  const start = issues.length;
  const { basis, ...review } = fields(
    raw,
    at,
    ["occurrence", "observation", "reason", "ref", "basis"],
    [],
    issues,
  );
  const local = selection.occurrences.find((o) => o.id === review.occurrence);
  const observation = observations.find((o) => o.id === review.observation);
  if (
    !local?.printing ||
    local.evidence.copy.language !== "de" ||
    !observation ||
    observation.origin !== local.evidence.origin ||
    observation.material !== item
  ) {
    issues.push(
      at +
        ": expected a reviewed observation of this material in a confirmed German printing of this variant",
    );
    return;
  }
  if ((observation.value as Fields).amount !== before)
    issues.push(at + ": expected the pre-correction threshold");
  if (issues.length !== start) return;
  const current = digest({
    scheduleBasis,
    review,
    observation,
    printing: local.printing,
  });
  if (basis !== current) {
    issues.push(
      at +
        ".basis: repeat comparison with " +
        observation.origin +
        " p. " +
        observation.position.page +
        " " +
        current,
    );
    return;
  }
  return { ...review, observation };
}
