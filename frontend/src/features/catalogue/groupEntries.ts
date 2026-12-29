import { displayEntries, type Entry } from "./displayEntries";

export type Choice = ReturnType<typeof displayEntries>[number];

export function groupEntries(entries: readonly Entry[], locale: string) {
  const groups = new Map<string, Choice[]>();
  // The first choice in display order also determines the group's position.
  for (const row of displayEntries(entries, locale)) {
    const key = row.conceptId
      ? `concept:${row.category}:${row.conceptId}`
      : `entry:${row.id}`;
    const choices = groups.get(key);
    if (choices) choices.push(row);
    else groups.set(key, [row]);
  }
  return Array.from(groups, ([key, choices]) => {
    const first = choices[0];
    const shared =
      choices.length > 1 &&
      first &&
      choices.every(
        (row) => row.name === first.name && row.language === first.language,
      )
        ? first
        : undefined;
    const reason = shared?.reason;
    const sharedReason =
      reason &&
      choices.every(
        (row) =>
          row.reason?.name === reason.name &&
          row.reason.language === reason.language &&
          row.reason.kind === reason.kind,
      )
        ? reason
        : undefined;
    return { key, choices, shared, sharedReason };
  });
}
