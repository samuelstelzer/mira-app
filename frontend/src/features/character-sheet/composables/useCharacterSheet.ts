import { computed, inject } from "vue";
import { useQuery } from "@pinia/colada";
import { characterQuery } from "@/features/character-sheet/characterQuery";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";
import { CharacterReadError } from "@/features/character-sheet/ports/characterSource";

export function useCharacterSheet() {
  const source = inject(characterSourceKey);
  if (!source) throw new Error("CharacterSource wurde nicht bereitgestellt.");
  const buildCharacterSheet = createSheetBuilder();
  const { data, error, isLoading, refetch } = useQuery(
    characterQuery(async (signal) => {
      const character = await source.read(signal);
      signal.throwIfAborted();
      // Only replace the cached snapshot once the new sheet can be displayed.
      try {
        return { character, sheet: buildCharacterSheet(character) };
      } catch (error) {
        if (error instanceof RangeError)
          throw new CharacterReadError("integrity");
        throw error;
      }
    }),
  );
  const character = computed(() => data.value && data.value.sheet);
  async function retry() {
    if (!isLoading.value) await refetch();
  }
  const invalid = computed(
    () =>
      error.value instanceof CharacterReadError &&
      error.value.reason === "integrity",
  );
  return { character, error, invalid, isLoading, retry };
}
