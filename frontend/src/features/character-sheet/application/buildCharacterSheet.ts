import {
  calculateCharacter,
  previewSpell,
  type CharacterResult,
} from "@mira/character-mechanics";
import type { CharacterData } from "@/features/character-sheet/ports/characterSource";
import { mapCharacterSheet } from "@/features/character-sheet/overview/characterSheetMapper";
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
      spells: mapSpellList(
        data.spells ?? [],
        last.result.spellGrants.map((grant) => ({
          ...grant,
          preview:
            grant.rank && grant.rankDice
              ? {
                  minimum: grant.rank,
                  allowsSlot: grant.allowsSlot,
                  allowsFree: grant.usesPerLongRest !== undefined,
                  calculate: (rank: number, cost: "slot" | "free") =>
                    previewSpell(grant, rank, cost),
                }
              : undefined,
        })),
      ),
    };
  };
}
