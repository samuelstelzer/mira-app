import {
  calculateCharacter,
  type CharacterResult,
} from "@mira/character-mechanics";
import type { CharacterData } from "@/features/character-sheet/ports/characterSource";
import { mapCharacterSheet } from "@/features/character-sheet/overview/characterSheetMapper";
import { mapSpellList } from "@/features/spells";
import { mapMovement } from "@/features/character-sheet/movementMapper";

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
      reference: data.reference,
      movement: mapMovement(last.result.speedFeet, data),
      spells: mapSpellList(data.spells ?? []),
    };
  };
}
