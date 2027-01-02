import { computed, onUnmounted, ref, watch } from "vue";
import type {
  CharacterData,
  PartialCharacterData,
  CharacterSource,
  EquipmentDraft,
} from "@/features/character-sheet/ports/characterSource";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

type EquipmentAction = {
  item: string;
  kind: "prepare" | "confirm" | "review" | "discard";
};

import { buildPartialSheet } from "@/features/character-sheet/application/buildPartialSheet";
function equipmentPreview() {
  const build = createSheetBuilder();
  return (
    sheet: CharacterData | PartialCharacterData,
    change:
      | { item: string; equipped: boolean }
      | { item: string; equipped: boolean }[],
  ) =>
    "kind" in sheet
      ? buildPartialSheet(sheet, Array.isArray(change) ? change : [change])
      : build(sheet, change);
}
type Sheet = ReturnType<ReturnType<typeof equipmentPreview>>;

function useEquipmentSlot(
  slot: "equipment" | "armor",
  source: CharacterSource["equipment"],
  snapshot: () =>
    | { character: CharacterData | PartialCharacterData; sheet: Sheet }
    | undefined
    | null,
  online: () => boolean,
  ready: () => boolean,
  covered: () => boolean,
  refresh: () => Promise<void>,
) {
  const draft = ref<EquipmentDraft>();
  const failed = ref(false);
  const loaded = ref(false);
  let sending: string | undefined;
  const unanswered = ref<string>();
  const savedAt = ref<Date>();
  const saved = ref<string>();
  const confirmed = ref<EquipmentDraft>();
  let version = 0;
  let controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const buildPreview = equipmentPreview();
  function target(id: string) {
    return snapshot()?.sheet.inventory.find((row) => row.id === id);
  }
  const preview = computed(() => {
    const data = snapshot()?.character;
    const change = draft.value;
    if (!data || !change) return;
    const row = target(change.item);
    if (!row?.equipmentBasis || !(change.armor ? row.armor : row.speed)) return;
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
    const field = change.armor ? "armorClass" : "speedFeet";
    const current = snapshot()?.sheet[field];
    const after = preview.value?.[field];
    const conflictingItem =
      change.armor && equipped && row?.armor?.base !== undefined
        ? snapshot()?.sheet.inventory.find(
            (other) =>
              other.id !== item &&
              other.armor?.active &&
              other.armor.base !== undefined,
          )?.id
        : undefined;
    const state: EquipmentDraft["rejection"] | "draft" | "saving" | "unknown" =
      operation
        ? operation === unanswered.value
          ? "unknown"
          : "saving"
        : !row?.equipmentBasis || rejection === "unavailable"
          ? "unavailable"
          : row.equipmentBasis !== change.basis
            ? "conflict"
            : (rejection ?? (after === undefined ? "invalid" : "draft"));
    return {
      item,
      equipped,
      before,
      current,
      after,
      state,
      armor: change.armor,
      conflictingItem,
    };
  });
  const pending = computed(() => Boolean(draft.value?.operation));
  const provisional = computed(() => {
    const change = draft.value;
    if (
      change?.operation &&
      change.basis === target(change.item)?.equipmentBasis
    )
      return preview.value ? { change, sheet: preview.value } : undefined;
  });
  const applied = computed(() => {
    const change = confirmed.value;
    const data = snapshot()?.character;
    if (data && change && target(change.item)?.equipmentBasis === change.basis)
      return { change, sheet: buildPreview(data, change) };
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
      const persisted = source.store(slot, draft.value, next);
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
    if (!source || !operation || !writable.value || sending === operation)
      return;
    const signal = controller.signal;
    sending = operation;
    unanswered.value = undefined;
    try {
      const result = await source.submit(
        { item, basis, equipped, operation },
        signal,
        slot,
      );
      if (signal.aborted || draft.value?.operation !== operation) return;
      if (result === "saved") {
        savedAt.value = new Date();
        confirmed.value = change;
        if (await store()) saved.value = item;
      } else {
        await store({
          item,
          basis,
          equipped,
          before,
          armor: change.armor,
          rejection: result,
        });
      }
      if (!signal.aborted) await refresh();
    } catch {
      if (!signal.aborted && draft.value?.operation === operation) {
        unanswered.value = operation;
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!covered() && navigator.onLine) void refresh();
        }, 3000);
      }
    } finally {
      if (!signal.aborted && sending === operation) sending = undefined;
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
    const effect = row?.armor ?? row?.speed;
    const armor = row?.armor ? true : undefined;
    const before = snapshot()?.sheet[armor ? "armorClass" : "speedFeet"];
    if (!row?.equipmentBasis || !effect || before === undefined) return;
    const basis = row.equipmentBasis;
    if (kind === "prepare" && !previous) {
      await store({ item, basis, before, armor, equipped: !effect.active });
      return;
    }
    if (!previous || previous.equipped === effect.active || !preview.value)
      return;
    if (kind === "review" && edit.value?.state !== "unavailable") {
      await store({ item, basis, before, armor, equipped: previous.equipped });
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
    sending = undefined;
    unanswered.value = undefined;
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
        const stored = (await source.load(slot)).find(
          (draft) => Boolean(draft.armor) === (slot === "armor"),
        );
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
  onUnmounted(pause);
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

export function useEquipment(
  source: CharacterSource["equipment"],
  snapshot: () =>
    | { character: CharacterData | PartialCharacterData; sheet: Sheet }
    | undefined
    | null,
  online: () => boolean,
  ready: () => boolean,
  covered: () => boolean,
  refresh: () => Promise<void>,
) {
  const speed = useEquipmentSlot(
    "equipment",
    source,
    snapshot,
    online,
    ready,
    covered,
    refresh,
  );
  const armor = useEquipmentSlot(
    "armor",
    source,
    snapshot,
    online,
    ready,
    covered,
    refresh,
  );
  const slots = [speed, armor];
  const stop = source?.observe(() => {
    if (!covered()) void refresh();
  });
  onUnmounted(() => stop?.());
  const build = equipmentPreview();
  const displayed = computed(() => {
    const current = snapshot();
    const changes = slots.flatMap(
      (slot) => slot.provisional.value ?? slot.applied.value ?? [],
    );
    if (changes.length === 1) return changes[0]?.sheet;
    if (current && changes.length)
      return build(
        current.character,
        changes.map(({ change }) => change),
      );
  });
  return {
    displayed,
    groups: computed(() =>
      slots.map((slot) => ({
        armor: slot === armor,
        edit: slot.edit.value,
        editable: slot.editable.value,
        writable: slot.writable.value,
        provisional: slot.pending.value,
        saved: slot.saved.value,
      })),
    ),
    pending: computed(() => slots.filter((slot) => slot.pending.value).length),
    failed: computed(() => slots.some((slot) => slot.failed.value)),
    savedAt: computed(
      () =>
        slots
          .map((slot) => slot.savedAt.value)
          .sort((a, b) => (b?.getTime() ?? 0) - (a?.getTime() ?? 0))[0],
    ),
    act(action: EquipmentAction) {
      const slot =
        action.kind === "prepare"
          ? snapshot()?.sheet.inventory.find((row) => row.id === action.item)
              ?.armor
            ? armor
            : speed
          : slots.find((slot) => slot.edit.value?.item === action.item);
      return slot?.act(action);
    },
  };
}
