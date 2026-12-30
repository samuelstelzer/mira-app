import { digest } from "./evidence-digest.ts";
import type { PropertyContext } from "./properties.ts";
import { fields, type Fields } from "./record.ts";

type WeightUnit = "lb" | { status: "unknown"; reason: string; needed: string };

function weightUnit(
  raw: unknown,
  path: string,
  issues: string[],
): WeightUnit | undefined {
  if (raw === "lb") return raw;
  const start = issues.length;
  const { status, reason, needed } = fields(
    raw,
    path,
    ["status", "reason", "needed"],
    [],
    issues,
  );
  if (status !== "unknown")
    issues.push(path + ": expected lb or a documented unknown unit");
  if (
    issues.length === start &&
    status === "unknown" &&
    typeof reason === "string" &&
    typeof needed === "string"
  )
    return { status, reason, needed };
}

function quantityBasis(raw: unknown, path: string, issues: string[]) {
  const start = issues.length;
  const quantity = fields(raw, path, ["kind"], ["count"], issues);
  if (issues.length !== start) return;
  const { kind, count } = quantity;
  if (kind === "item" && !("count" in quantity)) return quantity;
  if (
    (kind === "set" || kind === "quantity") &&
    typeof count === "number" &&
    Number.isSafeInteger(count) &&
    count > 0
  )
    return quantity;
  issues.push(
    path + ": expected one item or a set or quantity with a positive count",
  );
}

export function reviewWeight(
  record: Fields,
  { selection, source, inventory, original }: PropertyContext,
  path: string,
  issues: string[],
) {
  const { variant, occurrence, cell } = record;
  const { origin, copy } = source;
  const permission = source.permissions.weight;
  const positions = inventory.entries.map(({ label, ...entry }) => entry);
  const table = positions.find(
    (e) =>
      e.kind === "table" &&
      e.parent === inventory.item &&
      e.id === record.table,
  );
  if (
    !table ||
    permission.terms?.table !== table.id ||
    permission.terms?.cell !== cell
  ) {
    issues.push(path + ".cell: expected the assessed weight table and cell");
    return;
  }
  const parts = positions.filter((e) => e.parent === table.id);
  const [row, next] = parts.filter((e) => e.kind === "row");
  if (!row || row.cell !== cell) {
    issues.push(path + ".cell: expected the assigned first row");
    return;
  }
  const at = path + " (p. " + row.page + ", " + table.id + "/" + cell + ")";
  function attached(kind: string) {
    const matches = parts.filter(
      (e) => e.kind === kind && (e.qualifies === "all" || e.qualifies === cell),
    );
    return matches.length === 1 ? matches[0] : undefined;
  }
  const heading = attached("caption");
  const unitHeading = attached("unit");
  const quantityHeading = attached("condition");
  if (
    !heading ||
    !unitHeading ||
    !quantityHeading ||
    quantityHeading.qualifies !== cell
  ) {
    issues.push(
      at + ": expected attached headings for weight, unit and row quantity",
    );
    return;
  }
  const quantity = quantityBasis(record.quantity, at + ".quantity", issues);
  const unit = weightUnit(record.unit, at + ".unit", issues);
  if (!quantity || !unit) return;
  const evidence = {
    origin,
    copy,
    permission,
    corrections: original.comparison.corrections,
    table,
    row,
    heading,
    unit: unitHeading,
    quantity: quantityHeading,
  };
  const shared = {
    original: selection.originalBasis,
    evidence,
    quantity,
    unit,
  };
  function configuration(key: "withoutCase" | "withCase") {
    const where = at + "." + key;
    const start = issues.length;
    const cased = key === "withCase";
    const { ref, basis, amount, noteOrder } = fields(
      record[key],
      where,
      ["ref", "basis"],
      cased ? ["amount", "noteOrder"] : ["amount"],
      issues,
    );
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0)
      issues.push(where + ".amount: expected a positive weight");
    const note = cased ? attached("footnote") : undefined;
    if (cased && (!note || note.qualifies !== cell || note.order !== noteOrder))
      issues.push(
        where + ".noteOrder: expected the footnote for this cell only",
      );
    if (issues.length !== start) return { status: "unverified" } as const;
    const expected = digest({ ...shared, key, ref, amount, note });
    if (basis !== expected) {
      issues.push(where + ".basis: repeat comparison " + expected);
      return { status: "unverified" } as const;
    }
    const observation = { amount, quantity, ref, note };
    return unit === "lb"
      ? ({ status: "confirmed", unit, ...observation } as const)
      : ({ status: "unknown", ...observation } as const);
  }
  // This is a boundary observation, never a second equipment assignment.
  function adjacentGap() {
    const where = at + ".adjacent";
    const start = issues.length;
    const { basis, ...gap } = fields(
      record.adjacent,
      where,
      ["ref", "basis", "cell", "reason", "needed"],
      [],
      issues,
    );
    const coordinate = /^r(\d+)c(\d+)$/.exec(String(row.cell))!;
    const below = "r" + (BigInt(coordinate[1]) + 1n) + "c" + coordinate[2];
    if (
      parts.some(
        (e) =>
          e.kind === "footnote" &&
          (e.qualifies === below || e.qualifies === "all"),
      )
    )
      issues.push(where + ".cell: recheck the note affecting " + below);
    if (!next || next.cell !== below || gap.cell !== below)
      issues.push(where + ".cell: expected the next row in the same column");
    if (issues.length !== start) return { status: "unverified" };
    const expected = digest({
      original: selection.originalBasis,
      permission,
      next,
      gap,
    });
    if (basis !== expected) {
      issues.push(where + ".basis: repeat comparison " + expected);
      return { status: "unverified" };
    }
    return { status: "unknown", ...gap, row: next };
  }
  const withoutCase = configuration("withoutCase");
  const withCase = configuration("withCase");
  const checkedUnit =
    withoutCase.status === "unknown" || withCase.status === "unknown";
  return {
    variant,
    occurrence,
    evidence,
    ...(checkedUnit && unit !== "lb" && { unitGap: { part: "unit", ...unit } }),
    withoutCase,
    withCase,
    adjacent: adjacentGap(),
  };
}
