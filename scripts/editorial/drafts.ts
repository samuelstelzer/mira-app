import { isDeepStrictEqual } from "node:util";
import type { assess } from "./assessment.ts";
import { fields, type Fields } from "./record.ts";
import type { InventoryPart } from "./inventory.ts";

export type Report = ReturnType<typeof assess>["reports"][number];
type Part = Report["excerpts"][number];

export function inventoryPosition(
  report: Report,
  { entry, page }: Pick<Part, "entry" | "page">,
) {
  return report.inventory?.entries.find(
    (e) =>
      entry &&
      e.parent === entry.parent &&
      e.order === entry.order &&
      e.kind === entry.kind &&
      e.cell === entry.cell &&
      e.qualifies === entry.qualifies &&
      e.locator === entry.locator &&
      e.page === page &&
      ((e.pageTo ?? page) === page || e.kind === "spell" || e.kind === "table"),
  );
}

function locate(report: Report, part: Part) {
  const { context } = part;
  const blockers = [...part.blockers];
  const match = inventoryPosition(report, part);
  if (!match) blockers.push("no matching inventory location");
  const inRangeBlockers = [...blockers];
  if (match) {
    if (
      match.kind === "chapter" ||
      !report.inventory?.entries.some(
        (e) => e.id === report.inventory?.item && e.kind === "spell",
      )
    )
      inRangeBlockers.push("outside the selected spell");
    if (
      !context ||
      match.kind !== "paragraph" ||
      match.parent !== report.inventory?.item
    )
      blockers.push("requires surrounding context");
  }
  return { match, blockers, inRangeBlockers };
}

function rangeBlocker(report: Report, item: string) {
  const { inventory, origin } = report;
  if (!inventory)
    return (
      origin + ".inventory: " + (report.inventoryBlocker ?? "missing inventory")
    );
  if (inventory.item !== item)
    return origin + ".inventory: outside assessed item";
  if (inventory.completeness !== "complete")
    return origin + ".inventory: range open";
}

export function capture(
  report: Report,
  item: string,
  id: string,
  input: unknown,
  inRange = false,
) {
  return captureDraft(report, item, id, input, inRange);
}

function captureDraft(
  report: Report,
  item: string,
  id: string,
  input: unknown,
  inRange = false,
  edit: unknown = undefined,
) {
  const { origin: scope, copy, approval, permissions } = report;
  const findings: string[] = [];
  const blocked = (reason: string) => ({
    findings: [scope + "." + reason],
    draft: undefined,
  });
  const blocker = rangeBlocker(report, item);
  if (blocker) return { findings: [blocker], draft: undefined };
  const part = report.excerpts.find((p) => p.part === id);
  if (!part) return blocked("excerpt: part outside assessed scope");
  const position = locate(report, part);
  const { match } = position;
  const blockers = inRange ? position.inRangeBlockers : position.blockers;
  const at = part.part + " (p. " + part.page + ")";
  if (!match || blockers.length)
    return blocked(at + ": " + blockers.join(", "));
  const { wording, changes } = fields(
    input,
    scope + "." + at,
    ["wording", "changes"],
    [],
    findings,
  );
  if (findings.length) return { findings, draft: undefined };
  if (
    edit !== undefined &&
    (typeof edit !== "number" || !Number.isSafeInteger(edit) || edit < 1)
  )
    return blocked(at + ": expected positive edit number");
  const { label, ...entry } = match;
  const { issuer, publication, version, language, revision } = copy;
  const credit = `${issuer}, ${publication} (${version}, ${language}, ${revision}), p. ${part.page}`;
  const draft = {
    scope,
    item,
    part: id,
    copy,
    entry,
    ...(inRange && { inRange: true }),
    ...(edit !== undefined && { edit }),
    ...(part.context && { context: part.context }),
    decision: permissions.storage.id,
    terms: permissions.storage.terms,
    approval,
    ...(part.correction && { correction: part.correction }),
    credit,
    changes,
    wording,
  };
  return { findings, draft };
}

export type Draft = NonNullable<ReturnType<typeof capture>["draft"]>;

// Keep a correction distinct even when the editor restores the original bytes.
export function revise(
  report: Report,
  item: string,
  part: string,
  previous: unknown,
  input: unknown,
) {
  const { draft, findings } = validateDraft(report, part, previous, true);
  if (!draft) return { findings, draft: undefined };
  return captureDraft(
    report,
    item,
    part,
    input,
    draft.inRange,
    (draft.edit ?? 0) + 1,
  );
}

// Regenerate the evidence from the current assessment, never from a saved citation.
export function reopen(report: Report, part: string, value: unknown) {
  return validateDraft(report, part, value, false);
}

function validateDraft(
  report: Report,
  part: string,
  value: unknown,
  renew: boolean,
) {
  const stored: Fields =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Fields)
      : {};
  const { wording, changes } = stored;
  const result = captureDraft(
    report,
    String(report.inventory?.item),
    part,
    {
      wording,
      changes,
    },
    stored.inRange === true,
    stored.edit,
  );
  const expected = result.draft;
  if (!expected) return result;
  const at = report.origin + "." + part + " (p. " + expected.entry.page + ")";
  const findings: string[] = [];
  for (const [key, field] of Object.entries(expected)) {
    // Explicit revisions may renew the current terms, never the copy or position.
    if (renew && ["decision", "terms", "approval", "correction"].includes(key))
      continue;
    if (!isDeepStrictEqual(stored[key], field))
      findings.push(at + "." + key + ": missing or mismatched evidence");
  }
  if (
    Object.keys(stored).some(
      (key) =>
        !Object.hasOwn(expected, key) && !(renew && key === "correction"),
    )
  )
    findings.push(
      at +
        ("correction" in stored && !("correction" in expected)
          ? ".correction: unexpected correction"
          : ": unexpected field"),
    );
  return findings.length ? { findings, draft: undefined } : result;
}

export type DraftFile = { scope: string; part: string; value: unknown };

export function checkDrafts(report: Report, files: DraftFile[]) {
  const findings: string[] = [];
  const drafts = new Map<string, Draft>();
  const problems = new Map<string, string>();
  for (const { scope, part, value } of files) {
    if (scope !== report.origin) continue;
    const result = reopen(report, part, value);
    if (drafts.has(part) || problems.has(part))
      result.findings.push(scope + "." + part + ": duplicate draft");
    if (result.findings.length) {
      problems.set(part, result.findings.join("\n"));
      findings.push(...result.findings);
    }
    if (result.draft) drafts.set(part, result.draft);
  }
  return { findings, drafts, problems };
}

export type DraftEntry = InventoryPart & {
  part?: string;
  draft?: Draft;
  status: "open" | "draft" | "blocked" | "stale" | "gap" | "verified";
  inRangeBlockers?: string[];
};

export function draftRange(report: Report, item: string, files: DraftFile[]) {
  const blocker = rangeBlocker(report, item);
  if (blocker || !report.inventory) return blocker ?? "missing inventory";
  const { findings, drafts } = checkDrafts(report, files);
  if (findings.length) return findings.join("\n");
  const parts = report.excerpts.map((part) => ({
    part,
    ...locate(report, part),
  }));
  const complete =
    parts.every((p) => p.match) &&
    report.inventory.entries.every(
      (entry) =>
        entry.kind === "chapter" ||
        parts.some((p) => p.match === entry && drafts.has(p.part.part)),
    );
  const entries = report.inventory.entries.map((entry): DraftEntry => {
    const located = parts.find((p) => p.match === entry);
    if (!located) return { ...entry, status: "open" };
    const { part, blockers, inRangeBlockers } = located;
    const draft = drafts.get(part.part);
    return {
      ...entry,
      part: part.part,
      context: part.context,
      blockers,
      inRangeBlockers,
      status: draft ? "draft" : "open",
      draft: draft?.inRange && !complete ? undefined : draft,
    };
  });
  const unmatched = parts
    .filter((p) => !p.match)
    .map(({ part, blockers }) => ({
      part: part.part,
      page: part.page,
      blockers,
    }));
  return {
    scope: report.origin,
    item,
    language: report.copy.language,
    publicationCompleteness: "open" as const,
    completeness: "open" as const,
    entries,
    unmatched,
  };
}
