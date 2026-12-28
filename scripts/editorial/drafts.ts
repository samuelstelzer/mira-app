import { isDeepStrictEqual } from "node:util";
import type { assess } from "./assessment.ts";
import { fields, type Fields } from "./record.ts";

export type Report = ReturnType<typeof assess>["reports"][number];
type Part = Report["excerpts"][number];

function locate(report: Report, part: Part) {
  const { entry, page, context } = part;
  const blockers = [...part.blockers];
  const match = report.inventory?.entries.find(
    (e) =>
      entry &&
      e.parent === entry.parent &&
      e.order === entry.order &&
      e.kind === entry.kind &&
      e.locator === entry.locator &&
      e.page === page &&
      (e.pageTo ?? page) === page,
  );
  if (!match) blockers.push("no matching inventory location");
  // Dependent material needs its own context check before it can stand alone.
  else if (
    !context ||
    match.kind !== "paragraph" ||
    match.parent !== report.inventory?.item
  )
    blockers.push("requires surrounding context");
  return { match, blockers };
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
  const { match, blockers } = locate(report, part);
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
  const { label, ...entry } = match;
  const { issuer, publication, version, language, revision } = copy;
  const credit = `${issuer}, ${publication} (${version}, ${language}, ${revision}), p. ${part.page}`;
  const draft = {
    scope,
    item,
    part: id,
    copy,
    entry,
    context: part.context,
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

// Regenerate the evidence from the current assessment, never from a saved citation.
export function reopen(report: Report, part: string, value: unknown) {
  const stored: Fields =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Fields)
      : {};
  const { wording, changes } = stored;
  const result = capture(report, String(report.inventory?.item), part, {
    wording,
    changes,
  });
  const expected = result.draft;
  if (!expected) return result;
  const at = report.origin + "." + part + " (p. " + expected.entry.page + ")";
  const findings: string[] = [];
  for (const [key, field] of Object.entries(expected)) {
    if (!isDeepStrictEqual(stored[key], field))
      findings.push(at + "." + key + ": missing or mismatched evidence");
  }
  if (Object.keys(stored).some((key) => !Object.hasOwn(expected, key)))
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
  for (const { scope, part, value } of files) {
    if (scope !== report.origin) continue;
    const result = reopen(report, part, value);
    findings.push(...result.findings);
    if (drafts.has(part))
      findings.push(scope + "." + part + ": duplicate draft");
    if (result.draft) drafts.set(part, result.draft);
  }
  return { findings, drafts };
}

export function draftRange(report: Report, item: string, files: DraftFile[]) {
  const blocker = rangeBlocker(report, item);
  if (blocker || !report.inventory) return blocker;
  const { findings, drafts } = checkDrafts(report, files);
  if (findings.length) return findings.join("\n");
  const parts = report.excerpts.map((part) => ({
    part,
    ...locate(report, part),
  }));
  const entries = report.inventory.entries.map((entry) => {
    const located = parts.find((p) => p.match === entry);
    if (!located) return { ...entry, status: "open" };
    const { part, blockers } = located;
    const draft = drafts.get(part.part);
    return {
      ...entry,
      part: part.part,
      context: part.context,
      blockers,
      status: draft ? "draft" : "open",
      draft,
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
    completeness: "open",
    entries,
    unmatched,
  };
}
