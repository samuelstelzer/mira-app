import { calculatePartialCharacter } from "@mira/character-mechanics";
import type { PartialCharacterData } from "@/features/character-sheet/ports/characterSource";
import type { PartialSheetViewModel } from "@/features/character-sheet/partialSheetViewModel";

export function buildPartialSheet({
  name,
  baseAbilities,
  initiative,
  edition,
}: PartialCharacterData): PartialSheetViewModel {
  return {
    kind: "partial",
    name,
    baseAbilities,
    edition,
    ...calculatePartialCharacter(baseAbilities, initiative),
  };
}
