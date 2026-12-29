import { computed, onUnmounted, ref, watch } from "vue";
import type {
  CharacterSource,
  CountDraft,
  CharacterData,
} from "@/features/character-sheet/ports/characterSource";
import {
  parseTotal,
  type CountAction,
} from "@/features/character-sheet/application/countInput";

export function useCountCorrections(
  counts: CharacterSource["counts"],
  rows: () => CharacterData["inventory"] | undefined,
  editable: () => boolean,
  ready: () => boolean,
  covered: () => boolean,
  refresh: () => Promise<void>,
) {
  const drafts = ref<CountDraft[]>([]);
  const sending = ref(new Set<string>());
  const failed = ref(false);
  const saved = ref<{ item: string; total: number }>();
  const confirmed = ref(new Map<string, { basis: string; total: number }>());
  const savedAt = ref<Date>();
  let controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  function row(item: string) {
    return rows()?.find((i) => i.id === item);
  }
  let generation = 0;
  async function load() {
    if (!counts || !rows() || covered()) return false;
    const version = ++generation;
    try {
      const values = await counts.load();
      if (version !== generation || !ready() || controller.signal.aborted)
        return false;
      drafts.value = values;
      failed.value = false;
      return true;
    } catch {
      if (version === generation) failed.value = true;
      return false;
    }
  }
  async function store(item: string, previous?: CountDraft, next?: CountDraft) {
    if (!counts || covered() || controller.signal.aborted) return false;
    try {
      ++generation;
      const persisted = counts.store(item, previous, next);
      drafts.value = drafts.value.filter((d) => d.item !== item);
      if (next) drafts.value.push(next);
      await persisted;
      return true;
    } catch {
      failed.value = true;
      return false;
    }
  }
  function editState(d: CountDraft) {
    if (d.operation)
      return sending.value.has(d.operation)
        ? ("saving" as const)
        : ("unknown" as const);
    const current = row(d.item);
    if (!current?.basis) return "unavailable" as const;
    if (current.basis !== d.basis) return "conflict" as const;
    return d.rejection ?? ("draft" as const);
  }
  const edits = computed(() =>
    drafts.value.map((d) => {
      const state = editState(d);
      return {
        item: d.item,
        before: d.before,
        input: d.input,
        total: parseTotal(d.input),
        state,
      };
    }),
  );
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!covered() && navigator.onLine) void refresh();
    }, 3000);
  }
  async function submit(d: CountDraft) {
    const { operation, item, basis } = d;
    const total = parseTotal(d.input);
    if (
      !counts ||
      !operation ||
      total === undefined ||
      !ready() ||
      sending.value.has(operation)
    )
      return;
    const signal = controller.signal;
    sending.value.add(operation);
    try {
      const result = await counts.submit(
        { operation, item, basis, total },
        signal,
      );
      if (signal.aborted) return;
      if (!drafts.value.some((other) => other.operation === operation)) return;
      if (result !== "saved") {
        await store(item, d, {
          item,
          basis,
          input: d.input,
          before: d.before,
          rejection: result,
        });
        await refresh();
        return;
      }
      // Supersede any read started before confirmation, including a manual refresh.
      savedAt.value = new Date();
      if (await store(item, d)) {
        const current = row(item);
        if (current?.basis === basis)
          confirmed.value.set(item, { basis, total });
        if (current?.basis === basis || (current?.quantity ?? 0) === total)
          saved.value = { item, total };
      }
      await refresh();
    } catch {
      if (!signal.aborted) schedule();
    } finally {
      if (!signal.aborted) sending.value.delete(operation);
    }
  }
  async function act(action: CountAction) {
    const { item, kind } = action;
    const previous = drafts.value.find((d) => d.item === item);
    if (previous?.operation || covered() || failed.value) return;
    saved.value = undefined;
    if (kind === "discard") {
      void store(item, previous);
      return;
    }
    const current = row(item);
    if (!current?.basis || !editable() || (kind !== "edit" && !ready())) return;
    const next = { item, basis: current.basis, before: current.quantity };
    if (kind === "review" && previous) {
      void store(item, previous, { ...next, input: previous.input });
      return;
    }
    if (
      previous &&
      (previous.basis !== current.basis || previous.rejection === "conflict")
    )
      return;
    if (kind === "edit") {
      void store(item, previous, { ...next, input: action.input });
      return;
    }
    if (kind !== "confirm" || !previous || previous.rejection) return;
    const total = parseTotal(previous.input);
    if (total === undefined || total === current.quantity) return;
    const pending = { ...previous, operation: crypto.randomUUID() };
    const signal = controller.signal;
    if ((await store(item, previous, pending)) && !signal.aborted)
      void submit(pending);
  }
  function pause() {
    ++generation;
    controller.abort();
    clearTimeout(timer);
    sending.value.clear();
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
    [rows, ready],
    async () => {
      if (!ready()) return;
      confirmed.value.clear();
      const last = saved.value;
      if (last && (row(last.item)?.quantity ?? 0) !== last.total)
        saved.value = undefined;
      if (await load())
        for (const d of drafts.value) if (d.operation) void submit(d);
    },
    { immediate: true, flush: "post" },
  );
  const stop = counts?.observe(() => {
    if (!covered()) void refresh();
  });
  onUnmounted(() => {
    stop?.();
    pause();
  });
  return {
    edits,
    act,
    saved,
    savedAt,
    confirmed,
    failed,
    pending: computed(() => drafts.value.filter((d) => d.operation).length),
  };
}
