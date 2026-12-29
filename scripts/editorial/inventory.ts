import { fields, identity, isIdentifier, type Fields } from "./record.ts";
import type { Decision } from "./permissions.ts";
import { compareInventory } from "./inventory-comparison.ts";
import {
  extendInventory,
  sameChapter,
  type BoundedScope,
} from "./inventory-extension.ts";

const copyFields = ["publication", "version", "language", "revision"];

const owners = {
  chapter: [],
  spell: ["chapter"],
  equipment: ["chapter"],
  rule: ["chapter"],
  paragraph: ["spell", "rule"],
  scaling: ["spell"],
  table: ["spell", "equipment", "rule", "chapter"],
  example: ["chapter", "spell", "rule"],
  explanation: ["chapter", "spell", "rule"],
  mention: ["spell", "rule", "paragraph"],
  row: ["table"],
  caption: ["table"],
  unit: ["table"],
  condition: ["table"],
  footnote: ["table"],
} as const;

export type InventoryPart = Fields & { kind: keyof typeof owners };

export function hasInventoryKind(record: Fields): record is InventoryPart {
  return typeof record.kind === "string" && Object.hasOwn(owners, record.kind);
}

function pageNumber(value: unknown, path: string, findings: string[]) {
  if (
    typeof value === "string" &&
    /^[1-9][0-9]*$/.test(value) &&
    Number.isSafeInteger(Number(value))
  )
    return Number(value);
  findings.push(path + ": expected a positive page number");
  return 0;
}

function pageRange(record: Fields, path: string, findings: string[]) {
  const page =
    "page" in record
      ? pageNumber(record.page, path + ".page", findings)
      : undefined;
  const last =
    "pageTo" in record
      ? pageNumber(record.pageTo, path + ".pageTo", findings)
      : page;
  if (last !== undefined && (page === undefined || last < page))
    findings.push(path + ".pageTo: invalid page range");
  return page !== undefined && last !== undefined ? { page, last } : undefined;
}

function readEntry(
  value: unknown,
  path: string,
  ids: Map<string, string>,
  findings: string[],
) {
  const record = fields(
    value,
    path,
    ["kind", "locator"],
    [
      "id",
      "label",
      "order",
      "parent",
      "page",
      "pageTo",
      "anchor",
      "endBefore",
      "cell",
      "qualifies",
      "target",
    ],
    findings,
  );
  if (!hasInventoryKind(record)) {
    findings.push(path + ".kind: unknown inventory part");
    return;
  }
  const { kind } = record;
  const named = ["chapter", "spell", "equipment", "rule", "table"].includes(
    kind,
  );
  const id =
    named || "id" in record
      ? identity(record.id, path, ids, findings)
      : undefined;
  const parent = typeof record.parent === "string" ? record.parent : "";
  if (kind === "chapter" ? "parent" in record : !parent)
    findings.push(path + ".parent: only chapters have no parent");
  const order = typeof record.order === "number" ? record.order : 0;
  if (!Number.isSafeInteger(order) || order < 1)
    findings.push(path + ".order: expected a positive integer");
  for (const key of ["label", "anchor", "endBefore"]) {
    if (key in record) {
      const text = record[key];
      if (typeof text !== "string" || !text.trim())
        findings.push(path + "." + key + ": expected non-empty text");
    }
  }
  const range = pageRange(record, path, findings);
  const anchored = "anchor" in record;
  if (kind !== "chapter" && (range !== undefined) === anchored)
    findings.push(path + ".locator: specify a page or an unpaginated anchor");
  return { path, record, kind, id, order, parent, range };
}

type Entry = NonNullable<ReturnType<typeof readEntry>>;

function checkLinks(
  entry: Entry,
  named: Map<string, Entry>,
  cells: Set<string>,
  deferredOwners: Set<string>,
  findings: string[],
) {
  const { path, kind, record, parent, range } = entry;
  const owner = named.get(parent);
  if (parent) {
    const allowed: readonly InventoryPart["kind"][] = owners[kind];
    if (!owner && !deferredOwners.has(parent))
      findings.push(
        path + ".parent: unknown owner in this edition and language",
      );
    else if (owner && !allowed.includes(owner.kind))
      findings.push(path + ".parent: expected " + allowed.join(" or "));
    if (
      owner?.range &&
      (!range || range.page < owner.range.page || range.last > owner.range.last)
    )
      findings.push(path + ".page: outside parent range");
    const visited = new Set<Entry>();
    let ancestor = owner;
    while (ancestor) {
      if (ancestor === entry) {
        findings.push(path + ".parent: cycle in inventory");
        break;
      }
      if (visited.has(ancestor)) break;
      visited.add(ancestor);
      ancestor = named.get(ancestor.parent);
    }
  }
  if (kind === "mention" || "target" in record) {
    if (
      kind !== "mention" ||
      typeof record.target !== "string" ||
      (named.has(record.target)
        ? named.get(record.target)?.kind !== "rule"
        : !deferredOwners.has(record.target))
    )
      findings.push(
        path + ".target: expected a mention of a rule in this inventory",
      );
  }
  const qualifier = ["caption", "unit", "condition", "footnote"].includes(kind);
  if (qualifier || "qualifies" in record) {
    const target = record.qualifies;
    if (
      !qualifier ||
      typeof target !== "string" ||
      (target !== "all" &&
        (!/^r[1-9]\d*c[1-9]\d*$/.test(target) ||
          (!deferredOwners.has(parent) && !cells.has(parent + "/" + target))))
    )
      findings.push(
        path + ".qualifies: expected all or a recorded cell of this table",
      );
  }
}

function checkScope(
  entry: Entry,
  scope: Fields,
  bounds: ReturnType<typeof pageRange>,
  findings: string[],
) {
  const { kind, path, parent, id, range } = entry;
  if (kind === "chapter" && id !== scope.chapter)
    findings.push(path + ".id: chapter outside assessed scope");
  if (
    parent === scope.chapter &&
    scope.item !== scope.chapter &&
    id !== scope.item
  )
    findings.push(path + ".id: item outside assessed scope");
  if (range) {
    if (!bounds || range.page < bounds.page || range.last > bounds.last)
      findings.push(path + ".page: outside assessed scope");
  } else if (bounds && kind !== "chapter")
    findings.push(path + ".page: missing page in paginated scope");
}

function orderSiblings(siblings: Entry[], findings: string[]) {
  siblings.sort((a, b) => a.order - b.order);
  const locations = new Map<string, string>();
  let previous: Entry | undefined;
  for (const entry of siblings) {
    if (entry.id) {
      const { kind, page, anchor, locator } = entry.record;
      const location = JSON.stringify([kind, page, anchor, locator]);
      const earlier = locations.get(location);
      if (earlier)
        findings.push(
          entry.path + ".locator: duplicate location of " + earlier,
        );
      locations.set(location, entry.path);
    }
    if (previous?.order === entry.order)
      findings.push(
        entry.path + ".order: duplicate of " + previous.path + ".order",
      );
    if (
      previous?.range &&
      entry.range &&
      entry.range.page < previous.range.last
    )
      findings.push(
        entry.path + ".order: page precedes the end of " + previous.path,
      );
    previous = entry;
  }
}

function orderedEntries(
  entries: Entry[],
  scope: Fields,
  bounds: ReturnType<typeof pageRange>,
  deferredOwners: Set<string>,
  findings: string[],
  previousFindings: number,
) {
  const named = new Map<string, Entry>();
  const children = new Map<string, Entry[]>();
  const cells = new Set<string>();
  for (const entry of entries) {
    const { id, parent, kind, record, path } = entry;
    if (id) named.set(id, entry);
    const siblings = children.get(parent) ?? [];
    siblings.push(entry);
    children.set(parent, siblings);
    checkScope(entry, scope, bounds, findings);
    if (kind === "row" || "cell" in record) {
      const cell = record.cell;
      if (
        kind !== "row" ||
        typeof cell !== "string" ||
        !/^r[1-9]\d*c[1-9]\d*$/.test(cell)
      )
        findings.push(path + ".cell: expected a row and column coordinate");
      else if (cells.has(parent + "/" + cell))
        findings.push(path + ".cell: duplicate table cell");
      else cells.add(parent + "/" + cell);
    }
  }
  for (const entry of entries)
    checkLinks(entry, named, cells, deferredOwners, findings);
  for (const siblings of children.values()) orderSiblings(siblings, findings);
  if (findings.length !== previousFindings) return;
  const result: InventoryPart[] = [];
  function append(parent: string) {
    for (const entry of children.get(parent) ?? []) {
      result.push(entry.record);
      if (entry.id) append(entry.id);
    }
  }
  append("");
  return result;
}

type Recheck = {
  chapterScope: string;
  item: unknown;
  conflicts: { position: number; proposed: string; changed: string[] }[];
};

function inventoryFor(
  source: Fields,
  path: string,
  decision: Decision,
  findings: string[],
  scopes: Map<string, BoundedScope>,
) {
  if (source.inventoryScope === undefined && source.inventory === undefined)
    return {};
  const scopePath = path + ".inventoryScope";
  const scope = fields(
    source.inventoryScope,
    scopePath,
    ["chapter", "item"],
    ["page", "pageTo"],
    findings,
  );
  for (const key of ["chapter", "item"]) {
    if (!isIdentifier(scope[key]))
      findings.push(
        scopePath + "." + key + ": expected a lowercase identifier",
      );
  }
  const bounds = pageRange(scope, scopePath, findings);
  if (source.inventory === undefined) return {};
  const at = path + ".inventory";
  const inventory = fields(
    source.inventory,
    at,
    ["appliesTo", "decision", ...copyFields],
    ["entries", "comparison", "includes"],
    findings,
  );
  if (inventory.appliesTo !== source.id)
    findings.push(at + ".appliesTo: expected this original and scope");
  for (const key of copyFields) {
    if (inventory[key] !== source[key])
      findings.push(at + "." + key + ": does not match the assessed copy");
  }
  if (!Array.isArray(inventory.entries) || !inventory.entries.length) {
    findings.push(at + ".entries: expected at least one entry");
    return {};
  }
  const before = findings.length;
  const ids = new Map<string, string>();
  const requested = inventory.entries
    .map((value, i) =>
      readEntry(value, at + ".entries[" + i + "]", ids, findings),
    )
    .filter((entry) => entry !== undefined);
  const extension = extendInventory(
    inventory.includes,
    source,
    scope,
    requested,
    scopes,
    at,
    findings,
  );
  if (!extension) return {};
  for (const entry of requested) {
    if (!extension.entries.includes(entry))
      checkScope(entry, scope, bounds, findings);
  }
  const combined = [...extension.entries];
  const mergedIds = new Map<string, string>();
  for (const entry of combined)
    if (entry.id) mergedIds.set(entry.id, entry.path);
  for (const item of extension.items) {
    for (const part of item.parts) {
      const entry = readEntry(part, item.path, mergedIds, findings);
      if (entry) combined.push(entry);
    }
  }
  const entries = orderedEntries(
    combined,
    scope,
    bounds,
    extension.deferredOwners,
    findings,
    before,
  );
  if (!entries) return {};
  const { comparison, includes, ...facts } = inventory;
  const retained = extension.items.map(({ scope, item, ref, parts }) => ({
    scope,
    item,
    ref,
    examined: parts.map((part) => entries.findIndex((e) => e === part)),
  }));
  const examined = retained.flatMap((r) => r.examined);
  const conflicts = extension.conflicts.map(({ part, ...issue }) => ({
    ...issue,
    position: entries.findIndex((e) => e === part),
  }));
  const review = compareInventory(
    comparison,
    at + ".comparison",
    source,
    scope,
    extension.unavailable ? undefined : entries,
    findings,
    examined,
  );
  if (review.completeness === "complete" && conflicts.length)
    findings.push(at + ".comparison.result: unresolved inventory conflict");
  if (review.completeness === "complete" && scope.chapter === scope.item) {
    for (const [id, saved] of scopes) {
      if (
        sameChapter(saved, source, scope) &&
        (!Array.isArray(includes) || !includes.includes(id))
      ) {
        findings.push(at + ".includes: missing bounded item of this chapter");
        break;
      }
    }
  }
  const endOpen =
    review.completeness === "open" &&
    review.comparison?.gaps.some((gap) => gap.part === "end");
  for (const [index, entry] of inventory.entries.entries()) {
    if (
      (entry?.kind === "spell" || entry?.kind === "equipment") &&
      entry.endBefore === undefined &&
      !(endOpen && entry.id === scope.item)
    )
      findings.push(
        at +
          ".entries[" +
          index +
          "].endBefore: expected a boundary or an explicit end gap",
      );
  }
  if (extension.unavailable) {
    return {
      inventoryBlocker: "included inventory unavailable or incomplete",
      conflicts:
        decision.result === "usable" && inventory.decision === decision.id
          ? extension.conflicts
          : [],
    };
  }
  if (decision.result !== "usable")
    return { inventoryBlocker: "inventory decision " + decision.result };
  if (inventory.decision !== decision.id)
    return {
      inventoryBlocker:
        "inventory decision does not match the current assessment",
    };
  const unexamined =
    review.comparison?.unexamined ??
    entries.flatMap((_, i) => (examined.includes(i) ? [] : [i]));
  return {
    conflicts: extension.conflicts,
    inventory: {
      ...facts,
      ...review,
      entries,
      recheck: undefined as Recheck | undefined,
      ...(includes !== undefined && {
        extension: { retained, unexamined, conflicts },
      }),
    },
  };
}

type Assessment = {
  source: Fields;
  path: string;
  report: { origin: string; permissions: { inventory: Decision } };
};
type InventoryResult = Omit<ReturnType<typeof inventoryFor>, "conflicts">;

function checkIdentities(
  assessments: Assessment[],
  results: InventoryResult[],
  findings: string[],
) {
  const identities = new Map<string, string>();
  for (const [index, { inventory }] of results.entries()) {
    if (!inventory) continue;
    const { source, path } = assessments[index];
    const { issuer, publication, version, language } = source;
    const retained = new Set(
      inventory.extension?.retained.flatMap((item) => item.examined),
    );
    const input = (source.inventory as { entries: unknown[] }).entries;
    for (const [i, entry] of inventory.entries.entries()) {
      // An item references its containing chapter. Only the chapter scope defines it.
      if (
        !entry.id ||
        retained.has(i) ||
        (entry.kind === "chapter" && entry.id !== inventory.item)
      )
        continue;
      const key = JSON.stringify([
        issuer,
        publication,
        version,
        language,
        entry.id,
      ]);
      const location =
        path + ".inventory.entries[" + input.indexOf(entry) + "].id";
      const previous = identities.get(key);
      if (previous)
        findings.push(location + ": duplicate identity from " + previous);
      else identities.set(key, location);
    }
  }
}

export function inventoriesFor(assessments: Assessment[], findings: string[]) {
  const scopes = new Map<string, BoundedScope>();
  const results: InventoryResult[] = [];
  const chapters: number[] = [];
  const byScope = new Map<string, InventoryResult>();
  function read(index: number) {
    const { source, path, report } = assessments[index];
    const { conflicts = [], ...result } = inventoryFor(
      source,
      path,
      report.permissions.inventory,
      findings,
      scopes,
    );
    results[index] = result;
    return conflicts;
  }

  // Resolve the bounded items first, independent of file order.
  for (const [i, { source, report }] of assessments.entries()) {
    const scope = source.inventoryScope as Fields | undefined;
    if (scope && scope.item === scope.chapter) {
      chapters.push(i);
      continue;
    }
    read(i);
    const result = results[i];
    byScope.set(report.origin, result);
    const { inventory } = result;
    scopes.set(report.origin, {
      source,
      chapter: scope?.chapter,
      reviewed:
        inventory?.completeness === "complete"
          ? {
              scope: report.origin,
              item: inventory.item,
              ref: inventory.comparison?.ref,
              chapter: inventory.entries[0],
              parts: inventory.entries.slice(1),
            }
          : undefined,
    });
  }
  for (const index of chapters) {
    for (const { scope, item, part, proposed, changed } of read(index)) {
      const original = byScope.get(scope)?.inventory;
      if (!original) continue;
      original.completeness = "open";
      original.recheck ??= {
        chapterScope: assessments[index].report.origin,
        item,
        conflicts: [],
      };
      original.recheck.conflicts.push({
        position: original.entries.findIndex((e) => e === part),
        proposed,
        changed,
      });
    }
  }
  checkIdentities(assessments, results, findings);
  return results;
}
