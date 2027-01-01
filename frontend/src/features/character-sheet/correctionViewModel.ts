import type { Abilities } from "@/features/character-sheet/overview/characterSheetViewModel";
type Ability = keyof Abilities;
export type ScoreDraft = Partial<Record<Ability, string>>;
export interface ScorePreview {
  baseAbilities: Partial<Record<Ability, number>>;
  totals: Partial<Record<Ability, number>>;
  sources: Partial<
    Record<
      Ability,
      {
        kind: "background" | "species" | "level" | "equipment";
        value: number;
        level?: number;
      }[]
    >
  >;
  initiative?: number;
  armor?: number;
  hp?: number;
}
export interface CorrectionDraft {
  basis: string;
  kind: "scores";
  fields: ScoreDraft;
  original: ScoreDraft;
  operation?: string;
}
