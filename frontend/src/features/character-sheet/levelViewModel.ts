import type { Abilities } from "@/features/character-sheet/overview/characterSheetViewModel";
type Scores = Partial<Record<keyof Abilities, number>>;
export interface PathChoice {
  levelId: string;
  subclass?: string;
  technique?: string;
  classTechnique?: string;
}
export interface PathView extends PathChoice {
  required?: string;
  reaction?: string;
  language?: string;
  pending: boolean;
  passive?: string;
}
export interface LevelDraft {
  specialization?: PathChoice;
  increaseId?: string;
  increases?: Scores;
  id: string;
  classId: string;
  fixed?: boolean;
  roll: string;
  adjustment: string;
}
export interface LevelSummary {
  total: number;
  proficiency?: number;
  classes: { id: string; count: number; die: number }[];
  grants: { classId: string; level: number; key: string }[];
  unknown: number;
  fixed?: { level: number; amount: number }[];
  recordedMaximum?: number;
  hp?: number;
}
export interface LevelComparison {
  changes: {
    number: number;
    original?: LevelDraft;
    current?: LevelDraft;
    input?: LevelDraft;
  }[];
  rows?: LevelDraft[];
}
export interface LevelView {
  path?: PathView;
  priorPath?: PathView;
  languageSources?: string[];
  levelLimit?: keyof Abilities;
  invalidIncrease?: boolean;
  increase?: {
    levelId?: string;
    rule: { abilities: readonly (keyof Abilities)[]; maximum: number };
    before: Scores;
    issue?: string;
    limitKey?: keyof Abilities;
  };
  comparison?: LevelComparison;
  choices: readonly { id: string; hitDie: number; de: string; en: string }[];
  saved: LevelDraft[];
  protectedIds: string[];
  displaced?: boolean;
  summary?: LevelSummary;
  preview?: LevelSummary;
  canGain?: boolean;
  adjustment?: number;
}
