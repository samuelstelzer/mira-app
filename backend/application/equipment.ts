import { calculateWalkingSpeed } from "@mira/character-mechanics";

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
  definitions: readonly {
    id: string;
    type: string;
    data: Record<string, unknown>;
  }[],
) {
  const current = items.find(({ id }) => id === change.item);
  if (!current) return "unavailable";
  if (!current.equipmentBasis || current.quantity !== 1) return "invalid";
  if (current.equipmentBasis !== change.basis) return "conflict";
  if (current.equipped === change.equipped) return "invalid";
  const species = definitions.find((d) => d.type === "species");
  if (!species || typeof species.data.speedFeet !== "number") return "invalid";
  const itemDefinitions = definitions
    .filter((d) => d.type === "item")
    .map(({ id, data }) => ({
      id,
      speedBonusFeet:
        typeof data.speedBonusFeet === "number"
          ? data.speedBonusFeet
          : undefined,
    }));
  if (
    itemDefinitions.find((d) => d.id === current.definitionId)
      ?.speedBonusFeet === undefined
  )
    return "invalid";
  try {
    calculateWalkingSpeed({
      species: { id: species.id, speedFeet: species.data.speedFeet },
      items: items.map((item) =>
        item === current ? { ...item, equipped: change.equipped } : item,
      ),
      itemDefinitions,
    });
  } catch (error) {
    if (error instanceof RangeError) return "invalid";
    throw error;
  }
  return { equipped: change.equipped };
}
