import type { Report } from "./drafts.ts";
import { fields, identity, isIdentifier, type Fields } from "./record.ts";
import { inventoryOutcome } from "./inventory-outcome.ts";

const copyFields = [
  "publication",
  "version",
  "revision",
  "language",
  "copyRef",
] as const;
type Table = { id: string; parts: Fields[] };

function isBoundary(part: unknown) {
  return part === "start" || part === "continuation" || part === "end";
}

function readSurvey(value: unknown, path: string, issues: string[]) {
  const survey = fields(value, path, ["ref"], ["tables"], issues);
  const ids = new Map<string, string>();
  const tables: Table[] = [];
  if (!Array.isArray(survey.tables) || !survey.tables.length) {
    issues.push(path + ".tables: expected independent tables");
    return;
  }
  for (const [i, record] of survey.tables.entries()) {
    const at = path + ".tables[" + i + "]";
    const table = fields(record, at, ["id"], ["parts"], issues);
    const id = identity(table.id, at, ids, issues);
    if (!Array.isArray(table.parts)) {
      issues.push(at + ".parts: expected a list of dependent parts");
      continue;
    }
    const parts: Fields[] = [];
    const cells = new Set<unknown>();
    for (const [j, entry] of table.parts.entries()) {
      const location = at + ".parts[" + j + "]";
      const key = entry?.kind === "row" ? "cell" : "qualifies";
      const part = fields(entry, location, ["id", "kind", key], [], issues);
      identity(part.id, location, ids, issues);
      if (
        !["row", "caption", "unit", "condition", "footnote"].includes(
          typeof part.kind === "string" ? part.kind : "",
        )
      )
        issues.push(location + ".kind: expected a table part");
      if (key === "cell") {
        if (
          typeof part.cell !== "string" ||
          !/^r[1-9]\d*c[1-9]\d*$/.test(part.cell) ||
          cells.has(part.cell)
        )
          issues.push(location + ".cell: expected a distinct table cell");
        cells.add(part.cell);
      }
      parts.push(part);
    }
    for (const [j, part] of parts.entries()) {
      if (
        part.kind !== "row" &&
        part.qualifies !== "all" &&
        !cells.has(part.qualifies)
      )
        issues.push(
          at +
            ".parts[" +
            j +
            "].qualifies: expected all or a cell of this table",
        );
    }
    tables.push({ id, parts });
  }
  for (const [id, location] of ids)
    if (isBoundary(id))
      issues.push(location + ".id: reserved chapter boundary");
  return { ref: survey.ref, tables };
}

function checkRange(
  value: unknown,
  reports: Report[],
  path: string,
  issues: string[],
) {
  const range = fields(
    value,
    path,
    ["scope", ...copyFields, "item", "page", "pageTo"],
    ["survey"],
    issues,
  );
  const report = reports.find((r) => r.origin === range.scope);
  if (!report) {
    issues.push(path + ".scope: unknown source");
    return;
  }
  for (const key of copyFields)
    if (range[key] !== report.copy[key])
      issues.push(path + "." + key + ": does not match the assessed copy");
  const { inventory, inventoryScope: bounds } = report;
  const decision = report.permissions.inventory;
  const scope = report.origin;
  if (decision.result !== "usable" || report.inventoryBlocker) {
    return {
      scope,
      expected: null,
      reason:
        report.inventoryBlocker ?? "inventory decision " + decision.result,
      needed: "Recheck the inventory decision for this scope.",
    };
  }
  if (
    !bounds ||
    bounds.chapter !== range.item ||
    bounds.item !== range.item ||
    bounds.page !== range.page ||
    (bounds.pageTo ?? bounds.page) !== range.pageTo
  ) {
    issues.push(
      path + ".item: expected the assessed chapter and page boundaries",
    );
    return;
  }
  const basis = {
    scope,
    copy: report.copy,
    decision,
    location: report.sourceDetails.location,
    item: range.item,
    page: range.page,
    pageTo: range.pageTo,
  };
  const survey =
    "survey" in range
      ? readSurvey(range.survey, path + ".survey", issues)
      : undefined;
  const entries = inventory?.entries ?? [];
  const comparison = inventory?.comparison;
  const chapter = entries.find((e) => e.id === range.item);
  if (
    inventory &&
    (!chapter ||
      chapter.kind !== "chapter" ||
      chapter.page !== range.page ||
      (chapter.pageTo ?? chapter.page) !== range.pageTo)
  )
    issues.push(path + ".item: inventory does not cover the selected chapter");
  const members = compareTables(survey?.tables ?? [], report, path, issues);
  const gaps = (comparison?.gaps ?? [])
    .filter((gap) => isBoundary(gap.part))
    .map((gap) => ({
      ...gap,
      needed:
        "Compare this chapter boundary and the intervening material with the original.",
    }));
  const known =
    gaps.length === 0 &&
    (survey
      ? !!chapter && !!comparison?.examined.includes(entries.indexOf(chapter))
      : inventory?.completeness === "complete");
  return {
    ...basis,
    survey: survey?.ref,
    comparison: comparison?.ref,
    gaps,
    expected: known ? members.length : null,
    inventory: inventoryOutcome(members, known, (m) => !m.gaps.length),
    members,
    ...(!known && {
      reason: inventory
        ? "Unchecked chapter extent."
        : "Missing inventory for this chapter.",
      needed:
        "Inventory the chapter and compare its boundaries and contents with the original.",
    }),
  };
}

function compareTables(
  tables: Table[],
  report: Report,
  path: string,
  issues: string[],
) {
  const { inventory } = report;
  const entries = inventory?.entries ?? [];
  const comparison = inventory?.comparison;
  const independent = new Set(
    entries
      .filter((e) => e.kind === "table" && e.parent === inventory?.item)
      .map((e) => e.id),
  );
  const expected = new Map<unknown, Fields>();
  for (const table of tables) {
    expected.set(table.id, {
      id: table.id,
      kind: "table",
      parent: inventory?.item ?? report.inventoryScope?.item,
    });
    for (const part of table.parts)
      expected.set(part.id, { ...part, parent: table.id });
  }
  for (const [i, entry] of entries.entries()) {
    const match = expected.get(entry.id);
    if (!match && !independent.has(entry.id) && !independent.has(entry.parent))
      continue;
    if (!match || Object.keys(match).some((key) => entry[key] !== match[key]))
      issues.push(
        path + ".survey: does not match inventory.entries[" + i + "]",
      );
  }
  const gaps = comparison?.gaps ?? [];
  for (const [i, gap] of gaps.entries()) {
    if (!isBoundary(gap.part) && !expected.has(gap.part))
      issues.push(
        path +
          ".comparison.gaps[" +
          i +
          "].part: unknown expected table or part",
      );
  }
  return tables.map(({ id, parts }, tableIndex) => {
    const facts = [id, ...parts.map((p) => p.id)].map((part) => {
      const position = entries.findIndex((e) => e.id === part);
      const { label, ...entry } = entries[position] ?? expected.get(part);
      const examined = comparison?.examined.includes(position) ?? false;
      const recorded = gaps.filter((gap) => gap.part === part);
      if (inventory?.completeness === "complete" && !examined)
        issues.push(
          path +
            ".survey.tables[" +
            tableIndex +
            "]: complete inventory lacks an expected table or part",
        );
      const missing = position < 0;
      const reasons =
        recorded.length || examined
          ? recorded
          : [
              {
                part,
                status: missing ? "missing" : "unexamined",
                locator: entry.locator ?? report.sourceDetails.location,
                reason: missing
                  ? "No inventory position."
                  : "No comparison for this position.",
              },
            ];
      return {
        entry,
        examined,
        gaps: reasons.map((gap) => ({
          ...gap,
          needed:
            gap.status === "restricted"
              ? "Resolve the restriction before comparing with the original."
              : "Locate this part and compare it in context with the original.",
        })),
      };
    });
    return {
      item: id,
      parts: facts.map(({ entry, examined }) => ({ ...entry, examined })),
      gaps: facts.flatMap((f) => f.gaps),
    };
  });
}

export function checkTableCoverage(saved: unknown, reports: Report[]) {
  const issues: string[] = [];
  const selection = fields(
    saved,
    "coverage",
    ["id", "kind"],
    ["outcomes", "ranges"],
    issues,
  );
  const { id, kind, outcomes } = selection;
  if (
    !isIdentifier(id) ||
    kind !== "table" ||
    !Array.isArray(outcomes) ||
    outcomes.length !== 1 ||
    outcomes[0] !== "inventory"
  )
    issues.push("coverage: expected a table inventory selection");
  if (!Array.isArray(selection.ranges) || !selection.ranges.length)
    return {
      issues: [...issues, "coverage.ranges: expected at least one range"],
    };
  const scopes = new Set<string>();
  const ranges = selection.ranges.map((record, i) => {
    const path = "coverage.ranges[" + i + "]";
    const range = checkRange(record, reports, path, issues);
    if (range && scopes.has(range.scope))
      issues.push(path + ".scope: duplicate range");
    if (range) scopes.add(range.scope);
    return range;
  });
  if (issues.length) return { issues };
  return { issues, result: { id, kind, outcomes, unit: "table", ranges } };
}
