import type { LevelDraft } from "./levelViewModel";
import type {
  Abilities,
  ArmorDetails,
} from "@/features/character-sheet/overview/characterSheetViewModel";
type Ability = keyof Abilities;
export type ScoreDraft = Partial<Record<Ability, string>>;
export interface ArmorDraft {
  kind: "modifier" | "total" | "calculated";
  value: string;
  source: string;
}
export interface ScorePreview {
  armorDetails?: ArmorDetails;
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
  recordedMaximum?: number;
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
export interface TrainingValue {
  category: "skill" | "save" | "tool" | "other" | "language";
  target: string;
  rank: "none" | "half" | "trained" | "expertise";
  source?: string;
}
export interface Training {
  entries: (TrainingValue & { id: string; acquired: boolean })[];
  grants: (TrainingValue & { source: string })[];
}
export type TrainingEdit =
  | { action: "record" | "gain"; value: TrainingValue }
  | { action: "correct"; id: string; value: TrainingValue }
  | { action: "remove"; id: string };
export interface TrainingView extends Training {
  bonuses: Record<string, number | undefined>;
}
export interface CorrectionDraft {
  basis: string;
  kind: "scores" | "origin" | "training" | "levels" | "gain";
  gain?: LevelDraft;
  originalLevels?: LevelDraft[];
  levels?: LevelDraft[];
  training?: TrainingEdit;
  origin?: OriginDraft;
  originalArmor?: ArmorDraft;
  armor?: ArmorDraft;
  fields: ScoreDraft;
  original: ScoreDraft;
  operation?: string;
  decision?: "conflict" | "reviewed" | "invalid";
}
