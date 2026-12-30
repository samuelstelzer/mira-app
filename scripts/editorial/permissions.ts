import { fields, identity, isIdentifier, type Fields } from "./record.ts";

const uses = [
  "lookup",
  "inventory",
  "catalogue",
  "target-display",
  "identity",
  "duration",
  "requirements",
  "material-schedule",
  "weight",
  "storage",
  "translation",
  "redistribution",
] as const;

export type Use = (typeof uses)[number];

function isUse(value: unknown): value is Use {
  return uses.some((use) => use === value);
}

const termFields = [
  "id",
  "use",
  "effect",
  "appliesTo",
  "version",
  "language",
  "revision",
  "ref",
  "material",
  "restrictions",
  "credit",
  "changes",
];

export type Decision = {
  id?: string;
  result: "open" | "usable" | "excluded";
  reason: string;
  next?: string;
  terms?: Fields;
};

export type AssignmentPermissions = Record<"inventory" | "identity", Decision>;

function list(value: unknown, path: string, findings: string[]): unknown[] {
  if (value === undefined) return [];
  if (Array.isArray(value)) return value;
  findings.push(path + ": expected a list");
  return [];
}

function termsFor(
  source: Fields,
  path: string,
  ids: Map<string, string>,
  findings: string[],
) {
  const terms = new Map<string, Fields>();
  for (const [index, item] of list(source.terms, path, findings).entries()) {
    const at = path + "[" + index + "]";
    const record = fields(
      item,
      at,
      termFields,
      ["table", "cell", "requirementScope", "supplements"],
      findings,
    );
    if (record.use === "requirements") {
      if (
        record.requirementScope !== "components" &&
        record.requirementScope !== "targets-and-components"
      )
        findings.push(
          at +
            ".requirementScope: expected components or targets-and-components",
        );
    } else if ("requirementScope" in record)
      findings.push(at + ": unexpected requirement scope");
    if (
      "supplements" in record &&
      ((record.use !== "requirements" && record.use !== "material-schedule") ||
        !Array.isArray(record.supplements) ||
        !record.supplements.every(isIdentifier))
    )
      findings.push(
        at + ".supplements: expected requirement or schedule evidence IDs",
      );
    if (record.use === "duration" || record.use === "weight") {
      for (const key of ["table", "cell"]) {
        if (typeof record[key] !== "string" || !record[key].trim())
          findings.push(
            at +
              "." +
              key +
              ": expected the assessed " +
              record.use +
              " location",
          );
      }
    } else if ("table" in record || "cell" in record)
      findings.push(at + ": unexpected table location");
    const id = identity(record.id, at, ids, findings);
    if (!isUse(record.use)) findings.push(at + ".use: unknown use");
    if (
      record.effect !== "permits" &&
      record.effect !== "prohibits" &&
      record.effect !== "disputed"
    )
      findings.push(at + ".effect: expected permits, prohibits or disputed");
    if (record.appliesTo !== source.id)
      findings.push(at + ".appliesTo: expected this original and scope");
    for (const key of ["version", "language", "revision"]) {
      if (record[key] !== source[key])
        findings.push(at + "." + key + ": does not match the assessed copy");
    }
    terms.set(id, record);
  }
  return terms;
}

export function permissionsFor(
  source: Fields,
  path: string,
  ids: Map<string, string>,
  findings: string[],
) {
  const terms = termsFor(source, path + ".terms", ids, findings);
  const reviewed = new Set<string>();
  const current = Object.fromEntries(
    uses.map((use) => [
      use,
      {
        result: "open",
        reason: "Unassessed use",
        next: "Check the terms for this use and scope",
      },
    ]),
  ) as Record<Use, Decision>;
  const decisions = list(source.decisions, path + ".decisions", findings);
  let previousAssignment: AssignmentPermissions | undefined;
  for (const [index, item] of decisions.entries()) {
    const at = path + ".decisions[" + index + "]";
    const record = fields(
      item,
      at,
      ["id", "use", "result", "reason"],
      ["termsRef", "next", "supersedes"],
      findings,
    );
    const id = identity(record.id, at, ids, findings);
    const { use, result, reason, next, termsRef } = record;
    if (!isUse(use)) {
      findings.push(at + ".use: unknown use");
      continue;
    }
    if (record.supersedes !== current[use].id)
      findings.push(
        at + ".supersedes: expected the previous decision for " + use + " only",
      );
    if (result !== "usable" && result !== "open" && result !== "excluded") {
      findings.push(at + ".result: expected usable, open or excluded");
      continue;
    }
    if (result === "open") {
      if (typeof next !== "string" || !next.trim())
        findings.push(at + ".next: expected a clarification step");
    } else if ("next" in record)
      findings.push(at + ".next: only open uses have a clarification step");
    const basis =
      typeof termsRef === "string" ? terms.get(termsRef) : undefined;
    if (typeof termsRef === "string" && basis?.use === use)
      reviewed.add(termsRef);
    if ((result === "usable" || "termsRef" in record) && basis?.use !== use)
      findings.push(
        at + ".termsRef: expected terms for " + use + " in this scope",
      );
    else if (result === "usable" && basis?.effect !== "permits")
      findings.push(
        at + ".termsRef: terms do not establish permission for " + use,
      );
    // Keep the last pair that actually coexisted. Do not combine independent
    // permission histories into an assignment that was never permitted.
    if (
      (use === "inventory" || use === "identity") &&
      current.inventory.result === "usable" &&
      current.identity.result === "usable"
    )
      previousAssignment = {
        inventory: current.inventory,
        identity: current.identity,
      };
    if (typeof reason === "string")
      current[use] = {
        ...record,
        id,
        result,
        reason,
        ...(basis && { terms: basis }),
      };
  }
  // A new restriction must not leave an earlier positive claim standing.
  for (const [id, { use, effect }] of terms) {
    if (
      isUse(use) &&
      current[use]?.result === "usable" &&
      (effect === "disputed" || effect === "prohibits") &&
      !reviewed.has(id)
    )
      findings.push(ids.get(id) + ": unreviewed restriction on usable " + use);
  }
  return { current, previousAssignment };
}
