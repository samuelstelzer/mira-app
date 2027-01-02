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
  source: { itemId?: string; resultId?: string };
  value: number;
}

export function mapInventory(
  items: readonly Copy[],
  speed?: { steps: readonly Contribution[]; inactive: readonly Contribution[] },
  armor?: {
    items: readonly { id: string; definitionId: string; equipped: boolean }[];
    definitions: readonly {
      id: string;
      armorClass?: { base: number };
      speedBonusFeet?: number;
      armorClassBonus?: number;
    }[];
    steps: readonly Contribution[];
  },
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
      const copy = armor?.items.find((i) => i.id === id);
      const definition = armor?.definitions.find(
        (d) => d.id === copy?.definitionId,
      );
      const protection =
        equipmentBasis &&
        copy &&
        definition &&
        (definition.armorClass || definition.armorClassBonus !== undefined)
          ? {
              active: copy.equipped,
              base: definition.armorClass?.base,
              bonus: definition.armorClassBonus,
              modifiers: definition.armorClass
                ? armor?.steps.flatMap((step) =>
                    step.source.itemId === id && step.source.resultId
                      ? [
                          {
                            ability: step.source.resultId.replace(
                              /Modifier$/,
                              "",
                            ),
                            value: step.value,
                          },
                        ]
                      : [],
                  )
                : undefined,
            }
          : undefined;
      return {
        id,
        armor: protection,
        speed:
          bonuses.get(id) ??
          (copy && definition?.speedBonusFeet !== undefined
            ? { active: copy.equipped, value: definition.speedBonusFeet }
            : undefined),
        ...(equipmentBasis &&
        copy &&
        definition &&
        !speed &&
        definition.speedBonusFeet !== undefined
          ? { missing: "speed" as const }
          : protection && !armor?.steps.length
            ? { missing: "armor" as const }
            : {}),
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
