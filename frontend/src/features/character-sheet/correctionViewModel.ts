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
  speed?: number;
  armor?: number;
  hp?: number;
}
export interface OriginDraft {
  creationRules: "2014" | "2024" | "";
  speciesId: string;
  backgroundId: string;
  featId?: string;
  increases: Partial<Record<Ability, number>>;
}
export interface OriginOption {
  id: string;
  type: "species" | "background" | "feat";
  edition: string;
  speedFeet?: number;
  darkvision?: boolean;
}
export interface OriginGuidance {
  issue?: string;
  limitKey?: Ability;
  offerFeat: boolean;
  darkvision: boolean;
  rule: {
    abilities: readonly Ability[];
    allowedDistributions: readonly (readonly number[])[];
    maximum: number;
  };
}
export interface CorrectionDraft {
  basis: string;
  kind: "scores" | "origin";
  origin?: OriginDraft;
  fields: ScoreDraft;
  original: ScoreDraft;
  operation?: string;
}
