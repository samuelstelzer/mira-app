import type { Abilities } from "@/features/character-sheet/overview/characterSheetViewModel";
type KnownScores = Partial<Record<keyof Abilities, number>>;
export interface PartialSheetViewModel {
  kind: "partial";
  name: string;
  recordedMaximum?: number;
  current?: number;
  temporary?: number;
  languages?: { target: string; source?: string }[];
  edition: string;
  hasLevels?: boolean;
  hasOrigin?: boolean;
  totals?: KnownScores;
  baseAbilities: KnownScores;
  modifiers: KnownScores;
  initiativeBonus?: number;
  armorClass?: number;
  speedFeet?: number;
}
