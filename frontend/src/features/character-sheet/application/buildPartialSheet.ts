import {
  calculatePartialCharacter,
  partialTotals,
} from "@mira/character-mechanics";
import type { PartialCharacterData } from "@/features/character-sheet/ports/characterSource";
import type { PartialSheetViewModel } from "@/features/character-sheet/partialSheetViewModel";

import { trainingView } from "./training";
export function buildPartialSheet(
  sheet: PartialCharacterData,
): PartialSheetViewModel {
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
  return {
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
          totals: partialTotals(baseAbilities, origin, levels),
        }
      : {}),
    ...calculatePartialCharacter(
      partialTotals(baseAbilities, origin, levels),
      initiative,
    ),
  };
}
