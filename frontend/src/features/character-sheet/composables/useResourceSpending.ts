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
) {
  const port = source.resources;
  const work = ref<ResourceWork[]>([]);
  const failed = ref(false);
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
  function balance(choice: ResourceWork | ResourceIntent) {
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
  function clear() {
    for (const controller of sending.values()) controller.abort();
    sending.clear();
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
    if (!port || sending.has(item.id) || blocked() || !navigator.onLine) return;
    const controller = new AbortController();
    const { signal } = controller;
    sending.set(item.id, controller);
    try {
      let result = await port.submit(item, check, signal);
      if (
        result === "ready" &&
        !signal.aborted &&
        !blocked() &&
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
  watch([work, blocked], (_, __, cleanup) => {
    if (blocked() || !pending.value) return;
    const timer = setTimeout(() => {
      for (const item of work.value)
        if (item.state === "pending") void send(item, true);
    }, 2000);
    cleanup(() => clearTimeout(timer));
  });
  function act(choice: ResourceIntent) {
    const old = work.value.find((w) => samePool(w, choice));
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
    if (choice.dice && proposal.value.activate) return;
    if (choice.action === "edit") {
      if (old?.state === "draft" && old.dice && choice.dice && matches(old))
        replace(old, { ...old, dice: choice.dice });
      return;
    }
    if (choice.action === "prepare") {
      if (old && !sameSession(old)) return;
      replace(old, {
        id: crypto.randomUUID(),
        operation: play.operation,
        ...proposal.value,
        evening: play.number,
        ...(choice.dice
          ? { dice: choice.dice }
          : { rank: choice.rank, pactSourceId: choice.pactSourceId }),
        remaining,
        state: "draft",
      });
      return;
    }
    if (!old || old.state !== "draft" || !matches(old)) return;
    if (
      old.dice &&
      (!/^[1-9][0-9]*$/.test(old.dice.input) ||
        Number(old.dice.input) > remaining ||
        choice.dice?.input !== old.dice.input)
    )
      return;
    const submitted: ResourceWork = { ...old, state: "pending" };
    if (replace(old, submitted)) void send(submitted, false);
  }
  return { act, previews, pending, activationPending, active, failed };
}
