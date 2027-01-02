import {
  calculatePartialCharacter,
  calculatePartialEquipment,
  partialTotals,
} from "@mira/character-mechanics";
import type { PartialCharacterData } from "@/features/character-sheet/ports/characterSource";
import type { PartialSheetViewModel } from "@/features/character-sheet/partialSheetViewModel";

import { mapInventory } from "@/features/inventory";
import { trainingView } from "./training";
export function buildPartialSheet(
  sheet: PartialCharacterData,
  changes: { item: string; equipped: boolean }[] = [],
) {
  const {
    name,
    baseAbilities,
    initiative,
    edition,
    origin,
    levels,
    recordedMaximum,
    health,
  } = sheet;
  const training = trainingView(sheet);
  const totals = partialTotals(baseAbilities, origin, levels);
  const items =
    sheet.equipment?.items.map((i) => {
      const change = changes.find((c) => c.item === i.id);
      return change ? { ...i, equipped: change.equipped } : i;
    }) ?? [];
  const result =
    sheet.equipment &&
    calculatePartialEquipment({
      kind: "partial",
      ...sheet.equipment,
      items,
      totals,
    });
  const inventory = mapInventory(sheet.inventory ?? [], result?.speedFeet, {
    items,
    definitions: sheet.equipment?.itemDefinitions ?? [],
    steps: result?.armorClass?.steps ?? [],
  });
  for (const row of inventory) {
    if (row.armor?.base === undefined || !sheet.equipment) continue;
    const formula = row.armor.active
      ? sheet.equipment.rules.armorClass.unarmored
      : sheet.equipment.itemDefinitions.find((d) => d.id === row.definitionId)
          ?.armorClass;
    if (formula?.modifiers.some(({ ability }) => totals[ability] === undefined))
      row.missing = "armor";
  }
  const partial: PartialSheetViewModel = {
    kind: "partial",
    name,
    baseAbilities,
    edition,
    recordedMaximum,
    current: health?.current,
    temporary: health?.temporary,
    languages:
      training &&
      [...training.entries, ...training.grants]
        .filter((e) => e.category === "language")
        .map(({ target, source }) => ({ target, source })),
    hasLevels: !!levels?.length,
    ...(origin || levels?.some((row) => row.feat)
      ? {
          hasOrigin: !!origin,
          totals,
        }
      : {}),
    ...calculatePartialCharacter(totals, initiative),
  };
  return {
    ...partial,
    inventory,
    itemOptions: sheet.itemOptions,
    armorClass: result?.armorClass?.value,
    speedFeet: result?.speedFeet?.value,
  };
}
