import { computed, inject, onUnmounted, ref, watch } from "vue";
import { useQuery, useQueryCache } from "@pinia/colada";
import {
  characterKey,
  characterQuery,
} from "@/features/character-sheet/characterQuery";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";
import { CharacterReadError } from "@/features/character-sheet/ports/characterSource";

export function useCharacterSheet() {
  const source = inject(characterSourceKey);
  if (!source) throw new Error("CharacterSource wurde nicht bereitgestellt.");
  let buildCharacterSheet = createSheetBuilder();
  const { data, error, state, isLoading, refetch } = useQuery(
    characterQuery(async (signal) => {
      const character = await source.read(signal);
      signal.throwIfAborted();
      // Only replace the cached snapshot once the new sheet can be displayed.
      return {
        character,
        sheet: buildCharacterSheet(character),
        loadedAt: new Date(),
      };
    }),
  );
  const character = computed(() => data.value && data.value.sheet);
  const loadedAt = computed(() => data.value?.loadedAt);
  async function retry() {
    if (!isLoading.value) await refetch();
  }
  const cache = useQueryCache();
  const interrupted = ref(false);
  function disconnect() {
    if (!data.value) return;
    cache.cancelQueries({ key: characterKey, exact: true });
    interrupted.value = true;
  }
  addEventListener("offline", disconnect);
  onUnmounted(() => {
    removeEventListener("offline", disconnect);
    cache.cancelQueries({ key: characterKey, exact: true, active: false });
  });
  watch(state, (result) => {
    interrupted.value = false;
    if (result.data === null) buildCharacterSheet = createSheetBuilder();
  });
  const readFailure = computed(() => {
    if (error.value instanceof CharacterReadError) return error.value.reason;
    if (error.value instanceof RangeError) return "calculation";
    if (error.value) return "unexpected";
    if (data.value === null) return "missing";
    return undefined;
  });
  const problem = computed(() =>
    interrupted.value ? "network" : readFailure.value,
  );
  // Going offline changes the warning, but cannot make invalid data retryable.
  const retryable = computed(() => {
    const reason = readFailure.value;
    if (!reason) return interrupted.value;
    return reason === "network" || reason === "unavailable";
  });

  let delayMs = 2000;
  watch([isLoading, retryable], ([loading, automatic], _, onCleanup) => {
    if (loading) return;
    if (!automatic) {
      delayMs = 2000;
      return;
    }
    const timer = setTimeout(retry, delayMs);
    onCleanup(() => clearTimeout(timer));
    delayMs = Math.min(delayMs * 2, 60_000);
  });
  return { character, loadedAt, problem, isLoading, retry };
}
