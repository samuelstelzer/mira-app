import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { verifiedWording, type WordingRecords } from "./identity-evidence.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import type { Selection } from "./variants.ts";

type DurationFact = {
  amount: number;
  unit: "round";
  signal: "steady-light";
  environment: "indoors" | "outdoors";
};

export type DurationContext = {
  variants: Selection[];
  reports: Report[];
  drafts: () => WordingRecords;
};

function evidenceFor(
  report: Report,
  review: Fields,
  drafts: () => WordingRecords,
) {
  const { inventory, copy, origin, permissions, errata, excerpts } = report;
  const permission = permissions.duration;
  if (!inventory || inventory.completeness !== "complete")
    return "inventory: recheck the selected range";
  const { table: tableId, cell } = review;
  const table = inventory.entries.find(
    (e) =>
      e.id === tableId && e.kind === "table" && e.parent === inventory.item,
  );
  if (!table) return "review.table: expected a table of the assigned spell";
  const parts = inventory.entries.filter((e) => e.parent === tableId);
  const row = parts.find((e) => e.kind === "row" && e.cell === cell);
  if (!row) return "review.cell: expected a cell of this table";
  const locator =
    origin + " (p. " + row.page + ", " + table.id + "/" + row.cell + ")";
  if (permission.result !== "usable")
    return locator + ": duration permission " + permission.result;
  if (permission.terms?.table !== tableId || permission.terms?.cell !== cell)
    return locator + ": duration permission outside the assessed cell";
  if (review.decision !== permission.id)
    return (
      locator +
      ": review.decision: repeat comparison under the current duration terms"
    );
  if (review.revision !== copy.revision)
    return locator + ": review.revision: different printing";
  if (review.copyRef !== copy.copyRef)
    return locator + ": review.copyRef: different original";

  function qualifier(kind: string) {
    const matches = parts.filter(
      (e) => e.kind === kind && (e.qualifies === cell || e.qualifies === "all"),
    );
    return matches.length === 1 ? matches[0] : undefined;
  }
  const unit = qualifier("unit");
  const condition = qualifier("condition");
  const footnote = qualifier("footnote");
  if (!unit || !condition || !footnote)
    return (
      locator +
      ": expected one attached " +
      (!unit ? "unit" : !condition ? "condition" : "footnote")
    );
  const correction = errata.find((e) => e.id === review.correction);
  if (
    !correction ||
    !excerpts.some(
      (p) =>
        p.correction === correction.id &&
        p.entry?.kind === "table" &&
        p.entry.parent === table.parent &&
        p.entry.order === table.order,
    )
  )
    return (
      locator + ": review.correction: expected the applicable table correction"
    );
  const wording =
    "wordingRef" in review
      ? verifiedWording(report, String(inventory.item), drafts())
      : undefined;
  if (typeof wording === "string") return locator + ": " + wording;
  if (review.wordingRef !== wording?.ref)
    return locator + ": review.wordingRef: different wording review";
  return {
    origin,
    copy,
    permission,
    table,
    row,
    unit,
    condition,
    footnote,
    correction,
    wording,
  };
}

function compareDuration(
  context: DurationContext,
  variant: string,
  input: unknown,
) {
  const errors: string[] = [];
  const { fact: observation, review: comparison } = fields(
    input,
    "duration",
    [],
    ["fact", "review"],
    errors,
  );
  const review = fields(
    comparison,
    "review",
    [
      "ref",
      "occurrence",
      "decision",
      "copyRef",
      "revision",
      "table",
      "cell",
      "correction",
    ],
    ["wordingRef"],
    errors,
  );
  if (errors.length) return errors.join("\n");
  const selection = context.variants.find((v) => v.variant.id === variant);
  const occurrence = selection?.occurrences.find(
    (o) => o.id === review.occurrence,
  );
  if (
    !occurrence ||
    selection?.variant.kind !== "spell" ||
    occurrence.id !== selection.original
  )
    return "review.occurrence: expected a confirmed assignment for this variant";
  const report = context.reports.find(
    (r) => r.origin === occurrence.evidence.origin,
  )!;
  const evidence = evidenceFor(report, review, context.drafts);
  if (typeof evidence === "string") return evidence;
  const { amount, unit, signal, environment } = fields(
    observation,
    "fact",
    ["unit", "signal", "environment"],
    ["amount"],
    errors,
  );
  if (errors.length) return errors.join("\n");
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 1)
    return "fact.amount: expected a positive whole number";
  if (unit !== "round") return "fact.unit: expected a round count";
  if (signal !== "steady-light")
    return "fact.signal: expected the steady light condition";
  if (environment !== "indoors" && environment !== "outdoors")
    return "fact.environment: expected the location restriction from the footnote";
  const fact: DurationFact = { amount, unit, signal, environment };
  const basis = digest({
    variant,
    review,
    fact,
    assignment: selection.originalBasis,
    permission: evidence.permission,
    wording: evidence.wording,
  });
  return { record: { fact, review, basis }, evidence };
}

function referenceId(ref: unknown) {
  return digest(String(ref).trim().replace(/\s+/g, " "));
}

function references(saved: unknown): string[] | undefined {
  const record = saved as Fields | null;
  const ids = record?.references;
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.some((id) => typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id)) ||
    new Set(ids).size !== ids.length
  )
    return;
  return ids;
}

// Withdrawing a fact must remain possible even if the assignment is now blocked.
export function reopenDuration(saved: unknown) {
  const errors: string[] = [];
  const record = fields(
    saved,
    "duration",
    ["basis"],
    ["fact", "review", "references"],
    errors,
  );
  const { occurrence, table, cell, ref } = fields(
    record.review,
    "review",
    ["ref", "occurrence", "table", "cell"],
    ["copyRef", "revision", "decision", "correction", "wordingRef"],
    errors,
  );
  if (
    errors.length ||
    !isIdentifier(occurrence) ||
    !isIdentifier(table) ||
    typeof cell !== "string" ||
    !/^r[1-9]\d*c[1-9]\d*$/.test(cell)
  )
    return "expected a previous duration with a valid location";
  const ids = references(record);
  if (!ids || ids.at(-1) !== referenceId(ref))
    return "invalid comparison history";
  return { status: "open" as const, occurrence, table, cell, references: ids };
}

function openDuration(
  context: DurationContext,
  variant: string,
  saved: unknown,
) {
  const errors: string[] = [];
  const { occurrence, table, cell } = fields(
    saved,
    "duration",
    ["status", "occurrence", "table", "cell"],
    ["references"],
    errors,
  );
  if (errors.length || !references(saved)) return "invalid open duration";
  const assigned = context.variants
    .find((v) => v.variant.id === variant)
    ?.occurrences.find((o) => o.id === occurrence);
  const source = context.reports.find(
    (r) => r.origin === assigned?.evidence.origin,
  );
  const row = source?.inventory?.entries.find(
    (e) => e.kind === "row" && e.parent === table && e.cell === cell,
  );
  if (!source || !row) return "open duration: unknown assignment or cell";
  const permission = source.permissions.duration;
  const reason =
    permission.result === "usable"
      ? "repeat comparison with the corrected original"
      : "duration permission " + permission.result;
  return {
    status: "open" as const,
    reason:
      source.origin +
      " (p. " +
      row.page +
      ", " +
      table +
      "/" +
      cell +
      "): " +
      reason,
  };
}

export function reviewDuration(
  context: DurationContext,
  variant: string,
  input: unknown,
  previous: unknown,
) {
  const result = compareDuration(context, variant, input);
  if (typeof result === "string") return result;
  const prior = previous === undefined ? [] : references(previous);
  if (!prior) return "invalid comparison history";
  const id = referenceId(result.record.review.ref);
  if (prior.includes(id)) return "review.ref: provide a fresh comparison";
  const ids = [...prior, id];
  return {
    ...result.record,
    references: ids,
    basis: digest({ comparison: result.record.basis, references: ids }),
  };
}

export function readDuration(
  context: DurationContext,
  variant: string,
  saved: unknown,
  circumstances: string[] = [],
) {
  if ((saved as Fields | null)?.status === "open")
    return openDuration(context, variant, saved);
  const errors: string[] = [];
  const {
    basis,
    references: ids,
    ...input
  } = fields(
    saved,
    "duration",
    ["basis"],
    ["fact", "review", "references"],
    errors,
  );
  if (errors.length) return errors.join("\n");
  const result = compareDuration(context, variant, input);
  if (typeof result === "string") return result;
  const { record, evidence } = result;
  if (
    references(saved)?.at(-1) !== referenceId(record.review.ref) ||
    basis !== digest({ comparison: record.basis, references: ids })
  )
    return "duration.basis: fact or evidence changed, repeat comparison";
  const { fact, review } = record;
  if (
    circumstances.length &&
    (circumstances.length !== 2 ||
      circumstances[0] !== fact.signal ||
      circumstances[1] !== fact.environment)
  )
    return "no duration established for these circumstances";
  return { status: "confirmed" as const, variant, fact, review, evidence };
}
