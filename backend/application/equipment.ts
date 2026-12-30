import { calculateCharacterEquipment } from "@mira/character-mechanics";

export interface EquipmentChange {
  item: string;
  basis: string;
  equipped: boolean;
  operation: string;
}

export function equipmentDecision(
  items: readonly {
    id: string;
    definitionId: string;
    equipped: boolean;
    equipmentBasis?: string;
    quantity: number;
  }[],
  change: Omit<EquipmentChange, "operation">,
  input: Omit<Parameters<typeof calculateCharacterEquipment>[0], "items">,
) {
  const current = items.find(({ id }) => id === change.item);
  if (!current) return "unavailable";
  if (!current.equipmentBasis || current.quantity !== 1) return "invalid";
  if (current.equipmentBasis !== change.basis) return "conflict";
  if (current.equipped === change.equipped) return "invalid";
  const definition = input.itemDefinitions.find(
    (d) => d.id === current.definitionId,
  );
  if (
    !definition ||
    (definition.speedBonusFeet === undefined &&
      !definition.armorClass &&
      definition.armorClassBonus === undefined)
  )
    return "invalid";
  try {
    calculateCharacterEquipment({
      ...input,
      items: items.map((item) =>
        item === current ? { ...item, equipped: change.equipped } : item,
      ),
    });
  } catch (error) {
    if (error instanceof RangeError) return "invalid";
    throw error;
  }
  return { equipped: change.equipped };
}
