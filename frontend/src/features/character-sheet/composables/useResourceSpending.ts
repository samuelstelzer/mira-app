import { validPayment } from "@/features/character-sheet/application/featCost";
import { computed, ref, watch, onUnmounted } from "vue";
import type {
  CharacterData,
  CharacterSource,
  ResourceWork,
} from "@/features/character-sheet/ports/characterSource";
import type {
  ResourceChoice,
  ResourceIntent,
  ResourcePreview,
} from "@/features/character-sheet/resourceChoiceViewModel";
function samePool(a: ResourceChoice, b: ResourceChoice) {
  if (a.counter || b.counter)
    return (
      !!a.counter &&
      a.counter.sourceId === b.counter?.sourceId &&
      a.counter.key === b.counter.key
    );
  if (a.dice || b.dice)
    return (
      !!a.dice &&
      a.dice.classId === b.dice?.classId &&
      a.dice.die === b.dice.die
    );
  return a.rank === b.rank && a.pactSourceId === b.pactSourceId;
}

export function useResourceSpending(
  source: CharacterSource,
  sheet: () => CharacterData | undefined,
  draftBlocked: () => boolean,
  blocked: () => boolean,
  refresh: () => Promise<unknown>,
  reconciliationBlocked: () => boolean = blocked,
) {
  const port = source.resources;
  const work = ref<ResourceWork[]>([]);
  const failed = ref(false);
  // Keep a failed edit visible but separate from the durable, submittable draft.
  const unsaved = ref(new Map<string, string>());
  const sending = new Map<string, AbortController>();
  const pending = computed(() =>
    work.value.some((w) => w.state === "pending" || w.state === "saved"),
  );
  const activationPending = computed(() =>
    work.value.some(
      (w) => w.activate && (w.state === "pending" || w.state === "saved"),
    ),
  );
  const proposal = computed(() => {
    const play = sheet()?.play;
    if (!port || !play) return;
    if (!play.timing)
      return { activate: "start", version: play.operation } as const;
    if (play.timing.status === "paused")
      return { activate: "resume", version: play.timing.transition } as const;
    if (play.slotVersion)
      return { activate: undefined, version: play.slotVersion };
  });
  const active = computed(() => !!proposal.value);
  function findCounter(counter: NonNullable<ResourceChoice["counter"]>) {
    return sheet()?.counters?.find(
      (c) => c.sourceId === counter.sourceId && c.key === counter.key,
    );
  }
  function balance(choice: ResourceWork | ResourceIntent) {
    if (choice.counter) return findCounter(choice.counter)?.remaining;
    const dice = choice.dice;
    if (dice)
      return sheet()?.hitDice?.find(
        (d) => d.classId === dice.classId && d.die === dice.die,
      )?.remaining;
    return sheet()?.slotBalances?.find((b) => samePool(b, choice))?.remaining;
  }
  function matches(w: ResourceWork) {
    const play = sheet()?.play;
    return (
      active.value &&
      validPayment(w, sheet()?.counters) &&
      (!w.feat || !w.activate) &&
      w.operation === play?.operation &&
      w.activate === proposal.value?.activate &&
      w.version === proposal.value?.version &&
      w.remaining === balance(w)
    );
  }
  function sameSession(w: ResourceWork) {
    const play = sheet()?.play;
    return (
      w.operation === play?.operation ||
      (w.activate === "start" &&
        !!play &&
        !play.timing &&
        w.evening === play.number)
    );
  }
  const previews = computed<ResourcePreview[]>(() =>
    work.value.map((w) => ({
      ...w,
      sameSession: sameSession(w),
      unsavedInput: unsaved.value.get(w.id),
      state: w.state === "draft" && !matches(w) ? "rejected" : w.state,
    })),
  );
  function sync(fresh = false) {
    if (!port || !sheet()) return;
    try {
      const current = port.list();
      if (fresh)
        for (const item of current) {
          if (item.state === "saved") port.replace(item, undefined);
        }
      work.value = port.list();
      for (const id of unsaved.value.keys())
        if (!work.value.some((w) => w.id === id && w.state === "draft"))
          unsaved.value.delete(id);
      failed.value = false;
    } catch {
      failed.value = true;
    }
  }
  function replace(previous: ResourceWork | undefined, next?: ResourceWork) {
    try {
      const ok = port?.replace(previous, next);
      sync();
      return ok;
    } catch {
      failed.value = true;
      return false;
    }
  }
  function edit(old: ResourceWork, next: ResourceWork, input: string) {
    if (replace(old, next)) unsaved.value.delete(old.id);
    else if (work.value.some((w) => w.id === old.id && w.state === "draft"))
      unsaved.value.set(old.id, input);
  }
  function clear() {
    for (const controller of sending.values()) controller.abort();
    sending.clear();
    unsaved.value.clear();
    work.value = [];
  }
  const stop = port?.observe((submitted) => {
    if (sheet()) {
      sync();
      if (submitted) void refresh();
    }
  });
  onUnmounted(() => {
    stop?.();
    clear();
  });
  watch(
    sheet,
    (value) => {
      if (!value) clear();
      else sync(true);
    },
    { immediate: true },
  );
  async function send(item: ResourceWork, check: boolean) {
    const unavailable = check ? reconciliationBlocked : blocked;
    if (!port || sending.has(item.id) || unavailable() || !navigator.onLine)
      return;
    const controller = new AbortController();
    const { signal } = controller;
    sending.set(item.id, controller);
    try {
      let result = await port.submit(item, check, signal);
      if (
        result === "ready" &&
        !signal.aborted &&
        !unavailable() &&
        navigator.onLine &&
        matches(item)
      )
        result = await port.submit(item, false, signal);
      if (signal.aborted) return;
      if (result === "confirmed" || result === "rejected")
        replace(item, {
          ...item,
          state: result === "confirmed" ? "saved" : "rejected",
        });
    } catch {
      // Keep the submitted identity until an authorized read and receipt check.
    } finally {
      sending.delete(item.id);
      if (!signal.aborted) await refresh();
    }
  }
  watch([work, reconciliationBlocked], (_, __, cleanup) => {
    if (reconciliationBlocked() || !pending.value) return;
    const timer = setTimeout(() => {
      for (const item of work.value)
        if (item.state === "pending") void send(item, true);
    }, 2000);
    cleanup(() => clearTimeout(timer));
  });
  function act(choice: ResourceIntent) {
    const old = work.value.find((w) => samePool(w, choice));
    // A reference to the same pool must not replace or confirm another action.
    if (old && old.feat !== choice.feat) return;
    if (choice.feat) {
      if (choice.action === "prepare") {
        const previous = work.value.find((w) => w.feat === choice.feat);
        if (
          choice.draftId !== previous?.id ||
          previous !== old ||
          (old?.state === "draft" && matches(old))
        )
          return;
      } else if (!old || choice.draftId !== old.id || choice.action === "edit")
        return;
    }
    if (old?.state === "pending" || old?.state === "saved") return;
    if (choice.action === "discard") {
      if (old) replace(old);
      return;
    }
    const play = sheet()?.play;
    const remaining = balance(choice);
    if (
      !play ||
      !proposal.value ||
      activationPending.value ||
      !remaining ||
      draftBlocked() ||
      (choice.action === "confirm" && blocked()) ||
      !navigator.onLine
    )
      return;
    if (
      (choice.feat || choice.dice || choice.counter) &&
      proposal.value.activate
    )
      return;
    if (!validPayment(choice, sheet()?.counters)) return;
    const counter = choice.counter;
    const pool = counter && findCounter(counter);
    if (
      counter &&
      (!pool ||
        remaining <= (pool.minimum ?? 0) ||
        (counter.linkKey !== undefined &&
          (pool.links.find((l) => l.key === counter.linkKey)?.cost !==
            Number(counter.input) ||
            Number(counter.input) > remaining - (pool.minimum ?? 0))))
    )
      return;
    if (choice.action === "edit") {
      if (
        old?.state === "draft" &&
        old.counter &&
        counter &&
        !counter.linkKey &&
        !old.counter.linkKey &&
        matches(old)
      )
        edit(old, { ...old, counter }, counter.input);
      if (old?.state === "draft" && old.dice && choice.dice && matches(old))
        edit(old, { ...old, dice: choice.dice }, choice.dice.input);
      return;
    }
    if (choice.action === "prepare") {
      if (old && !sameSession(old)) return;
      replace(old, {
        id: crypto.randomUUID(),
        feat: choice.feat,
        operation: play.operation,
        ...proposal.value,
        evening: play.number,
        ...(counter
          ? { counter }
          : choice.dice
            ? { dice: choice.dice }
            : { rank: choice.rank, pactSourceId: choice.pactSourceId }),
        remaining,
        state: "draft",
      });
      return;
    }
    if (
      !old ||
      old.state !== "draft" ||
      !matches(old) ||
      unsaved.value.has(old.id)
    )
      return;
    if (
      old.dice &&
      (!/^[1-9][0-9]*$/.test(old.dice.input) ||
        Number(old.dice.input) > remaining ||
        choice.dice?.input !== old.dice.input)
    )
      return;
    if (
      old.counter &&
      (!counter ||
        counter.linkKey !== old.counter.linkKey ||
        counter.input !== old.counter.input ||
        !/^[1-9][0-9]*$/.test(counter.input) ||
        Number(counter.input) > remaining - (pool?.minimum ?? 0))
    )
      return;
    const submitted: ResourceWork = { ...old, state: "pending" };
    if (replace(old, submitted)) void send(submitted, false);
  }
  return {
    act,
    previews,
    pending,
    activationPending,
    active,
    failed: computed(() => failed.value || unsaved.value.size > 0),
  };
}
