import type { InventoryRowViewModel } from "./inventoryRowViewModel";

interface Copy {
  id: string;
  quantity: number;
  name?: { de: string; en?: string };
}

export function mapInventory(items: readonly Copy[]): InventoryRowViewModel[] {
  const counts = new Map<string, number>();
  for (const { id } of items) {
    const suffix = id.slice(-6);
    counts.set(suffix, (counts.get(suffix) ?? 0) + 1);
  }
  return items.map(({ id, name, quantity }) => {
    const suffix = id.slice(-6);
    return { id, name, quantity, code: counts.get(suffix) === 1 ? suffix : id };
  });
}
