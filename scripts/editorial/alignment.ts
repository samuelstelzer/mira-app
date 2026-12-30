import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import {
  compareDurationPrinting,
  durationCorrections,
} from "./duration-alignment.ts";
import { fields, identity, type Fields } from "./record.ts";
import type { Selection } from "./variants.ts";
import { originalDisputes } from "./original-disputes.ts";

function position({ label, ...part }: Fields) {
  return part;
}

const alignmentUses = ["facts", "locators", "evidence"];

type Inventory = NonNullable<Report["inventory"]>;

function footnoteEvidence(inventory: Inventory, note: Fields) {
  const cells: Fields[] = [];
  for (const [index, row] of inventory.entries.entries()) {
    if (
      row.parent !== note.parent ||
      row.kind !== "row" ||
      (note.qualifies !== "all" && note.qualifies !== row.cell)
    )
      continue;
    if (!checkedPosition(inventory, index)) return;
    const qualifiers: Fields[] = [];
    for (const [i, part] of inventory.entries.entries()) {
      if (
        part.parent !== row.parent ||
        (part.kind !== "unit" &&
          part.kind !== "condition" &&
          part.kind !== "caption") ||
        (part.qualifies !== "all" && part.qualifies !== row.cell)
      )
        continue;
      if (!checkedPosition(inventory, i)) return;
      qualifiers.push(position(part));
    }
    cells.push({ ...position(row), qualifiers });
  }
  return cells;
}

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
    const part = fields(
      raw,
      path,
      ["role", "observation"],
      ["order", "parent"],
      issues,
    );
    const parent = "parent" in part ? part.parent : inventory.item;
    const index = inventory.entries.findIndex(
      (e) =>
        e.parent === parent &&
        e.order === part.order &&
        (single
          ? e.kind === "paragraph"
          : e.kind !== "chapter" && e.kind !== "spell"),
    );
    const owner = inventory.entries.findIndex(
      (e) =>
        e.id === parent && e.kind === "table" && e.parent === inventory.item,
    );
    if (
      !checkedPosition(inventory, index) ||
      (parent !== inventory.item && !checkedPosition(inventory, owner))
    ) {
      withheld.push(
        path +
          " (" +
          origin +
          ").order: expected a checked paragraph, example or table part within known boundaries",
      );
      continue;
    }
    const entry = inventory.entries[index];
    const qualifiedCells =
      entry.kind === "footnote"
        ? footnoteEvidence(inventory, entry)
        : undefined;
    if (entry.kind === "footnote" && !qualifiedCells?.length) {
      withheld.push(
        path +
          " (" +
          origin +
          ").qualifies: expected a checked qualified cell with its caption, unit and conditions",
      );
      continue;
    }
    if (previous >= index)
      issues.push(path + ".order: expected distinct parts in inventory order");
    previous = index;
    checked.push({
      ...position(entry),
      qualifiedCells,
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

function appliesToPassage(report: Report, id: string, parts: Fields[]) {
  const links = report.excerpts.filter((p) => p.correction === id);
  if (!links.length) return true;
  return links.some(({ entry }) => {
    if (!entry || entry.kind === "spell") return true;
    const target = report.inventory?.entries.find(
      (e) =>
        e.parent === entry.parent &&
        e.order === entry.order &&
        e.kind === entry.kind,
    );
    if (!target) return true;
    return parts.some(
      (p) =>
        (p.parent === target.parent && p.order === target.order) ||
        (target.kind === "table" && p.parent === target.id),
    );
  });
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
    errata: errata.filter(({ id }) =>
      appliesToPassage(report, id, positions.parts ?? [positions.paragraph]),
    ),
    rights,
    rulesEdition: sourceDetails.rulesEdition,
  };
}

type Side = NonNullable<ReturnType<typeof passage>>;

export function orders(side: Side) {
  return side.parts
    ? side.parts.map((p) => partOrder(p, side.item.id))
    : [side.paragraph.order];
}

function partOrder(part: Fields, item: unknown) {
  return part.parent === item ? part.order : part.parent + "/" + part.order;
}

type Fidelity = "agrees" | "differs" | "uncertain";

function isFidelity(value: unknown): value is Fidelity {
  return value === "agrees" || value === "differs" || value === "uncertain";
}

function checkInterpretation(comparison: Fields, at: string, issues: string[]) {
  const { fidelity, interpretation } = comparison;
  if (!isFidelity(fidelity)) {
    issues.push(at + ".fidelity: expected agrees, differs or uncertain");
    return;
  }
  const path = at + ".interpretation";
  if (fidelity !== "uncertain") {
    if ("interpretation" in comparison)
      issues.push(path + ": competing readings require uncertain fidelity");
    return;
  }
  const { original, readings } = fields(
    interpretation,
    path,
    ["question", "needed"],
    ["original", "readings"],
    issues,
  );
  const required = ["meaning", "evidence"];
  fields(original, path + ".original", required, [], issues);
  if (!Array.isArray(readings) || readings.length < 2) {
    issues.push(path + ".readings: expected competing readings");
    return;
  }
  const meanings = new Set<string>();
  for (const [i, raw] of readings.entries()) {
    const location = path + ".readings[" + i + "]";
    const { meaning } = fields(raw, location, required, [], issues);
    if (typeof meaning !== "string") continue;
    if (meanings.has(meaning.trim()))
      issues.push(location + ".meaning: repeated reading");
    meanings.add(meaning.trim());
  }
}

export function checkAlignment(
  value: unknown,
  reports: Report[],
  variants: Selection[],
  recordedAssignments: ReadonlyMap<string, string>,
) {
  const issues: string[] = [];
  const withheld: string[] = [];
  if (value === undefined) return { issues, withheld, pairs: [], ranges: [] };
  const saved = fields(
    value,
    "alignment",
    [],
    [
      "concordances",
      "pairs",
      "absences",
      "reviews",
      "durationCorrections",
      "disputes",
    ],
    issues,
  );
  const ids = new Map<string, string>();
  const corrections = durationCorrections(
    saved.durationCorrections,
    reports,
    withheld,
  );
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
  const disputes = originalDisputes(
    saved.disputes,
    concordances,
    reports,
    recordedAssignments,
    ids,
    issues,
    withheld,
  );
  const confirmed: Pair[] = [];
  const seen = new Map<string, { id: string; absent: boolean }>();
  const conflicts = new Set<string>();
  if ("absences" in saved && !Array.isArray(saved.absences))
    issues.push("absences: expected a list");
  const claims = [
    ...saved.pairs.map((raw, i) => ({
      raw,
      path: "pairs[" + i + "]",
      absent: false,
    })),
    ...(Array.isArray(saved.absences) ? saved.absences : []).map((raw, i) => ({
      raw,
      path: "absences[" + i + "]",
      absent: true,
    })),
  ];
  for (const { raw, path, absent } of claims) {
    const start = issues.length;
    const claim = fields(
      raw,
      path,
      absent
        ? ["id", "concordance", "basis", "missingFrom"]
        : ["id", "concordance", "basis"],
      absent
        ? ["original", "translation", "comparison"]
        : ["original", "translation", "comparison", "duration"],
      issues,
    );
    const id = identity(claim.id, path, ids, issues);
    const at = path + " (" + id + ")";
    const { missingFrom } = claim;
    if (absent && missingFrom !== "original" && missingFrom !== "translation") {
      issues.push(at + ".missingFrom: expected original or translation");
      continue;
    }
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
      absent
        ? ["ref", "checked", "relocations", "reason"]
        : ["ref", "correspondence", "checked", "fidelity", "reason"],
      absent ? [] : ["units", "interpretation"],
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
    if (!absent) checkInterpretation(comparison, at + ".comparison", issues);
    if (!original || !translation || issues.length !== start) continue;

    const before = withheld.length;
    const source = reports.find((r) => r.origin === original.origin);
    if (!source) continue;
    const duration = absent
      ? undefined
      : compareDurationPrinting(
          claim.duration,
          corrections,
          source,
          original.parts ?? [],
          translation.parts ?? [],
          translation.copy.copyRef,
          comparison,
          at + ".duration",
          withheld,
        );
    if (withheld.length !== before) continue;

    const { rulesEdition } = original;
    if (
      translation.originalScope !== original.origin ||
      translation.rulesEdition !== rulesEdition
    )
      issues.push(
        at + ".translation: expected this original and rules edition",
      );
    const sides = { original, translation };
    if (missingFrom === "original" || missingFrom === "translation") {
      const searched = sides[missingFrom];
      const inventory = reports.find(
        (r) => r.origin === searched.origin,
      )?.inventory;
      if (
        inventory?.completeness !== "complete" ||
        orders(searched).length !== inventory.entries.length - 2
      ) {
        withheld.push(
          at +
            "." +
            missingFrom +
            ": expected the entire checked entry including both boundaries and possible relocations",
        );
        continue;
      }
    }
    for (const name of ["original", "translation"] as const) {
      if (name === missingFrom) continue;
      const side = sides[name];
      for (const order of orders(side)) {
        const key = JSON.stringify([
          original.origin,
          translation.origin,
          side.origin,
          order,
        ]);
        const previous = seen.get(key);
        if (previous && previous.absent !== absent) {
          conflicts.add(previous.id);
          conflicts.add(id);
          withheld.push(
            at +
              ": contradictory absence and match at " +
              side.origin +
              " order " +
              order +
              " with " +
              previous.id,
          );
        } else if (previous)
          issues.push(
            at + ": duplicate link at " + side.origin + " order " + order,
          );
        else seen.set(key, { id, absent });
      }
    }
    const disputed = disputes.filter(
      (d) =>
        // A searched German range is no claim about the original of each part.
        missingFrom !== "translation" &&
        d.translation.origin === translation.origin &&
        orders(translation).includes(d.question.translation),
    );
    if (
      disputed.some(
        ({ concordance: cited, permitted, resolution, publisherRefs }) =>
          absent ||
          !permitted ||
          cited !== concordance ||
          !resolution ||
          resolution.pair !== id ||
          resolution.scope !== original.origin ||
          !orders(original).includes(resolution.order) ||
          publisherRefs.has(String(comparison.ref).trim()),
      )
    ) {
      withheld.push(
        at +
          ": disputed original requires a corrected concordance and separate review",
      );
      continue;
    }
    const evidence = {
      id,
      concordance,
      disputes: disputed.length
        ? disputed.map((d) => ({ ...d.question, resolution: d.resolution }))
        : undefined,
      original,
      translation,
      comparison,
      missingFrom,
      duration,
    };
    const originalVariant = recordedAssignments.get(original.origin);
    const translationVariant = recordedAssignments.get(translation.origin);
    if (
      originalVariant &&
      translationVariant &&
      originalVariant !== translationVariant
    ) {
      withheld.push(at + ": incompatible assigned variants");
      continue;
    }
    const basis = digest({
      ...evidence,
      originalVariant,
      translationVariant,
      candidateEvidence: disputed.length
        ? disputed.map((d) => d.candidateEvidence)
        : undefined,
    });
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
    if (issues.length === start)
      confirmed.push({
        ...evidence,
        // The entry lookup also shows the printing's notices for context.
        // Only applicable notices above are dependencies of the comparison.
        original: original.paragraph
          ? { ...original, errata: source.errata }
          : original,
        rulesEdition,
        variant: en && de ? en.variant.id : undefined,
        basis,
      });
  }
  const pairs = confirmed.filter((p) => !p.missingFrom && !conflicts.has(p.id));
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
    const findings = confirmed.filter(
      (p) => p.concordance === c && p.missingFrom && !conflicts.has(p.id),
    );
    const original = entryRange(c, "original", reports);
    const translation = entryRange(c, "translation", reports);
    const review = reviews.get(String(c.id));
    const path = "reviews (" + c.id + ")";
    const open: Fields[] = [],
      resolved: Fields[] = [];
    let searchOpen = false;
    for (const dispute of disputes) {
      if (dispute.concordance !== c) continue;
      const { question, resolution, permitted } = dispute;
      if (
        permitted &&
        resolution &&
        linked.some(
          (p) =>
            p.id === resolution.pair &&
            orders(p.translation).includes(question.translation),
        )
      ) {
        resolved.push({ ...question, resolution });
        continue;
      }
      if (resolution)
        withheld.push(
          "disputes (" +
            question.id +
            ").resolution: expected a rechecked pair at both positions",
        );
      searchOpen = true;
      if (permitted) open.push(question);
    }
    const unresolved = new Set<Pair>();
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
          if (!range.positions.includes(order) || seen.has(key))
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
          searchOpen = true;
          open.push(q);
          continue;
        }
        const r = fields(
          q.resolution,
          at + ".resolution",
          ["ref"],
          ["pair", "absences"],
          issues,
        );
        if ("absences" in r) {
          // A stale two-way resolution reopens the question, but either
          // independently checked search can still stand on its own.
          const refs = r.absences;
          const checked =
            Array.isArray(refs) && refs.length === 2 && !("pair" in r)
              ? (["original", "translation"] as const).filter((side) =>
                  findings.some(
                    (f) =>
                      refs.includes(f.id) &&
                      f.missingFrom !== side &&
                      orders(f[side]).includes(q[side]),
                  ),
                )
              : [];
          if (checked.length !== 2) {
            if (!checked.length) searchOpen = true;
            for (const side of ["original", "translation"] as const) {
              if (checked.includes(side)) continue;
              for (const finding of findings) {
                if (
                  finding.missingFrom !== side &&
                  orders(finding[side]).includes(q[side])
                )
                  unresolved.add(finding);
              }
            }
            withheld.push(
              at + ".resolution: expected a checked absence for each position",
            );
            open.push({ ...q, resolution: undefined });
          } else resolved.push(q);
          continue;
        }
        const pair = matches.find(
          (p) =>
            p.id === r.pair &&
            orders(p.original).includes(q.original) &&
            orders(p.translation).includes(q.translation),
        );
        if (!pair) {
          searchOpen = true;
          withheld.push(
            at + ".resolution: expected a checked pair at both positions",
          );
          open.push({ ...q, resolution: undefined });
        } else resolved.push(q);
      }
    const absences = findings.filter((finding) => {
      if (permitted && !searchOpen && !unresolved.has(finding)) return true;
      withheld.push(
        path +
          " (" +
          finding.id +
          "): cannot confirm absence with open questions",
      );
      return false;
    });
    const reviewed = [...linked, ...absences];
    const en = coverage(original, "original", reviewed);
    const de = coverage(translation, "translation", reviewed);
    const complete =
      permitted &&
      review?.result === "complete" &&
      !searchOpen &&
      !open.length &&
      en.status === "complete" &&
      de.status === "complete";
    if (review?.result === "complete" && !complete)
      withheld.push(
        path +
          ".result: cannot complete with open boundaries, questions or unchecked parts",
      );
    return {
      concordance: c.id,
      original: en,
      translation: de,
      pairs: linked,
      absences,
      open,
      resolved,
      status: complete ? "complete" : "partial",
    };
  });
  return { issues, withheld, pairs, ranges };
}

type Pair = {
  missingFrom?: unknown;
  id: string;
  concordance: Fields;
  original: Side;
  translation: Side;
  comparison: Fields;
  duration?: ReturnType<typeof compareDurationPrinting>;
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

function entryRange(
  c: Fields,
  side: "original" | "translation",
  reports: Report[],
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
  return {
    scope: report?.origin,
    item,
    inventory,
    positions: inventory?.entries.slice(2).map((e) => partOrder(e, item)) ?? [],
  };
}

function coverage(
  { inventory, ...range }: ReturnType<typeof entryRange>,
  side: "original" | "translation",
  pairs: Pair[],
) {
  const matched = pairs.flatMap((p) =>
    p.missingFrom === side ? [] : orders(p[side]),
  );
  const unchecked = inventory
    ? range.positions.filter((order) => !matched.includes(order))
    : undefined;
  const status = !inventory
    ? "unknown"
    : inventory.completeness === "complete" &&
        !inventory.recheck &&
        !unchecked?.length &&
        matched.length
      ? "complete"
      : "partial";
  return { ...range, status, unchecked };
}
