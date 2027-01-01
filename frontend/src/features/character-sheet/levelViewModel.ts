export interface LevelDraft {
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
