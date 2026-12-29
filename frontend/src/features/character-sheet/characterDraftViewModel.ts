import type { Abilities } from "@/features/character-sheet/overview/characterSheetViewModel";

// Keep unfinished text distinct from confirmed numeric scores.
export type CharacterDraftViewModel = Partial<
  Record<"name" | keyof Abilities, string>
>;
