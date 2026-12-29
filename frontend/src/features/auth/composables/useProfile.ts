import { computed, inject, onUnmounted, ref, watch } from "vue";
import { useQuery, useQueryCache } from "@pinia/colada";
import { profileSourceKey } from "@/features/auth/profileSourceKey";
import { profileQuery } from "@/features/auth/profileQuery";
import { prepareName } from "@/features/auth/application/prepareName";
import type {
  AccountProfile,
  ProfileDraft,
} from "@/features/auth/ports/profileSource";

export function useProfile() {
  const provided = inject(profileSourceKey);
  if (!provided) throw Error("ProfileSource wurde nicht bereitgestellt.");
  const source = provided;
  const options = profileQuery(source);
  const cache = useQueryCache();
  const { data, error, isLoading, refetch } = useQuery(options);
  const profile = ref<AccountProfile>();
  const draft = ref<ProfileDraft>();
  const state = ref<
    | "idle"
    | "saving"
    | "invalid"
    | "invalidRoles"
    | "saved"
    | "failed"
    | "conflict"
    | "unconfirmed"
    | "checking"
    | "checkFailed"
    | "missing"
    | "confirmed"
    | "storage"
  >("idle");
  const offline = ref(!navigator.onLine);
  const blocked = computed(
    () => state.value === "conflict" || !!draft.value?.operation,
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
      const { draft: restored, ...saved } = current;
      profile.value = saved;
      draft.value = restored;
      if (restored)
        state.value = restored.operation
          ? "unconfirmed"
          : restored.version !== saved.version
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
    const { displayName, player, dungeonMaster, owner, version } =
      profile.value;
    draft.value = { displayName, player, dungeonMaster, owner, version };
    state.value = "idle";
  }
  function change(
    update:
      | Pick<ProfileDraft, "displayName">
      | Pick<ProfileDraft, "player">
      | Pick<ProfileDraft, "dungeonMaster">,
  ) {
    if (!draft.value || saving.value || blocked.value) return;
    if (
      (state.value !== "invalid" || "displayName" in update) &&
      (state.value !== "invalidRoles" || !("displayName" in update))
    )
      state.value = "idle";
    protect({ ...draft.value, ...update });
  }
  function protect(next: ProfileDraft) {
    draft.value = next;
    const input = draft.value;
    void source.protect(input).catch(() => {
      if (draft.value === input && !saving.value && !blocked.value)
        state.value = "storage";
    });
  }
  function revise() {
    if (state.value !== "conflict" || !draft.value || !profile.value) return;
    state.value = "idle";
    protect({ ...draft.value, version: profile.value.version });
  }
  function discardDraft() {
    if (saving.value || draft.value?.operation) return;
    source.discard();
    draft.value = undefined;
    state.value = "idle";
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
    if (
      displayName === profile.value.displayName &&
      pending.player === profile.value.player &&
      pending.dungeonMaster === profile.value.dungeonMaster
    ) {
      discardDraft();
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
    if (result.kind === "unconfirmed") draft.value = edit;
  }
  async function reconcile() {
    const pending = draft.value;
    if (
      !pending?.operation ||
      offline.value ||
      (state.value !== "unconfirmed" &&
        state.value !== "checkFailed" &&
        state.value !== "missing")
    )
      return;
    const repeat = state.value === "missing";
    state.value = "checking";
    const result = await source
      .reconcile(pending.operation, repeat, view.signal)
      .catch(() => ({ kind: "unconfirmed" as const }));
    if (view.signal.aborted) return;
    state.value = result.kind === "unconfirmed" ? "checkFailed" : result.kind;
    if ("profile" in result) profile.value = result.profile;
    if (result.kind === "confirmed") draft.value = undefined;
    if (result.kind === "conflict")
      draft.value = { ...pending, operation: undefined };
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
    revise,
    discardDraft,
    save,
    reconcile,
  };
}
