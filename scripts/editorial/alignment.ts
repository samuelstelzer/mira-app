import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { fields, identity, type Fields } from "./record.ts";
import type { Selection } from "./variants.ts";

function position({ label, ...part }: Fields) {
  return part;
}

const alignmentUses = ["facts", "locators", "evidence"];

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
        // An open far boundary limits the range, not a separately checked passage.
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
  const uses = alignmentUses;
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
    entry.id !== item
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
  if (value === undefined) return { issues, withheld, pairs: [], ranges: [] };
  const saved = fields(
    value,
    "alignment",
    [],
    ["concordances", "pairs", "reviews"],
    issues,
  );
  const ids = new Map<string, string>();
  const concordances = new Map<string, Fields>();
  if (!Array.isArray(saved.concordances) || !Array.isArray(saved.pairs)) {
    issues.push("alignment: expected concordances and pairs lists");
    return { issues, withheld, pairs: [], ranges: [] };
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
  const pairs: Pair[] = [];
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
  const reviews = new Map<string, Fields>();
  if (saved.reviews !== undefined && !Array.isArray(saved.reviews))
    issues.push("reviews: expected a list");
  if (Array.isArray(saved.reviews))
    for (const [i, raw] of saved.reviews.entries()) {
      const at = "reviews[" + i + "]";
      const review = fields(
        raw,
        at,
        ["concordance", "result"],
        ["questions"],
        issues,
      );
      const key = String(review.concordance);
      if (!concordances.has(key) || reviews.has(key))
        issues.push(
          at + ".concordance: expected one review per known concordance",
        );
      if (review.result !== "partial" && review.result !== "complete")
        issues.push(at + ".result: expected partial or complete");
      if (!Array.isArray(review.questions))
        issues.push(at + ".questions: expected a list");
      reviews.set(key, review);
    }
  const ranges = [...concordances.values()].map((c) => {
    const linked = pairs.filter((p) => p.concordance === c);
    const original = coverage(c, "original", reports, linked);
    const translation = coverage(c, "translation", reports, linked);
    const review = reviews.get(String(c.id));
    const path = "reviews (" + c.id + ")";
    const open: Fields[] = [],
      resolved: Fields[] = [];
    const seen = new Set<string>();
    const permitted = mayReadQuestions(
      original.scope,
      translation.scope,
      reports,
      path,
      review,
      withheld,
    );
    if (permitted && Array.isArray(review?.questions))
      for (const [i, raw] of review.questions.entries()) {
        const at = path + ".questions[" + i + "]";
        const q = fields(
          raw,
          at,
          ["id", "status", "locator", "reason", "needed"],
          ["original", "translation", "resolution"],
          issues,
        );
        identity(q.id, at, ids, issues);
        if (
          typeof q.status !== "string" ||
          ![
            "unexamined",
            "unreadable",
            "restricted",
            "deferred",
            "disputed",
          ].includes(q.status)
        )
          issues.push(at + ".status: expected an open reason");
        for (const [side, range] of [
          ["original", original],
          ["translation", translation],
        ] as const) {
          const order = q[side];
          const key = side + ":" + JSON.stringify(order);
          if (
            !Number.isSafeInteger(order) ||
            !range.positions.includes(order) ||
            seen.has(key)
          )
            issues.push(
              at +
                "." +
                side +
                ": expected a unique inventory position in this entry",
            );
          seen.add(key);
        }
        const matches = linked.filter(
          (p) =>
            orders(p.original).includes(q.original) ||
            orders(p.translation).includes(q.translation),
        );
        if (!("resolution" in q)) {
          if (matches.length)
            issues.push(at + ": open position already matched");
          open.push(q);
          continue;
        }
        const r = fields(
          q.resolution,
          at + ".resolution",
          ["pair", "ref"],
          [],
          issues,
        );
        const pair = matches.find(
          (p) =>
            p.id === r.pair &&
            orders(p.original).includes(q.original) &&
            orders(p.translation).includes(q.translation),
        );
        if (!pair) {
          withheld.push(
            at + ".resolution: expected a checked pair at both positions",
          );
          open.push({ ...q, resolution: undefined });
        } else resolved.push(q);
      }
    const complete =
      permitted &&
      review?.result === "complete" &&
      !open.length &&
      original.status === "complete" &&
      translation.status === "complete";
    if (review?.result === "complete" && !complete)
      withheld.push(
        path +
          ".result: cannot complete with open boundaries, questions or unchecked parts",
      );
    return {
      concordance: c.id,
      original,
      translation,
      pairs: linked,
      open,
      resolved,
      status: complete ? "complete" : "partial",
    };
  });
  return { issues, withheld, pairs, ranges };
}

type Pair = {
  id: string;
  concordance: Fields;
  original: Side;
  translation: Side;
  comparison: Fields;
  rulesEdition: unknown;
  variant: unknown;
  basis: string;
};

function mayReadQuestions(
  original: string | undefined,
  translation: string | undefined,
  reports: Report[],
  path: string,
  review: Fields | undefined,
  withheld: string[],
) {
  if (!Array.isArray(review?.questions) || !review.questions.length)
    return true;
  const start = withheld.length;
  for (const scope of [original, translation]) {
    const report = reports.find((r) => r.origin === scope);
    if (!report) {
      withheld.push(
        path + ".questions: expected inventories for both printings",
      );
      continue;
    }
    for (const use of alignmentUses) {
      const key = "alignment-" + use;
      if (report.permissions[key].result !== "usable")
        withheld.push(
          path +
            ".questions (" +
            scope +
            "): expected current permission for " +
            key,
        );
    }
  }
  return start === withheld.length;
}

function coverage(
  c: Fields,
  side: "original" | "translation",
  reports: Report[],
  pairs: Pair[],
) {
  const item = c[side + "Item"];
  const report = reports.find(
    (r) =>
      r.copy.copyRef === c[side] &&
      r.copy.issuer === c.issuer &&
      r.copy.language === (side === "original" ? "en" : "de") &&
      r.inventory?.item === item,
  );
  const inventory = report?.inventory;
  const matched = pairs.flatMap((p) => orders(p[side]));
  const unchecked = inventory?.entries
    .slice(2)
    .filter((e) => e.parent !== item || !matched.includes(e.order))
    .map((e) => e.order);
  const status = !inventory
    ? "unknown"
    : inventory.completeness === "complete" &&
        !inventory.recheck &&
        !unchecked?.length &&
        matched.length
      ? "complete"
      : "partial";
  return {
    scope: report?.origin,
    item,
    status,
    unchecked,
    positions:
      inventory?.entries
        .slice(2)
        .filter((e) => e.parent === item)
        .map((e) => e.order) ?? [],
  };
}
