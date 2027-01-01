import { computed, ref, watch } from "vue";
import type {
  CharacterData,
  CharacterSource,
  PartialCharacterData,
} from "@/features/character-sheet/ports/characterSource";
import {
  previewScores,
  restoreCorrection,
  scoreDraft,
} from "@/features/character-sheet/application/correction";
import type {
  CorrectionDraft,
  ScoreDraft,
} from "@/features/character-sheet/correctionViewModel";

export function useCorrection(
  source: CharacterSource,
  inputs: () => CharacterData | PartialCharacterData | undefined,
  blocked: () => boolean,
  refresh: () => Promise<void>,
) {
  const draft = ref<CorrectionDraft>();
  const status = ref<
    "storage" | "saving" | "invalid" | "conflict" | "unknown" | "saved"
  >();
  const restoring = ref(false);
  const enabled = computed(() => !!inputs() && !!source.correction);
  const current = computed(() => {
    const data = inputs();
    return data ? scoreDraft(data) : {};
  });
  const preview = computed(() => {
    const data = inputs(),
      value = draft.value;
    if (
      !data ||
      !value ||
      status.value === "invalid" ||
      status.value === "conflict"
    )
      return;
    return previewScores(data, value.fields);
  });
  const locked = computed(() => restoring.value || !!draft.value?.operation);
  const stale = computed(
    () =>
      !!inputs() &&
      !!draft.value &&
      draft.value.basis !== source.correction?.basis,
  );
  const canSubmit = computed(
    () =>
      !!preview.value &&
      !blocked() &&
      !stale.value &&
      !locked.value &&
      status.value !== "storage" &&
      Object.entries({ ...current.value, ...draft.value?.fields }).some(
        ([key]) =>
          Reflect.get(current.value, key) !==
          Reflect.get(draft.value?.fields ?? {}, key),
      ),
  );
  let generation = 0;
  watch(
    enabled,
    async (show, _, cleanup) => {
      const active = ++generation;
      cleanup(() => {
        generation++;
      });
      draft.value = undefined;
      status.value = undefined;
      if (!show || !source.correction) return;
      restoring.value = true;
      try {
        const raw = await source.correction.load();
        if (generation !== active || !raw) return;
        draft.value = restoreCorrection(raw);
        if (draft.value.operation) status.value = "unknown";
      } catch {
        if (generation === active) status.value = "storage";
      } finally {
        if (generation === active) restoring.value = false;
      }
    },
    { immediate: true },
  );
  async function persist(value?: CorrectionDraft) {
    const store = source.correction;
    if (!store || !enabled.value) return false;
    const active = generation;
    try {
      await store.save(value ? JSON.stringify(value) : undefined);
      return active === generation;
    } catch {
      if (active === generation) status.value = "storage";
      return false;
    }
  }
  function begin() {
    const store = source.correction;
    if (!store || draft.value || locked.value || blocked()) return;
    try {
      store.reserve();
    } catch {
      status.value = "storage";
      return;
    }
    const value: CorrectionDraft = {
      kind: "scores",
      basis: store.basis,
      fields: current.value,
      original: current.value,
    };
    draft.value = value;
    status.value = undefined;
    void persist(value);
  }
  function edit(fields: ScoreDraft) {
    if (!draft.value || locked.value) return;
    status.value = undefined;
    draft.value = { ...draft.value, fields };
    void persist(draft.value);
  }
  async function discard() {
    if (locked.value) return;
    if (await persist()) {
      draft.value = undefined;
      status.value = undefined;
    }
  }
  async function submit(repeat = false) {
    const store = source.correction,
      value = draft.value,
      proposal = preview.value;
    if (
      !store ||
      !value ||
      !proposal ||
      blocked() ||
      status.value === "saving" ||
      (repeat ? !value.operation : !canSubmit.value)
    )
      return;
    const active = generation;
    const operation = value.operation ?? store.operation();
    const request = { ...value, operation };
    draft.value = request;
    status.value = "saving";
    if (!repeat && !(await persist(request))) {
      if (generation === active) draft.value = value;
      return;
    }
    if (generation !== active) return;
    if (blocked()) {
      status.value = "unknown";
      return;
    }
    const outcome = await store.submit({
      operation,
      basis: value.basis,
      change: { kind: "scores", baseAbilities: proposal.baseAbilities },
    });
    if (active !== generation) return;
    if (outcome === "blocked" || outcome === "unknown") {
      status.value = "unknown";
      return;
    }
    if (outcome === "saved") {
      if (await persist()) {
        draft.value = undefined;
        status.value = "saved";
      }
    } else {
      const restored = { ...value, operation: undefined };
      draft.value = restored;
      status.value = outcome;
      await persist(restored);
    }
    await refresh();
  }
  watch(
    [inputs, restoring, blocked],
    () => {
      if (
        enabled.value &&
        !restoring.value &&
        !blocked() &&
        status.value === "unknown"
      )
        void submit(true);
    },
    { flush: "post" },
  );
  watch(status, (next, _, cleanup) => {
    if (next !== "unknown") return;
    const timer = setTimeout(refresh, 5000);
    cleanup(() => clearTimeout(timer));
  });
  return {
    draft,
    enabled,
    preview,
    current,
    status,
    locked,
    stale,
    canSubmit,
    begin,
    edit,
    discard,
    submit,
  };
}
