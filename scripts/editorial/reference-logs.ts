import type { Report } from "./drafts.ts";
import { logId, permissionLogIds } from "./evidence-digest.ts";
import type { Fields } from "./record.ts";

type Stage = "reading" | "comparison" | "notice" | "corrected" | "recheck";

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
      r.inventoryLogId,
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
  const owners = new Map<string, Map<Stage, number>>();
  const conflicts = new Map<string, Set<Stage>>();
  function claim(value: unknown, stage: Stage) {
    const key = logId((value as Fields | undefined)?.ref);
    // Completed checks keep their log across renewals. Only the bounded
    // review can match such a log to its recorded evidence.
    if (!key || checks.has(key)) return;
    const roles = owners.get(key) ?? new Map<Stage, number>();
    roles.set(stage, (roles.get(stage) ?? 0) + 1);
    owners.set(key, roles);
    if (roles.size > 1) conflicts.set(key, new Set());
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

  // Only a unique, verified comparison can retain a log claimed in another
  // role. Check the saved evidence across spells before the requested lookup.
  // Never publish results or pending proofs from this internal pass.
  let inspecting = false;
  function resolve(inspect: () => void) {
    if (!conflicts.size) return;
    inspecting = true;
    inspect();
    inspecting = false;
  }
  function confirm(ref: unknown, stage: Stage) {
    if (!inspecting) return;
    const key = logId(ref);
    if (key) conflicts.get(key)?.add(stage);
  }
  function available(ref: unknown, stage?: Stage) {
    const key = logId(ref);
    if (!key || reserved.has(key)) return false;
    const roles = owners.get(key);
    if (!stage) return !roles;
    if (roles?.get(stage) !== 1) return false;
    const verified = conflicts.get(key);
    return (
      !verified || inspecting || (verified.size === 1 && verified.has(stage))
    );
  }
  return { available, confirm, resolve };
}

export type ReferenceLogs = ReturnType<typeof referenceLogs>;
