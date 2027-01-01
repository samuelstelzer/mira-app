import type { LevelDraft } from "./levelViewModel";
import type { Abilities } from "@/features/character-sheet/overview/characterSheetViewModel";

// Keep unfinished text distinct from confirmed numeric scores.
export type CharacterDraftViewModel = Partial<
  Record<"name" | keyof Abilities, string>
> & { rules?: boolean; levels?: LevelDraft[] };
export interface SavedEntryViewModel {
  name: string;
  baseAbilities: Partial<Record<keyof Abilities, number>>;
}
export type SaveStateViewModel =
  | "peer"
  | "refreshing"
  | "saving"
  | "unknown"
  | "conflict"
  | "invalid"
  | "rules"
  | "offline"
  | "storage";
