import type { Abilities } from "@/features/character-sheet/overview/characterSheetViewModel";
type KnownScores = Partial<Record<keyof Abilities, number>>;
export interface PartialSheetViewModel {
  kind: "partial";
  name: string;
  edition: string;
  baseAbilities: KnownScores;
  modifiers: KnownScores;
  initiativeBonus?: number;
}
