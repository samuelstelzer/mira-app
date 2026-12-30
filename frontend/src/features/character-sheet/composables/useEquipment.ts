import { computed, onUnmounted, ref, watch } from "vue";
import type {
  CharacterData,
  CharacterSource,
  EquipmentDraft,
} from "@/features/character-sheet/ports/characterSource";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

type EquipmentAction = {
  item: string;
  kind: "prepare" | "confirm" | "review" | "discard";
};

type Sheet = ReturnType<ReturnType<typeof createSheetBuilder>>;

export function useEquipment(
  source: CharacterSource["equipment"],
  snapshot: () => { character: CharacterData; sheet: Sheet } | undefined | null,
  online: () => boolean,
  ready: () => boolean,
  covered: () => boolean,
  refresh: () => Promise<void>,
) {
  const draft = ref<EquipmentDraft>();
  const failed = ref(false);
  const loaded = ref(false);
  const sending = ref<string>();
  const savedAt = ref<Date>();
  const saved = ref<string>();
  const confirmed = ref<EquipmentDraft>();
  let version = 0;
  let controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const buildPreview = createSheetBuilder();
  function target(id: string) {
    return snapshot()?.sheet.inventory.find((row) => row.id === id);
  }
  const preview = computed(() => {
    const data = snapshot()?.character;
    const change = draft.value;
    if (!data || !change || !target(change.item)?.equipmentBasis) return;
    try {
      return buildPreview(data, change);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  });
  const edit = computed(() => {
    const change = draft.value;
    if (!change) return;
    const { item, equipped, before, operation, rejection } = change;
    const row = target(item);
    const current = snapshot()?.sheet.speedFeet;
    const after = preview.value?.speedFeet;
    const state: EquipmentDraft["rejection"] | "draft" | "saving" | "unknown" =
      operation
        ? operation === sending.value
          ? "saving"
          : "unknown"
        : !row?.equipmentBasis || rejection === "unavailable"
          ? "unavailable"
          : row.equipmentBasis !== change.basis
            ? "conflict"
            : (rejection ?? (after === undefined ? "invalid" : "draft"));
    return { item, equipped, before, current, after, state };
  });
  const pending = computed(() => Boolean(draft.value?.operation));
  const provisional = computed(() => {
    const change = draft.value;
    if (
      change?.operation &&
      change.basis === target(change.item)?.equipmentBasis
    )
      return preview.value;
  });
  const applied = computed(() => {
    const change = confirmed.value;
    const data = snapshot()?.character;
    if (data && change && target(change.item)?.equipmentBasis === change.basis)
      return buildPreview(data, change);
  });
  const editable = computed(
    () =>
      !!source && loaded.value && online() && !failed.value && !applied.value,
  );
  const writable = computed(() => editable.value && ready());

  async function store(next?: EquipmentDraft) {
    if (!source || covered() || controller.signal.aborted) return false;
    const generation = ++version;
    const previous = draft.value;
    const signal = controller.signal;
    try {
      const persisted = source.store("equipment", draft.value, next);
      draft.value = next;
      await persisted;
      return generation === version;
    } catch {
      // A refresh may be waiting on this same write after advancing the load version.
      if (
        !signal.aborted &&
        next?.operation &&
        draft.value?.operation === next.operation
      ) {
        draft.value = previous;
        failed.value = true;
      } else if (generation === version) failed.value = true;
      return false;
    }
  }
  async function submit(change: EquipmentDraft) {
    const { operation, item, basis, equipped, before } = change;
    if (!source || !operation || !writable.value || sending.value) return;
    const signal = controller.signal;
    sending.value = operation;
    try {
      const result = await source.submit(
        { item, basis, equipped, operation },
        signal,
      );
      if (signal.aborted || draft.value?.operation !== operation) return;
      if (result === "saved") {
        savedAt.value = new Date();
        confirmed.value = change;
        if (await store()) saved.value = item;
      } else {
        await store({ item, basis, equipped, before, rejection: result });
      }
      if (!signal.aborted) await refresh();
    } catch {
      if (!signal.aborted) {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!covered() && navigator.onLine) void refresh();
        }, 3000);
      }
    } finally {
      if (!signal.aborted) sending.value = undefined;
    }
  }
  async function act({ kind, item }: EquipmentAction) {
    const previous = draft.value;
    if (
      !editable.value ||
      (kind !== "prepare" && !writable.value) ||
      previous?.operation ||
      (previous && previous.item !== item)
    )
      return;
    saved.value = undefined;
    if (kind === "discard" && previous) {
      await store();
      return;
    }
    const row = target(item);
    const before = snapshot()?.sheet.speedFeet;
    if (!row?.equipmentBasis || !row.speed || before === undefined) return;
    const basis = row.equipmentBasis;
    if (kind === "prepare" && !previous) {
      await store({ item, basis, before, equipped: !row.speed.active });
      return;
    }
    if (!previous || previous.equipped === row.speed.active || !preview.value)
      return;
    if (kind === "review" && edit.value?.state !== "unavailable") {
      await store({ item, basis, before, equipped: previous.equipped });
      return;
    }
    if (kind !== "confirm" || edit.value?.state !== "draft") return;
    const change = { ...previous, operation: crypto.randomUUID() };
    if (await store(change)) void submit(change);
  }
  function pause() {
    version++;
    controller.abort();
    clearTimeout(timer);
    sending.value = undefined;
    loaded.value = false;
    draft.value = undefined;
    saved.value = undefined;
    savedAt.value = undefined;
    confirmed.value = undefined;
  }
  watch(
    covered,
    (hidden) => {
      if (hidden) pause();
      else controller = new AbortController();
    },
    { flush: "sync" },
  );
  watch(
    [snapshot, ready],
    async () => {
      if (!source || !ready()) return;
      confirmed.value = undefined;
      const generation = ++version;
      try {
        const [stored] = await source.load();
        if (version !== generation || !ready()) return;
        failed.value = false;
        loaded.value = true;
        draft.value = stored;
        if (stored?.operation) void submit(stored);
      } catch {
        if (version === generation) failed.value = true;
      }
    },
    { immediate: true, flush: "post" },
  );
  const stop = source?.observe(() => {
    if (!covered()) void refresh();
  });
  onUnmounted(() => {
    stop?.();
    pause();
  });
  return {
    edit,
    act,
    pending,
    provisional,
    applied,
    failed,
    editable,
    writable,
    saved,
    savedAt,
  };
}
