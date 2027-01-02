import type { Entry } from "./displayEntries";

export type Kind = NonNullable<Entry["category"]>;
export interface CategoryOption {
  id: Kind;
  count?: number;
}

// Catalogue totals describe browsing. A name query has its own permitted set.
export function categoryOptions(
  available: CategoryOption[],
  matches: readonly { id: string; category: Kind }[] | undefined,
  active?: Kind,
) {
  const counts = new Map(available.map(({ id, count }) => [id, count]));
  if (active && !counts.has(active)) counts.set(active, undefined);
  if (matches) {
    for (const id of counts.keys()) counts.set(id, 0);
    const seen = new Set<string>();
    for (const entry of matches) {
      if (seen.has(entry.id)) continue;
      seen.add(entry.id);
      counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
    }
  }
  return Array.from(counts, ([id, count]) => ({ id, count }));
}
