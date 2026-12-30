import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { fields, identity, type Fields } from "./record.ts";
import type { Selection } from "./variants.ts";

function position({ label, ...part }: Fields) {
  return part;
}

type Inventory = NonNullable<Report["inventory"]>;

function checkedPosition(inventory: Inventory, index: number) {
  const review = inventory.comparison;
  if (!review || inventory.recheck || index < 0) return false;
  const positions = [0, 1, index];
  return (
    !positions.some((i) => review.unexamined.includes(i)) &&
    !review.gaps.some(
      ({ part, locator }) =>
        part === "start" ||
        part === "end" ||
        part === "heading" ||
        positions.some((i) => {
          const entry = inventory.entries[i];
          return part === entry.id || locator === entry.locator;
        }),
    )
  );
}

function checkedParts(
  record: Fields,
  inventory: Inventory,
  origin: string,
  at: string,
  issues: string[],
  withheld: string[],
) {
  const single = !("parts" in record);
  if (!single && ["order", "role", "observation"].some((key) => key in record))
    issues.push(at + ": use either one paragraph or a list of parts");
  const { order, role, observation } = record;
  const parts = single ? [{ order, role, observation }] : record.parts;
  if (!Array.isArray(parts) || !parts.length) {
    issues.push(at + ".parts: expected at least one passage");
    return;
  }
  const checked: Fields[] = [];
  let previous = -1;
  for (const [i, raw] of parts.entries()) {
    const path = single ? at : at + ".parts[" + i + "]";
    const part = fields(raw, path, ["role", "observation"], ["order"], issues);
    const index = inventory.entries.findIndex(
      (e) =>
        e.parent === inventory.item &&
        e.order === part.order &&
        (e.kind === "paragraph" ||
          (!single && (e.kind === "scaling" || e.kind === "example"))),
    );
    if (!checkedPosition(inventory, index)) {
      withheld.push(
        path +
          " (" +
          origin +
          ").order: expected a checked paragraph or example within known boundaries",
      );
      continue;
    }
    if (previous >= index)
      issues.push(path + ".order: expected distinct parts in inventory order");
    previous = index;
    checked.push({
      ...position(inventory.entries[index]),
      role: part.role,
      observation: part.observation,
    });
  }
  if (checked.length !== parts.length) return;
  // Preserve the single-paragraph evidence and digest used by the opening.
  if (single)
    return {
      paragraph: position(inventory.entries[previous]),
      role,
      observation,
    };
  return { parts: checked };
}

function passage(
  raw: unknown,
  side: "original" | "translation",
  concordance: Fields,
  reports: Report[],
  path: string,
  issues: string[],
  withheld: string[],
) {
  const at = path + "." + side;
  const record = fields(
    raw,
    at,
    ["scope", "item", "name"],
    ["decisions", "parts", "order", "role", "observation"],
    issues,
  );
  const { scope, item, name, decisions } = record;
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
  const positions = checkedParts(
    record,
    inventory,
    origin,
    at,
    issues,
    withheld,
  );
  if (!positions || !inventory.comparison) return;
  return {
    origin,
    originalScope: report.originalScope,
    copy,
    name,
    chapter: position(inventory.entries[0]),
    item: position(entry),
    ...positions,
    inventoryRef: inventory.comparison.ref,
    errata,
    rights,
    rulesEdition: sourceDetails.rulesEdition,
  };
}

type Side = NonNullable<ReturnType<typeof passage>>;

export function orders(side: Side) {
  return side.parts ? side.parts.map((p) => p.order) : [side.paragraph.order];
}

export function checkAlignment(
  value: unknown,
  reports: Report[],
  variants: Selection[],
) {
  const issues: string[] = [];
  const withheld: string[] = [];
  if (value === undefined) return { issues, withheld, pairs: [] };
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
    return { issues, withheld, pairs: [] };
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
      withheld,
    );
    const translation = passage(
      claim.translation,
      "translation",
      concordance,
      reports,
      at,
      issues,
      withheld,
    );
    const comparison = fields(
      claim.comparison,
      at + ".comparison",
      ["ref", "correspondence", "checked", "fidelity", "reason"],
      ["units"],
      issues,
    );
    if ("units" in comparison) {
      const path = at + ".comparison.units";
      const units = fields(
        comparison.units,
        path,
        ["original", "translation"],
        [],
        issues,
      );
      if (
        units.original !== units.translation &&
        comparison.fidelity === "agrees"
      ) {
        withheld.push(path + ": different normalized units cannot agree");
        continue;
      }
    }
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
    for (const side of [original, translation]) {
      for (const order of orders(side)) {
        const key = JSON.stringify([
          original.origin,
          translation.origin,
          side.origin,
          order,
        ]);
        if (seen.has(key))
          issues.push(
            at + ": duplicate link at " + side.origin + " order " + order,
          );
        seen.add(key);
      }
    }
    const evidence = { id, concordance, original, translation, comparison };
    const basis = digest(evidence);
    if (claim.basis !== basis) {
      withheld.push(
        at +
          ".basis: repeat comparison of " +
          original.origin +
          " and " +
          translation.origin +
          " " +
          basis,
      );
      continue;
    }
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
  return { issues, withheld, pairs };
}
