import {
  calculateCharacter,
  initialHitDice,
  type CharacterResult,
} from "@mira/character-mechanics";
import type { CharacterData } from "@/features/character-sheet/ports/characterSource";
import { mapCharacterSheet } from "@/features/character-sheet/overview/characterSheetMapper";
import { starStep, featOption } from "./featCost";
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
    const feat = starStep(data.counters);
    return {
      ...mapCharacterSheet(last.result, data),
      counters: data.counters?.filter((pool) => pool !== feat),
      feat: feat
        ? {
            pool: feat,
            allowance: featOption("allowance"),
            slot: featOption("slot"),
          }
        : undefined,
      hitDice: initialHitDice(data.input.levels, data.input.classes).map(
        ({ classId, die, remaining: maximum }) => ({
          classId,
          die,
          maximum,
          recovery: data.hitDiceRecovery,
          source: data.diceSources?.find((d) => d.id === classId),
          remaining:
            data.hitDice?.find((b) => b.classId === classId && b.die === die)
              ?.remaining ?? null,
        }),
      ),
      spellSlots: mapSpellSlots(
        last.result.spellSlots,
        data.slotSources,
        data.slotBalances,
      ),
      spells: mapSpellList(data.spells ?? []),
    };
  };
}
