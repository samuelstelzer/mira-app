import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { fields, identity, type Fields } from "./record.ts";
import type { Selection } from "./variants.ts";

function passage(
  raw: unknown,
  side: "original" | "translation",
  concordance: Fields,
  reports: Report[],
  path: string,
  issues: string[],
) {
  const at = path + "." + side;
  const { scope, item, name, order, decisions, role, observation } = fields(
    raw,
    at,
    ["scope", "item", "name", "role", "observation"],
    ["order", "decisions"],
    issues,
  );
  const report = reports.find((r) => r.origin === scope);
  if (!report) {
    issues.push(at + ".scope: expected a known printing");
    return;
  }
  const { copy, origin, inventory, sourceDetails, errata, permissions } =
    report;
  const location = at + " (" + origin + ")";
  if (
    copy.copyRef !== concordance[side] ||
    copy.issuer !== concordance.issuer ||
    copy.language !== (side === "original" ? "en" : "de") ||
    (side === "original" && report.originalScope)
  )
    issues.push(
      location + ".scope: expected the publisher's documented printing",
    );
  if (item !== concordance[side + "Item"])
    issues.push(
      location + ".item: expected the entry cited by the concordance",
    );
  const uses = ["facts", "locators", "evidence"];
  const cited = fields(decisions, location + ".decisions", uses, [], issues);
  const rights = Object.fromEntries(
    uses.map((use) => {
      const permission = permissions["alignment-" + use];
      if (permission.result !== "usable" || permission.id !== cited[use])
        issues.push(
          location +
            ".decisions." +
            use +
            ": expected current alignment permission",
        );
      return [use, permission];
    }),
  );
  const entry = inventory?.entries[1];
  if (
    !inventory ||
    inventory.item !== item ||
    entry?.kind !== "spell" ||
    entry.id !== item ||
    !entry.endBefore
  ) {
    issues.push(location + ".item: expected the bounded spell");
    return;
  }
  const index = inventory.entries.findIndex(
    (part) =>
      part.kind === "paragraph" && part.parent === item && part.order === order,
  );
  const review = inventory.comparison;
  const positions = [0, 1, index];
  if (
    index < 0 ||
    !review ||
    inventory.recheck ||
    positions.some((i) => review.unexamined.includes(i)) ||
    review.gaps.some(
      ({ part, locator }) =>
        part === "start" ||
        part === "end" ||
        part === "heading" ||
        positions.some((i) => {
          const position = inventory.entries[i];
          return part === position.id || locator === position.locator;
        }),
    )
  ) {
    issues.push(
      location + ".order: expected a checked paragraph within known boundaries",
    );
    return;
  }
  const [chapter, spell, paragraph] = positions.map((i) => {
    const { label, ...position } = inventory.entries[i];
    return position;
  });
  return {
    origin,
    originalScope: report.originalScope,
    copy,
    name,
    chapter,
    item: spell,
    paragraph,
    inventoryRef: review.ref,
    errata,
    rights,
    role,
    observation,
    rulesEdition: sourceDetails.rulesEdition,
  };
}

export function checkAlignment(
  value: unknown,
  reports: Report[],
  variants: Selection[],
) {
  const issues: string[] = [];
  if (value === undefined) return { issues, pairs: [] };
  const saved = fields(
    value,
    "alignment",
    [],
    ["concordances", "pairs"],
    issues,
  );
  const ids = new Map<string, string>();
  const concordances = new Map<string, Fields>();
  if (!Array.isArray(saved.concordances) || !Array.isArray(saved.pairs)) {
    issues.push("alignment: expected concordances and pairs lists");
    return { issues, pairs: [] };
  }
  for (const [i, raw] of saved.concordances.entries()) {
    const path = "concordances[" + i + "]";
    const record = fields(
      raw,
      path,
      [
        "id",
        "issuer",
        "ref",
        "original",
        "originalItem",
        "translation",
        "translationItem",
      ],
      [],
      issues,
    );
    concordances.set(identity(record.id, path, ids, issues), record);
  }
  const pairs = [];
  const seen = new Set<string>();
  for (const [i, raw] of saved.pairs.entries()) {
    const start = issues.length;
    const path = "pairs[" + i + "]";
    const claim = fields(
      raw,
      path,
      ["id", "concordance", "basis"],
      ["original", "translation", "comparison"],
      issues,
    );
    const id = identity(claim.id, path, ids, issues);
    const at = path + " (" + id + ")";
    const concordance =
      typeof claim.concordance === "string" &&
      concordances.get(claim.concordance);
    if (!concordance) {
      issues.push(at + ".concordance: unknown publisher reference");
      continue;
    }
    const original = passage(
      claim.original,
      "original",
      concordance,
      reports,
      at,
      issues,
    );
    const translation = passage(
      claim.translation,
      "translation",
      concordance,
      reports,
      at,
      issues,
    );
    const comparison = fields(
      claim.comparison,
      at + ".comparison",
      ["ref", "correspondence", "checked", "fidelity", "reason"],
      [],
      issues,
    );
    if (comparison.fidelity !== "agrees" && comparison.fidelity !== "differs")
      issues.push(at + ".comparison.fidelity: expected agrees or differs");
    if (!original || !translation || issues.length !== start) continue;

    const { rulesEdition } = original;
    if (
      translation.originalScope !== original.origin ||
      translation.rulesEdition !== rulesEdition
    )
      issues.push(
        at + ".translation: expected this original and rules edition",
      );
    const key = JSON.stringify([original.origin, translation.origin]);
    if (seen.has(key))
      issues.push(at + ": duplicate link between these entries");
    seen.add(key);
    const evidence = { id, concordance, original, translation, comparison };
    const basis = digest(evidence);
    if (claim.basis !== basis)
      issues.push(
        at +
          ".basis: repeat comparison of " +
          original.origin +
          " and " +
          translation.origin +
          " " +
          basis,
      );
    // Only an assignment already supported on both sides can describe this pair.
    const assigned = [original, translation].map((side) =>
      variants.find((v) =>
        v.occurrences.some(
          ({ evidence }) =>
            evidence.origin === side.origin &&
            evidence.item.id === side.item.id,
        ),
      ),
    );
    const [en, de] = assigned;
    if (en && de && en !== de)
      issues.push(at + ": incompatible assigned variants");
    if (issues.length === start)
      pairs.push({
        ...evidence,
        rulesEdition,
        variant: en && de ? en.variant.id : undefined,
        basis,
      });
  }
  return { issues, pairs };
}
