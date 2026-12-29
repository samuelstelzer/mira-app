import { isDeepStrictEqual } from "node:util";
import { fields, type Fields } from "./record.ts";

const basisFields = [
  "copyRef",
  "publication",
  "version",
  "language",
  "revision",
];

const gapStates = ["missing", "ambiguous", "restricted", "unexamined"] as const;
type Completeness = "open" | "complete";

function readGaps(value: unknown[], path: string, findings: string[]) {
  return value.flatMap((gap, index) => {
    const at = path + "[" + index + "]";
    const detail = fields(
      gap,
      at,
      ["part", "status", "locator", "reason"],
      [],
      findings,
    );
    const status = gapStates.find((state) => state === detail.status);
    if (!status) {
      findings.push(
        at + ".status: expected missing, ambiguous, restricted or unexamined",
      );
      return [];
    }
    return [{ ...detail, part: detail.part, status }];
  });
}

// A label is for display. Only observations of the original bind the review.
function examinedEntries(
  examined: unknown[],
  entries: Fields[],
  path: string,
  findings: string[],
) {
  const facts = entries.map(({ label, ...entry }) => entry);
  const checked = new Set<number>();
  let next = 0;
  for (const [index, observation] of examined.entries()) {
    while (next < facts.length && !isDeepStrictEqual(facts[next], observation))
      next++;
    if (next === facts.length) {
      findings.push(
        path + "[" + index + "]: part missing, changed or out of order",
      );
      break;
    }
    checked.add(next++);
  }
  return checked;
}

export function compareInventory(
  value: unknown,
  path: string,
  source: Fields,
  scope: Fields,
  entries: Fields[] | undefined,
  findings: string[],
  retained: number[] = [],
) {
  const open = {
    item: scope.item,
    completeness: "open" as const,
    publicationCompleteness: "open" as const,
    comparison: undefined,
  };
  if (value === undefined) return open;
  const comparison = fields(
    value,
    path,
    ["ref", "appliesTo", "item", "result", ...basisFields],
    ["examined", "gaps"],
    findings,
  );
  if (comparison.appliesTo !== source.id)
    findings.push(path + ".appliesTo: expected this original and scope");
  for (const key of basisFields) {
    if (comparison[key] !== source[key])
      findings.push(path + "." + key + ": expected the assessed original");
  }
  if (comparison.item !== scope.item)
    findings.push(path + ".item: outside the assessed range");
  const { result, examined, gaps } = comparison;
  if (result !== "complete" && result !== "open") {
    findings.push(path + ".result: expected open or complete");
    return open;
  }
  if (!Array.isArray(examined) || !Array.isArray(gaps)) {
    findings.push(path + ": expected examined and gaps lists");
    return open;
  }
  const issues = readGaps(gaps, path + ".gaps", findings);
  if (result === "open" && !issues.length)
    findings.push(path + ".gaps: explain what remains open");
  // Observations can refer to retained parts that are currently withheld.
  if (!entries) {
    if (result === "complete")
      findings.push(path + ".result: cannot complete with an unavailable item");
    return open;
  }
  const checked = examinedEntries(
    examined,
    entries,
    path + ".examined",
    findings,
  );
  const covered = new Set([...checked, ...retained]);
  const unexamined = entries.flatMap((_, i) => (covered.has(i) ? [] : [i]));
  const selected = entries.find((entry) => entry.id === scope.item);
  if (!selected) findings.push(path + ".item: missing selected inventory item");
  if (result === "complete") {
    if (issues.length)
      findings.push(path + ".result: cannot complete a range with a known gap");
    if (unexamined.length)
      findings.push(
        path + ".examined: unchecked inventory entry at index " + unexamined[0],
      );
    if (
      selected &&
      (selected.page !== scope.page ||
        (selected.pageTo ?? selected.page) !== (scope.pageTo ?? scope.page))
    )
      findings.push(path + ".item: does not cover the assessed page range");
  }
  const completeness: Completeness = result;
  return {
    ...open,
    completeness,
    comparison: {
      ...comparison,
      result: completeness,
      ref: comparison.ref,
      examined: [...checked],
      unexamined,
      gaps: issues,
    },
  };
}
