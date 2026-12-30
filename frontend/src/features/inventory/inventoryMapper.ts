import type { InventoryRowViewModel } from "./inventoryRowViewModel";

interface Copy {
  equipmentBasis?: string;
  attuned?: boolean;
  definitionId?: string;
  localName?: string;
  id: string;
  quantity: number;
  basis?: string;
  name?: { de: string; en?: string };
}

interface Contribution {
  source: { itemId?: string };
  value: number;
}

export function mapInventory(
  items: readonly Copy[],
  speed?: { steps: readonly Contribution[]; inactive: readonly Contribution[] },
): InventoryRowViewModel[] {
  const bonuses = new Map<string, { active: boolean; value: number }>();
  for (const active of [true, false]) {
    for (const { source, value } of (active ? speed?.steps : speed?.inactive) ??
      []) {
      if (source.itemId) bonuses.set(source.itemId, { active, value });
    }
  }
  const counts = new Map<string, number>();
  for (const { id } of items) {
    const suffix = id.slice(-6);
    counts.set(suffix, (counts.get(suffix) ?? 0) + 1);
  }
  return items.map(
    ({
      id,
      name,
      quantity,
      basis,
      definitionId,
      localName,
      equipmentBasis,
      attuned,
    }) => {
      const suffix = id.slice(-6);
      return {
        id,
        speed: bonuses.get(id),
        ...(equipmentBasis ? { equipmentBasis, attuned } : {}),
        name,
        quantity,
        ...(basis ? { basis } : {}),
        ...(definitionId ? { definitionId } : {}),
        ...(localName ? { localName } : {}),
        code: counts.get(suffix) === 1 ? suffix : id,
      };
    },
  );
}
