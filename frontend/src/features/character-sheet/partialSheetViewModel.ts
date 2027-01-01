import type { Abilities } from "@/features/character-sheet/overview/characterSheetViewModel";
type KnownScores = Partial<Record<keyof Abilities, number>>;
export interface PartialSheetViewModel {
  kind: "partial";
  name: string;
  edition: string;
  hasOrigin?: boolean;
  totals?: KnownScores;
  baseAbilities: KnownScores;
  modifiers: KnownScores;
  initiativeBonus?: number;
}
