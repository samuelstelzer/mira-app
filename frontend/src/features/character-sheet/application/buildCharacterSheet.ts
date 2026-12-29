import {
  calculateCharacter,
  type CharacterResult,
} from "@mira/character-mechanics";
import type { CharacterData } from "@/features/character-sheet/ports/characterSource";
import { mapCharacterSheet } from "@/features/character-sheet/overview/characterSheetMapper";
import { mapSpellSlots } from "@/features/resources";
import { mapSpellList } from "@/features/spells";

// Each open sheet owns one calculation. The adapter supplies plain JSON values
// in a stable field order, but a refresh gives them new object identities.
export function createSheetBuilder() {
  let last: { key: string; result: CharacterResult } | undefined;
  return function buildCharacterSheet(data: CharacterData) {
    const key = JSON.stringify(data.input);
    if (last?.key !== key)
      last = { key, result: calculateCharacter(data.input) };
    return {
      ...mapCharacterSheet(last.result, data),
      spellSlots: mapSpellSlots(
        last.result.spellSlots,
        data.slotSources,
        data.slotBalances,
      ),
      spells: mapSpellList(data.spells ?? []),
    };
  };
}
