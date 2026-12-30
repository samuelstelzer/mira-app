import type { Report } from "./drafts.ts";
import {
  alignmentUses,
  type AlignmentAssessments,
} from "./alignment-permissions.ts";
import { fields, type Fields } from "./record.ts";

function rounds(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

type Correction = {
  scope: string;
  correction: string;
  table: string;
  cell: string;
  signal: "steady-light";
  environment: "indoors";
  printedRounds: number;
  governingRounds: number;
  ref: string;
};

export function durationCorrections(
  value: unknown,
  assessments: AlignmentAssessments,
  issues: string[],
) {
  const corrections: Correction[] = [];
  const conflicts = new Set<Correction>();
  if (value === undefined) return corrections;
  if (!Array.isArray(value)) {
    issues.push("durationCorrections: expected a list");
    return corrections;
  }
  for (const [i, raw] of value.entries()) {
    const at = "durationCorrections[" + i + "]";
    const before = issues.length;
    const record = fields(
      raw,
      at,
      ["scope", "correction", "table", "cell", "signal", "environment", "ref"],
      ["printedRounds", "governingRounds"],
      issues,
    );
    if (issues.length !== before) continue;
    const {
      scope,
      correction,
      table,
      cell,
      signal,
      environment,
      printedRounds,
      governingRounds,
      ref,
    } = record;
    const source = assessments.byScope(scope);
    if (source === "ambiguous") {
      issues.push(
        at + ".scope: expected a unique assessment for the printing and entry",
      );
      continue;
    }
    if (source) {
      for (const use of alignmentUses) {
        if (source.permissions["alignment-" + use].result !== "usable")
          issues.push(
            at + ": expected current permission for alignment-" + use,
          );
      }
      if (issues.length !== before) continue;
    }
    const entries = source?.inventory?.entries ?? [];
    const target = entries.find((e) => e.kind === "table" && e.id === table);
    if (
      !source ||
      source.copy.language !== "en" ||
      source.originalScope ||
      !source.errata.some((e) => e.id === correction) ||
      !target ||
      !source.excerpts.some(
        (p) =>
          p.correction === correction &&
          p.entry?.kind === "table" &&
          p.entry.parent === target.parent &&
          p.entry.order === target.order &&
          p.entry.locator === target.locator &&
          p.page === target.page,
      ) ||
      !entries.some(
        (e) => e.parent === table && e.kind === "row" && e.cell === cell,
      )
    ) {
      issues.push(
        at +
          ": expected an applicable English correction at the cited table and cell",
      );
      continue;
    }
    if (
      !rounds(printedRounds) ||
      !rounds(governingRounds) ||
      printedRounds === governingRounds ||
      signal !== "steady-light" ||
      environment !== "indoors"
    ) {
      issues.push(
        at + ": expected a change in rounds for steady light indoors",
      );
      continue;
    }
    if (
      typeof scope === "string" &&
      typeof correction === "string" &&
      typeof table === "string" &&
      typeof cell === "string" &&
      typeof ref === "string"
    ) {
      const current: Correction = {
        scope,
        correction,
        table,
        cell,
        printedRounds,
        governingRounds,
        signal,
        environment,
        ref,
      };
      for (const prior of corrections) {
        if (
          prior.scope !== scope ||
          (prior.correction !== correction &&
            (prior.cell !== cell || prior.table !== table))
        )
          continue;
        issues.push(at + ": duplicate correction or corrected cell");
        conflicts.add(prior);
        conflicts.add(current);
      }
      corrections.push(current);
    }
  }
  return corrections.filter((c) => !conflicts.has(c));
}

type Reading = Correction & {
  state: "earlier" | "incorporated";
  translationRounds: number;
  copyRef: string;
  review: string;
};

export function compareDurationPrinting(
  raw: unknown,
  changes: Correction[],
  source: Report,
  original: Fields[],
  translation: Fields[],
  translationCopy: unknown,
  comparison: Fields,
  at: string,
  withheld: string[],
): Reading | undefined {
  const tables =
    source.inventory?.entries.filter(
      (e) =>
        e.kind === "table" &&
        original.some((p) => p.parent === e.id || p.id === e.id),
    ) ?? [];
  const affected = tables.some((table) =>
    source.excerpts.some(
      (p) =>
        p.correction &&
        p.entry?.kind === "table" &&
        p.entry.parent === table.parent &&
        p.entry.order === table.order,
    ),
  );
  if (!affected && raw === undefined) return;
  const local = fields(
    raw,
    at,
    ["scope", "correction", "copyRef", "state", "ref"],
    ["translationRounds"],
    withheld,
  );
  const { scope, correction, copyRef, state, ref, translationRounds } = local;
  if (typeof ref !== "string" || typeof copyRef !== "string") return;
  const change = changes.find(
    (c) => c.scope === scope && c.correction === correction,
  );
  if (
    !change ||
    source.origin !== scope ||
    !tables.some((t) => t.id === change.table)
  ) {
    withheld.push(
      at + ": expected the documented correction of this English table",
    );
    return;
  }
  const { table, cell } = change;
  const parts = original.filter((p) => p.parent === table);
  function checkedQualifier(
    kind: "caption" | "unit" | "condition" | "footnote",
  ) {
    const applicable = source.inventory?.entries.filter(
      (e) =>
        e.parent === table &&
        e.kind === kind &&
        (e.qualifies === cell || e.qualifies === "all"),
    );
    return (
      applicable?.length === 1 &&
      parts.some((p) => p.order === applicable[0].order && p.kind === kind)
    );
  }
  if (
    original.length !== 6 ||
    parts.length !== 5 ||
    !original.some((p) => p.kind === "table" && p.id === table) ||
    !parts.some((p) => p.kind === "row" && p.cell === cell) ||
    !checkedQualifier("caption") ||
    !checkedQualifier("unit") ||
    !checkedQualifier("condition") ||
    !checkedQualifier("footnote") ||
    translation.length !== 1 ||
    translation[0].kind !== "paragraph"
  ) {
    withheld.push(
      at +
        ": compare the corrected cell, caption, unit, condition and footnote against one paragraph",
    );
    return;
  }
  const units = fields(
    comparison.units,
    at + ".units",
    ["original", "translation"],
    [],
    withheld,
  );
  if (
    units.original !== "rounds" ||
    units.translation !== "rounds" ||
    copyRef !== translationCopy ||
    (state !== "earlier" && state !== "incorporated") ||
    translationRounds !==
      (state === "earlier" ? change.printedRounds : change.governingRounds) ||
    comparison.fidelity !== (state === "earlier" ? "differs" : "agrees")
  ) {
    withheld.push(
      at +
        ": expected a printing-specific reading consistent with the unit, correction and fidelity",
    );
    return;
  }
  return {
    ...change,
    review: change.ref,
    ref,
    copyRef,
    state,
    translationRounds,
  };
}
