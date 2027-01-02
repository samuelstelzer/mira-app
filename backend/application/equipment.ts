import {
  calculateCharacterEquipment,
  calculatePartialEquipment,
  type PartialEquipmentInput,
} from "@mira/character-mechanics";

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
  input:
    | Omit<Parameters<typeof calculateCharacterEquipment>[0], "items">
    | Omit<PartialEquipmentInput, "items">,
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
    const next = items.map((item) =>
      item === current ? { ...item, equipped: change.equipped } : item,
    );
    if ("kind" in input) {
      const field =
        definition.speedBonusFeet === undefined ? "armorClass" : "speedFeet";
      if (
        !calculatePartialEquipment({ ...input, items })[field] ||
        !calculatePartialEquipment({ ...input, items: next })[field]
      )
        return "invalid";
    } else calculateCharacterEquipment({ ...input, items: next });
  } catch (error) {
    if (error instanceof RangeError) return "invalid";
    throw error;
  }
  return { equipped: change.equipped };
}
