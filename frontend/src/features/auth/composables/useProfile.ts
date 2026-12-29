import { computed, inject, onUnmounted, ref, watch } from "vue";
import { useQuery, useQueryCache } from "@pinia/colada";
import { profileSourceKey } from "@/features/auth/profileSourceKey";
import { profileQuery } from "@/features/auth/profileQuery";
import { prepareName } from "@/features/auth/application/prepareName";
import type {
  AccountProfile,
  NameDraft,
} from "@/features/auth/ports/profileSource";

export function useProfile() {
  const provided = inject(profileSourceKey);
  if (!provided) throw Error("ProfileSource wurde nicht bereitgestellt.");
  const source = provided;
  const options = profileQuery(source);
  const cache = useQueryCache();
  const { data, error, isLoading, refetch } = useQuery(options);
  const profile = ref<AccountProfile>();
  const draft = ref<NameDraft>();
  const state = ref<
    | "idle"
    | "saving"
    | "invalid"
    | "saved"
    | "failed"
    | "conflict"
    | "unconfirmed"
    | "storage"
  >("idle");
  const offline = ref(!navigator.onLine);
  const blocked = computed(
    () => state.value === "conflict" || state.value === "unconfirmed",
  );
  const saving = computed(() => state.value === "saving");
  const view = new AbortController();
  function connectivity() {
    offline.value = !navigator.onLine;
  }
  addEventListener("online", connectivity);
  addEventListener("offline", connectivity);
  watch(
    data,
    (current) => {
      if (!current) return;
      profile.value = current;
      draft.value = current.draft;
      if (current.draft)
        state.value = current.draft.operation
          ? "unconfirmed"
          : current.draft.version !== current.version
            ? "conflict"
            : "idle";
    },
    { immediate: true },
  );
  onUnmounted(() => {
    view.abort();
    removeEventListener("online", connectivity);
    removeEventListener("offline", connectivity);
    const entry = cache.get(options.key);
    if (entry) {
      cache.cancel(entry);
      cache.remove(entry);
    }
  });
  function edit() {
    if (!profile.value || draft.value) return;
    try {
      source.reserve();
    } catch {
      state.value = "storage";
      return;
    }
    const { displayName, owner, version } = profile.value;
    draft.value = { displayName, owner, version };
    state.value = "idle";
  }
  function change(displayName: string) {
    if (!draft.value || saving.value || blocked.value) return;
    state.value = "idle";
    draft.value = { ...draft.value, displayName };
    const input = draft.value;
    void source.protect(input).catch(() => {
      if (draft.value === input && state.value === "idle")
        state.value = "storage";
    });
  }
  function cancel() {
    if (saving.value || blocked.value) return;
    source.discard();
    draft.value = undefined;
  }
  async function save() {
    const pending = draft.value;
    if (
      !pending ||
      saving.value ||
      blocked.value ||
      offline.value ||
      !profile.value
    )
      return;
    const displayName = prepareName(pending.displayName);
    if (!displayName) {
      state.value = "invalid";
      return;
    }
    if (displayName === profile.value.displayName) {
      cancel();
      state.value = "idle";
      return;
    }
    state.value = "saving";
    const edit = { ...pending, operation: crypto.randomUUID() };
    const result = await source
      .save(edit, view.signal)
      .catch(() => ({ kind: "unconfirmed" as const }));
    if (view.signal.aborted) return;
    state.value = result.kind;
    if ("profile" in result) profile.value = result.profile;
    if (result.kind === "saved") draft.value = undefined;
  }
  return {
    profile,
    error,
    isLoading,
    retry: refetch,
    state,
    draft,
    saving,
    blocked,
    offline,
    edit,
    change,
    cancel,
    save,
  };
}
