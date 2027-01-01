import { computed } from "vue";
import { levelView } from "@/features/character-sheet/application/levels";
import type { CharacterDraftViewModel } from "@/features/character-sheet/characterDraftViewModel";
export function useEntryLevels(draft: () => CharacterDraftViewModel) {
  return computed(() => levelView(draft().levels));
}
