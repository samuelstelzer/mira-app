import { useResourceSpending } from "./useResourceSpending";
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
    return {
      character,
      sheet: buildCharacterSheet(character),
      loadedAt: new Date(),
    };
  }, scope);
  const { data, error, state, isLoading, refetch } = useQuery(() =>
    covered() ? options.covered : options.active,
  );
  const character = computed(() => data.value && data.value.sheet);
  const play = computed(() => data.value?.character.play);
  const outcome = ref<"sending" | "uncertain" | "rejected" | "confirmed">();
  const submittedAction = ref<"start" | "pause" | "resume">();
  const savedAction = computed(() =>
    outcome.value === "confirmed" ? submittedAction.value : undefined,
  );
  const saveState = computed(
    () =>
      outcome.value ??
      (play.value?.changed
        ? "rejected"
        : play.value?.pending
          ? "pending"
          : undefined),
  );
  const pending = computed(() =>
    ["sending", "uncertain", "pending"].includes(saveState.value ?? ""),
  );
  let submission: AbortController | undefined;
  function cancelSave() {
    submission?.abort();
    outcome.value = undefined;
  }
  watch(covered, cancelSave);
  watch(data, (value) => {
    if (!value) cancelSave();
    else if (outcome.value === "confirmed" || outcome.value === "uncertain")
      outcome.value = undefined;
  });
  async function confirmPlay() {
    const current = play.value;
    if (
      !current ||
      !source?.savePlay ||
      covered() ||
      problem.value ||
      isLoading.value ||
      !navigator.onLine ||
      outcome.value === "sending"
    )
      return;
    if (outcome.value === "uncertain" || outcome.value === "confirmed") {
      await retry();
      return;
    }
    submission = new AbortController();
    const { signal } = submission;
    submittedAction.value = !current.timing
      ? "start"
      : current.timing.status === "active"
        ? "pause"
        : "resume";
    outcome.value = "sending";
    const result = await source
      .savePlay(current.operation, signal, current.pending, current.timing)
      .catch(() => "uncertain" as const);
    if (signal.aborted || covered()) return;
    outcome.value = result;
    if (result !== "uncertain") await refetch();
  }
  const loadedAt = computed(() => data.value?.loadedAt);
  async function retry() {
    if (!covered() && !isLoading.value) await refetch();
  }
  const cache = useQueryCache();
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
    cancelSave();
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
  const draftBlocked = computed(
    () => covered() || !!problem.value || pending.value || !!savedAction.value,
  );
  const resourceBlocked = computed(() => draftBlocked.value || isLoading.value);
  const resources = useResourceSpending(
    source,
    () => (covered() ? undefined : data.value?.character),
    () => draftBlocked.value,
    () => resourceBlocked.value,
    refetch,
  );
  // Only an authorized read can turn an unknown result into a retryable proposal.
  let checkDelay = 2000;
  watch(
    [saveState, isLoading, problem, covered],
    ([state, loading, failure, hidden], _, onCleanup) => {
      if (!state || state === "rejected" || state === "confirmed")
        checkDelay = 2000;
      if (
        hidden ||
        loading ||
        failure ||
        (state !== "uncertain" && state !== "pending")
      )
        return;
      const timer = setTimeout(
        () => {
          if (state === "uncertain")
            checkDelay = Math.min(checkDelay * 2, 60000);
          if (saveState.value === state) void confirmPlay();
        },
        state === "uncertain" ? checkDelay : 1500,
      );
      onCleanup(() => clearTimeout(timer));
    },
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
  const savedActivation = computed(
    () =>
      resources.previews.value.find(
        (item) => item.activate && item.state === "saved",
      )?.activate,
  );
  watch(savedActivation, (action) => {
    if (action && outcome.value === "rejected") outcome.value = undefined;
  });
  return {
    play,
    saveState: computed(() =>
      savedActivation.value
        ? "confirmed"
        : resources.activationPending.value
          ? "uncertain"
          : saveState.value,
    ),
    savedAction: computed(() => savedActivation.value ?? savedAction.value),
    confirmPlay,
    pending: computed(() => pending.value || resources.pending.value),
    resourcePending: resources.pending,
    draftBlocked: computed(
      () => draftBlocked.value || resources.activationPending.value,
    ),
    resourceBlocked: computed(
      () => resourceBlocked.value || resources.activationPending.value,
    ),
    slotActive: resources.active,
    resourceFailed: resources.failed,
    resourcePreviews: resources.previews,
    resourceAction: resources.act,
    character,
    loadedAt,
    problem,
    isLoading,
    retry,
  };
}
