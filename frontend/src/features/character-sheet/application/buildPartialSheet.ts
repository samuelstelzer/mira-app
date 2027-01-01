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
}: PartialCharacterData): PartialSheetViewModel {
  return {
    kind: "partial",
    name,
    baseAbilities,
    edition,
    ...(origin
      ? { hasOrigin: true, totals: partialTotals(baseAbilities, origin) }
      : {}),
    ...calculatePartialCharacter(
      partialTotals(baseAbilities, origin),
      initiative,
    ),
  };
}
