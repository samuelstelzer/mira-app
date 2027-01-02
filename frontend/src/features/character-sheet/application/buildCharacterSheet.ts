import {
  calculateCharacter,
  type CharacterResult,
} from "@mira/character-mechanics";
import type { CharacterData } from "@/features/character-sheet/ports/characterSource";
import { mapCharacterSheet } from "@/features/character-sheet/overview/characterSheetMapper";
import { mapInventory } from "@/features/inventory";
import { mapSpellList } from "@/features/spells";

// Each open sheet owns one calculation. The adapter supplies plain JSON values
// in a stable field order, but a refresh gives them new object identities.
type Change = { item: string; equipped: boolean };
export function createSheetBuilder() {
  let last: { key: string; result: CharacterResult } | undefined;
  return function buildCharacterSheet(
    data: CharacterData,
    change?: Change | Change[],
  ) {
    const input = change
      ? {
          ...data.input,
          items: data.input.items.map((item) => {
            const desired = Array.isArray(change)
              ? change.find((c) => c.item === item.id)
              : change;
            return desired?.item === item.id
              ? { ...item, equipped: desired.equipped }
              : item;
          }),
        }
      : data.input;
    const key = JSON.stringify(input);
    if (last?.key !== key) last = { key, result: calculateCharacter(input) };
    return {
      ...mapCharacterSheet(last.result, data),
      inventory: mapInventory(data.inventory, last.result.speedFeet, {
        items: input.items,
        definitions: input.itemDefinitions,
        steps: last.result.armorClass.steps,
      }),
      itemOptions: data.itemOptions,
      spells: mapSpellList(data.spells ?? []),
    };
  };
}
