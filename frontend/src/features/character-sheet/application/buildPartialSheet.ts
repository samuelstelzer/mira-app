import {
  calculatePartialCharacter,
  partialTotals,
} from "@mira/character-mechanics";
import type { PartialCharacterData } from "@/features/character-sheet/ports/characterSource";
import type { PartialSheetViewModel } from "@/features/character-sheet/partialSheetViewModel";

export function buildPartialSheet({
  name,
  baseAbilities,
  initiative,
  edition,
  origin,
  levels,
}: PartialCharacterData): PartialSheetViewModel {
  return {
    kind: "partial",
    name,
    baseAbilities,
    edition,
    hasLevels: !!levels?.length,
    ...(origin
      ? { hasOrigin: true, totals: partialTotals(baseAbilities, origin) }
      : {}),
    ...calculatePartialCharacter(
      partialTotals(baseAbilities, origin),
      initiative,
    ),
  };
}
