import { validLevelChoices } from "@/features/character-sheet/application/levels";
import { validTraining } from "@/features/character-sheet/application/training";
import { buildPartialSheet } from "@/features/character-sheet/application/buildPartialSheet";
import { computed, inject, onUnmounted, ref, watch } from "vue";
import { useQuery, useQueryCache } from "@pinia/colada";
import { characterQuery } from "@/features/character-sheet/characterQuery";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";
import { CharacterReadError } from "@/features/character-sheet/ports/characterSource";

export function useCharacterSheet(covered: () => boolean = () => false) {
  const source = inject(characterSourceKey);
  if (!source) throw new Error("CharacterSource wurde nicht bereitgestellt.");
  const { scope } = source;
  let buildCharacterSheet = createSheetBuilder();
  const options = characterQuery(async (signal) => {
    const character = await source.read(signal);
    signal.throwIfAborted();
    if (!validTraining(character.training) || !validLevelChoices(character))
      throw new CharacterReadError("contract");
    return {
      character,
      sheet:
        "kind" in character
          ? buildPartialSheet(character)
          : buildCharacterSheet(character),
      loadedAt: new Date(),
    };
  }, scope);
  const { data, error, state, isLoading, refetch } = useQuery(() =>
    covered() ? options.covered : options.active,
  );
  const inputs = computed(() => data.value?.character);
  const character = computed(() => data.value && data.value.sheet);
  const loadedAt = computed(() => data.value?.loadedAt);
  async function retry() {
    if (!covered() && !isLoading.value) await refetch();
  }
  const cache = useQueryCache();
  async function refreshAfterWrite() {
    if (covered()) return;
    if (isLoading.value)
      cache.cancelQueries({ key: options.active.key, exact: true });
    await refetch();
  }
  const interrupted = ref(false);
  function disconnect() {
    if (!data.value) return;
    cache.cancelQueries({ key: options.active.key, exact: true });
    interrupted.value = true;
  }
  addEventListener("offline", disconnect);
  function forgetRead() {
    cache.cancelQueries({
      key: options.active.key,
      exact: true,
      active: false,
    });
    if (scope) {
      for (const entry of cache.getEntries({
        key: options.active.key,
        active: false,
      }))
        cache.remove(entry);
    }
  }
  watch(covered, forgetRead, { flush: "post" });
  onUnmounted(() => {
    removeEventListener("offline", disconnect);
    forgetRead();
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
  return {
    inputs,
    character,
    loadedAt,
    problem,
    isLoading,
    retry,
    refreshAfterWrite,
    source,
  };
}
