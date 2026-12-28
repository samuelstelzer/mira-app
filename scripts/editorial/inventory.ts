import { fields, identity, isIdentifier, type Fields } from "./record.ts";
import type { Decision } from "./permissions.ts";
import { compareInventory } from "./inventory-comparison.ts";

const copyFields = ["publication", "version", "language", "revision"];

const owners = new Map([
  ["chapter", []],
  ["spell", ["chapter"]],
  ["rule", ["chapter"]],
  ["paragraph", ["spell", "rule"]],
  ["scaling", ["spell"]],
  ["table", ["spell", "rule", "chapter"]],
  ["example", ["chapter", "spell", "rule"]],
  ["explanation", ["chapter", "spell", "rule"]],
  ["mention", ["spell", "rule", "paragraph"]],
  ["row", ["table"]],
  ["caption", ["table"]],
  ["unit", ["table"]],
  ["condition", ["table"]],
  ["footnote", ["table"]],
]);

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
  const kind = typeof record.kind === "string" ? record.kind : "";
  if (!owners.has(kind)) findings.push(path + ".kind: unknown inventory part");
  const named = ["chapter", "spell", "rule", "table"].includes(kind);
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

type Entry = ReturnType<typeof readEntry>;

function checkLinks(
  entry: Entry,
  named: Map<string, Entry>,
  cells: Set<string>,
  findings: string[],
) {
  const { path, kind, record, parent, range } = entry;
  const owner = named.get(parent);
  if (parent) {
    const allowed = owners.get(kind);
    if (!owner)
      findings.push(
        path + ".parent: unknown owner in this edition and language",
      );
    else if (allowed && !allowed.includes(owner.kind))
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
      named.get(record.target)?.kind !== "rule"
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
      (target !== "all" && !cells.has(parent + "/" + target))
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
  let previous: Entry | undefined;
  for (const entry of siblings) {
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
  values: unknown[],
  path: string,
  scope: Fields,
  bounds: ReturnType<typeof pageRange>,
  findings: string[],
) {
  const previousFindings = findings.length;
  const ids = new Map<string, string>();
  const entries = values.map((value, i) =>
    readEntry(value, path + "[" + i + "]", ids, findings),
  );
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
  for (const entry of entries) checkLinks(entry, named, cells, findings);
  for (const siblings of children.values()) orderSiblings(siblings, findings);
  if (findings.length !== previousFindings) return;
  const result: Fields[] = [];
  function append(parent: string) {
    for (const entry of children.get(parent) ?? []) {
      result.push(entry.record);
      if (entry.id) append(entry.id);
    }
  }
  append("");
  return result;
}

export function inventoryFor(
  source: Fields,
  path: string,
  decision: Decision,
  findings: string[],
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
    ["entries", "comparison"],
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
  const entries = orderedEntries(
    inventory.entries,
    at + ".entries",
    scope,
    bounds,
    findings,
  );
  if (!entries) return {};
  const { comparison, ...facts } = inventory;
  const review = compareInventory(
    comparison,
    at + ".comparison",
    source,
    scope,
    entries,
    findings,
  );
  const endOpen =
    review.completeness === "open" &&
    review.comparison?.gaps.some((gap) => gap.part === "end");
  for (const [index, entry] of inventory.entries.entries()) {
    if (
      entry?.kind === "spell" &&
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
  if (decision.result !== "usable")
    return { inventoryBlocker: "inventory decision " + decision.result };
  if (inventory.decision !== decision.id)
    return {
      inventoryBlocker:
        "inventory decision does not match the current assessment",
    };
  return { inventory: { ...facts, ...review, entries } };
}
