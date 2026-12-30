import { computed, onUnmounted, ref, watch } from "vue";
import type {
  CharacterSource,
  CountDraft,
  CharacterData,
} from "@/features/character-sheet/ports/characterSource";
import {
  resultingTotal,
  type CountAction,
} from "@/features/character-sheet/application/countInput";

export function useCountCorrections(
  counts: CharacterSource["counts"],
  rows: () => CharacterData["inventory"] | undefined,
  options: () => CharacterData["itemOptions"],
  editable: () => boolean,
  ready: () => boolean,
  covered: () => boolean,
  refresh: () => Promise<void>,
) {
  const drafts = ref<CountDraft[]>([]);
  const sending = ref(new Set<string>());
  const failed = ref(false);
  const saved = ref<{ item: string; total: number; awaitingRead?: boolean }>();
  const confirmed = ref(new Map<string, { basis: string; total: number }>());
  const created = ref<
    Array<CharacterData["inventory"][number] & { code: string }>
  >([]);
  const savedAt = ref<Date>();
  let controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  function row(item: string) {
    return rows()?.find((i) => i.id === item);
  }
  function target(item: string, definitionId?: string) {
    if (!definitionId) return row(item);
    const option = options()?.find((o) => o.id === definitionId);
    if (!option) return;
    if (item.startsWith("new:"))
      return {
        quantity: 0,
        basis: option.basis,
        individual: option.stackable
          ? undefined
          : {
              name: option.name,
              origin: option.origin,
              edition: option.edition,
            },
      };
    const current = row(item);
    return current?.definitionId === definitionId ? current : undefined;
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
    const current = target(d.item, d.definitionId);
    if (
      !current?.basis ||
      Boolean(d.individual) !==
        Boolean("individual" in current && current.individual)
    )
      return "unavailable" as const;
    if (current.basis !== d.basis) return "conflict" as const;
    return d.rejection ?? ("draft" as const);
  }
  const edits = computed(() =>
    drafts.value.map((d) => {
      const state = editState(d);
      return {
        item: d.item,
        individual: d.individual,
        creating: d.item.startsWith("new:"),
        before: d.before,
        input: d.input,
        definitionId: d.definitionId,
        total: resultingTotal(d),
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
  async function submit(d: CountDraft, recovering = false) {
    const { operation, item, basis, definitionId } = d;
    const creating = item.startsWith("new:");
    const total = resultingTotal(d);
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
        {
          operation,
          ...(creating ? { item: "new", draftKey: item } : { item }),
          basis,
          ...(definitionId
            ? { definitionId, amount: total - d.before }
            : { total }),
        },
        signal,
      );
      if (signal.aborted) return;
      if (!drafts.value.some((other) => other.operation === operation)) return;
      if (typeof result === "string" && result !== "saved") {
        await store(item, d, {
          item,
          basis,
          definitionId,
          input: d.input,
          individual: d.individual,
          before: d.before,
          rejection: result,
        });
        await refresh();
        return;
      }
      // Supersede any read started before confirmation, including a manual refresh.
      savedAt.value = new Date();
      if (await store(item, d)) {
        const id = typeof result === "object" ? result.item : item;
        const current = row(id);
        const option = options()?.find((o) => o.id === definitionId);
        if (!recovering && creating && !current && option?.basis === basis)
          created.value.push({
            id,
            code: id,
            quantity: total,
            name: option.name,
            definitionId,
          });
        if (current?.basis === basis && !creating)
          confirmed.value.set(id, { basis, total });
        if (current?.basis === basis || (current?.quantity ?? 0) === total)
          saved.value = { item: id, total };
        // A receipt can outlive the item. Acknowledge it without restoring a removed row.
        if (creating && !current)
          saved.value = { item: id, total, awaitingRead: recovering };
      }
      await refresh();
    } catch {
      if (!signal.aborted) schedule();
    } finally {
      if (!signal.aborted) sending.value.delete(operation);
    }
  }
  async function act(action: CountAction) {
    const { kind } = action;
    let item = action.item;
    if (kind === "edit" && item === "new") {
      const option = options()?.find((o) => o.id === action.definitionId);
      if (
        !option ||
        drafts.value.some(
          (d) => d.item.startsWith("new:") && d.definitionId === option.id,
        )
      )
        return;
      item = "new:" + option.basis;
    }
    const previous = drafts.value.find((d) => d.item === item);
    if (previous?.operation || covered() || failed.value) return;
    saved.value = undefined;
    if (kind === "discard") {
      void store(item, previous);
      return;
    }
    const definitionId =
      previous?.definitionId ??
      (kind === "edit" ? action.definitionId : undefined);
    const current = target(item, definitionId);
    if (!current?.basis || !editable() || (kind !== "edit" && !ready())) return;
    const individual = "individual" in current ? current.individual : undefined;
    if (previous && Boolean(previous.individual) !== Boolean(individual))
      return;
    if (individual && kind === "edit" && action.input !== "1") return;
    const next = {
      ...(individual ? { individual } : {}),
      item,
      basis: current.basis,
      before: current.quantity,
      definitionId,
    };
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
    const total = resultingTotal(previous);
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
      created.value = [];
      const last = saved.value;
      if (last && (row(last.item)?.quantity ?? 0) !== last.total)
        saved.value = undefined;
      else if (last?.awaitingRead)
        saved.value = { item: last.item, total: last.total };
      if (await load())
        for (const d of drafts.value) if (d.operation) void submit(d, true);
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
    created,
    failed,
    pending: computed(() => drafts.value.filter((d) => d.operation).length),
  };
}
