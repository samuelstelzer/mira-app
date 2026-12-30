import type { Report } from "./drafts.ts";

// A withheld range contributes no identifying facts or known extent.
export function inventoryLimit(report: Report) {
  const { result } = report.permissions.inventory;
  if (result !== "usable")
    return { expected: null, reason: "inventory " + result };
  if (report.inventoryBlocker)
    return { expected: null, reason: "recheck inventory" };
}

export function inventoryOutcome<T extends { item: string }>(
  members: T[],
  known: boolean,
  meets: (member: T) => boolean,
) {
  const met: string[] = [];
  const open: string[] = [];
  for (const member of members) (meets(member) ? met : open).push(member.item);
  return {
    met,
    open,
    inapplicable: [],
    counts: { met: met.length, open: open.length, inapplicable: 0 },
    ...(known && { complete: !open.length }),
  };
}
