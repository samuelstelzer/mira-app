import { inject } from "vue";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";
import { firstSave } from "@/features/character-sheet/application/firstSave";
import type { CharacterDraftViewModel } from "@/features/character-sheet/characterDraftViewModel";

export function useFirstSave() {
  const create = inject(characterSourceKey)?.create;
  if (!create) throw Error("Missing first save provider");
  return async (draft: CharacterDraftViewModel) => {
    const input = firstSave(draft);
    if (input) await create(input);
  };
}
