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
