import { ref, shallowRef } from "vue";

export type EntryState = "empty" | "multiple" | "denied" | "expired";

export function personalAccess<SavedEntry>(
  destination?: string,
  channel = new BroadcastChannel("mira-access"),
  discardEntry: () => void = () => {},
  retainDraft: () => boolean = () => false,
) {
  const state = ref<EntryState>();
  // The sheet reports network loss. This notice covers a lost activity response.
  const interrupted = ref(false);
  const loaded = ref(false);
  const revision = ref(0);
  const entryRefresh = ref<"session" | "account">();
  const comparison = shallowRef<{ reference: string; saved: SavedEntry }>();
  const denied = new Set<string>();
  let session: string | undefined;
  let target = destination;
  let generation = 0;
  let deadline = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  // Cancelling the warning remounts the account too, even when offline.
  // Only a backgrounded entry needs a fresh read within the same session.
  let entryHidden = false;
  function reconnect() {
    if (state.value !== "empty") return;
    generation++;
    entryRefresh.value = "session";
  }
  function refreshEntry(id: string) {
    if (disposed || id !== session || state.value !== "empty") return;
    generation++;
    entryRefresh.value = "account";
    revision.value++;
  }
  function visibility() {
    if (document.hidden && state.value === "empty") entryHidden = true;
  }
  document.addEventListener("visibilitychange", visibility);
  let replacement: { id: string; from?: string; until?: number } | undefined;

  function protect(reason: "expired" | "denied", forget = false) {
    generation++;
    loaded.value = false;
    state.value = reason;
    comparison.value = undefined;
    entryRefresh.value = undefined;
    if (reason === "denied" || forget) {
      target = undefined;
      discardEntry();
    }
    if (reason === "expired") {
      clearTimeout(timer);
      deadline = 0;
    }
  }
  function revoke(reason: "expired" | "denied") {
    channel.postMessage({ reason, session, target });
    protect(reason);
  }
  function timeout() {
    channel.postMessage({ reason: "timeout", session, deadline });
    protect("expired");
  }
  function schedule(until: number) {
    // Older reads may have started before activity in another tab.
    if (until <= deadline) return;
    clearTimeout(timer);
    deadline = until;
    if (deadline <= Date.now()) return timeout();
    timer = setTimeout(timeout, deadline - Date.now());
  }
  channel.onmessage = ({ data }) => {
    if (!session) return;
    if (data?.reason === "checked" && data.session !== session) {
      if (data.previous && data.previous !== session) return;
      protect("expired", data.from !== session && data.expired !== session);
    }
    if (session !== data?.session) return;
    if (data.reason === "expired") protect("expired");
    if (state.value === "expired") return;
    if (data.reason === "timeout" && data.deadline >= deadline)
      return protect("expired");
    if (
      (data.reason === "activity" || data.reason === "checked") &&
      Number.isSafeInteger(data.deadline)
    )
      // Clocks in separate tabs can differ slightly. Never exceed four hours locally.
      schedule(Math.min(data.deadline, Date.now() + 14400000));
    if (data.reason === "denied" && typeof data.target === "string") {
      if (target === undefined) denied.add(data.target);
      if (comparison.value?.reference === data.target)
        comparison.value = undefined;
      if (target === data.target) protect("denied");
    }
  };
  function select(id: string, from?: string) {
    if (session === id) return;
    if (session && session !== from) {
      target = undefined;
      discardEntry();
    }
    generation++;
    loaded.value = false;
    denied.clear();
    clearTimeout(timer);
    deadline = 0;
    state.value = undefined;
    session = id;
    comparison.value = undefined;
    entryRefresh.value = undefined;
  }
  function checked(
    current: string | false,
    from?: string,
    expired?: string,
    until?: number,
    previous?: string,
  ) {
    if (disposed) return;
    channel.postMessage({
      reason: "checked",
      session: current,
      from,
      expired,
      previous,
      deadline: until,
    });
    if (!current) {
      if (session) protect("expired", expired !== session);
      return;
    }
    interrupted.value = false;
    if (current !== session) {
      // The old account slot can still be mounted until the query publishes its result.
      if (session) protect("expired", session !== from);
      replacement = { id: current, from, until };
      return;
    }
    if (state.value === "expired") {
      revision.value++;
      state.value = undefined;
    }
    if (until) schedule(until);
    if (entryRefresh.value === "session") refreshEntry(current);
  }
  function bind(id: string) {
    const confirmed = replacement?.id === id ? replacement : undefined;
    select(id, confirmed?.from);
    replacement = undefined;
    if (confirmed?.until) schedule(confirmed.until);
    const bound = ++generation;
    loaded.value = false;
    if ((state.value === "empty" && entryHidden) || state.value === "multiple")
      state.value = undefined;
    return {
      session: id,
      target,
      notify(result: {
        kind: EntryState | "sheet";
        deadline?: number;
        reference?: string;
        saved?: SavedEntry;
      }) {
        if (
          bound !== generation ||
          state.value === "denied" ||
          state.value === "expired"
        )
          return;
        if (result.kind === "denied" || result.kind === "expired")
          return revoke(result.kind);
        if (!result.deadline || result.deadline <= Date.now()) return;
        schedule(result.deadline);
        entryRefresh.value = undefined;
        comparison.value = undefined;
        if (result.kind !== "empty" && retainDraft()) {
          if (
            result.kind === "sheet" &&
            result.reference &&
            !denied.has(result.reference) &&
            result.saved !== undefined
          )
            comparison.value = {
              reference: result.reference,
              saved: result.saved,
            };
          entryHidden = document.hidden;
          state.value = "empty";
          return;
        }
        if (result.kind !== "empty") discardEntry();
        if (result.kind === "sheet" && result.reference) {
          if (denied.has(result.reference)) return protect("denied");
          target = result.reference;
          interrupted.value = false;
          loaded.value = true;
          denied.clear();
        } else if (result.kind !== "sheet") {
          entryHidden = document.hidden;
          state.value = result.kind;
        }
      },
    };
  }
  async function interact(
    record: (
      id: string,
      ref?: string,
    ) => Promise<number | "denied" | "expired">,
  ) {
    if (
      !session ||
      !deadline ||
      state.value === "expired" ||
      state.value === "denied" ||
      document.hidden ||
      !navigator.onLine
    )
      return;
    if (Date.now() >= deadline) return timeout();
    const bound = generation;
    try {
      const result = await record(session, target);
      if (bound !== generation) return;
      if (typeof result !== "number") return revoke(result);
      if (Date.now() >= deadline) return timeout();
      interrupted.value = false;
      schedule(result);
      channel.postMessage({ reason: "activity", session, deadline: result });
    } catch {
      if (bound === generation) interrupted.value = true;
    }
  }
  return {
    comparison,
    reconnect,
    entryRefresh,
    refreshEntry,
    canSave(id: string) {
      return (
        !disposed &&
        session === id &&
        state.value === "empty" &&
        !entryRefresh.value &&
        deadline > Date.now() &&
        !document.hidden
      );
    },
    open(id: string, reference?: string) {
      if (disposed || session !== id || state.value === "denied") return;
      if (reference && denied.has(reference)) return protect("denied");
      // A late save can supersede an entry refresh, never a session lock.
      generation++;
      entryRefresh.value = undefined;
      comparison.value = undefined;
      target = reference;
      discardEntry();
      if (state.value === "expired") return;
      state.value = undefined;
      revision.value++;
    },
    expire(id: string) {
      if (session === id && !disposed) revoke("expired");
    },
    state,
    revision,
    loaded,
    interrupted,
    bind,
    checked,
    interact,
    dispose() {
      document.removeEventListener("visibilitychange", visibility);
      discardEntry();
      comparison.value = undefined;
      disposed = true;
      generation++;
      clearTimeout(timer);
      channel.close();
    },
  };
}
