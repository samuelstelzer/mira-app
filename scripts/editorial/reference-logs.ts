import type { Report } from "./drafts.ts";
import { logId, permissionLogIds } from "./evidence-digest.ts";
import type { Fields } from "./record.ts";

const stages = [
  "reading",
  "comparison",
  "notice",
  "corrected",
  "recheck",
] as const;
type Stage = (typeof stages)[number];

export function referenceLogs(
  mentions: unknown[],
  reports: Report[],
  permissions: unknown[],
  checks: ReadonlyMap<string, string>,
) {
  const reserved = new Set(
    reports.flatMap((r) => [
      ...r.evidenceLogIds,
      ...r.permissionLogIds,
      logId(r.inventory?.comparison?.ref),
      logId(r.copy.copyRef),
      logId(r.sourceDetails.termsRef),
      logId(r.approval?.ref),
    ]),
  );
  // Permission notices are evidence of permitted use, even when the
  // corresponding mention or correction is outside the current lookup.
  function reserveTerms(value: unknown) {
    for (const key of permissionLogIds((value as Fields | undefined)?.terms))
      reserved.add(key);
  }
  for (const permission of permissions) reserveTerms(permission);
  const owners = new Map<string, Stage>();
  const duplicates = new Set<string>();
  // A later review cannot take a log from a prerequisite. At the same
  // stage neither of two conflicting claims establishes ownership.
  function claim(value: unknown, stage: Stage) {
    const key = logId((value as Fields | undefined)?.ref);
    // Completed checks keep their log across renewals. Only the bounded
    // review can match such a log to its recorded evidence.
    if (!key || checks.has(key)) return;
    const owner = owners.get(key);
    if (!owner || stages.indexOf(owner) > stages.indexOf(stage)) {
      owners.set(key, stage);
      duplicates.delete(key);
    } else if (owner === stage) duplicates.add(key);
  }

  for (const value of mentions) {
    const m = value as Fields | null;
    if (!m) continue;
    reserveTerms(m.correction);
    if (Array.isArray(m.retired))
      for (const key of m.retired)
        if (typeof key === "string") reserved.add(key);
    claim(m.review, "reading");
    claim(m.printed, "reading");
    if (Array.isArray(m.assertions))
      for (const assertion of m.assertions) claim(assertion, "reading");
    claim(m.resolution, "comparison");
    claim(m.comparison, "comparison");
    claim(m.correction, "notice");
    claim(m.corrected, "corrected");
    claim(m.recheck, "recheck");
  }

  return function available(ref: unknown, stage?: Stage) {
    const key = logId(ref);
    if (!key || reserved.has(key) || duplicates.has(key)) return false;
    return owners.get(key) === stage;
  };
}

export type AvailableLog = ReturnType<typeof referenceLogs>;
