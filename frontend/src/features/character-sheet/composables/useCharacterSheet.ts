import { computed, inject } from "vue";
import { useQuery } from "@pinia/colada";
import { characterQuery } from "@/features/character-sheet/characterQuery";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

export function useCharacterSheet() {
  const source = inject(characterSourceKey);
  if (!source) throw new Error("CharacterSource wurde nicht bereitgestellt.");
  const { data, error, isLoading, refetch } = useQuery(characterQuery(source));
  const buildCharacterSheet = createSheetBuilder();
  const character = computed(
    () => data.value && buildCharacterSheet(data.value),
  );
  async function retry() {
    if (!isLoading.value) await refetch();
  }
  return { character, error, isLoading, retry };
}
