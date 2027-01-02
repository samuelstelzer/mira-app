import { ref, shallowRef } from "vue";

export type EntryState = "empty" | "multiple" | "denied" | "expired";
type SheetAccess<SavedEntry> =
  | {
      kind: "recheck";
      references: string[];
      excluded: string[];
      sole?: string | null;
    }
  | { kind: "expired" }
  | { kind: "denied"; reference?: string }
  | {
      kind: "empty" | "multiple" | "sheet";
      deadline: number;
      reference?: string;
      saved?: SavedEntry;
      excluded?: string[];
    };

export function personalAccess<SavedEntry>(
  discardPlay: (session: string, target: string) => void,
  destination?: string,
  channel = new BroadcastChannel("mira-access"),
  discardEntry: () => void = () => {},
  retainDraft: () => boolean | "review" = () => false,
) {
  const state = ref<EntryState>();
  // The sheet reports network loss. This notice covers a lost activity response.
  const interrupted = ref(false);
  const loaded = ref(false);
  const revision = ref(0);
  const entryRefresh = ref<"session" | "account">();
  const comparison = shallowRef<{ reference: string; saved: SavedEntry }>();
  const denied = new Set<string>();
  // Intersect peer snapshots while this tab's first target is still unknown.
  // Undefined means no snapshot, null means no common authorised character.
  let sole: string | null | undefined;
  let session: string | undefined;
  let verifyDenial: (() => void) | undefined;
  let target = destination;
  let generation = 0;
  let deadline = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  let interactions = 0;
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
    if (reason === "denied" && session && target) discardPlay(session, target);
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
  function applyDenial(reason: "expired" | "denied") {
    protect(reason);
    // A 401 alone cannot distinguish timeout from revocation.
    if (reason === "expired") verifyDenial?.();
  }
  function revoke(reason: "expired" | "denied") {
    channel.postMessage({ reason, session, target });
    if (!disposed) applyDenial(reason);
  }
  function timeout() {
    channel.postMessage({ reason: "timeout", session, deadline });
    protect("expired");
  }
  function recheckSheet() {
    if (Date.now() >= deadline) return timeout();
    // Remount the bound account without reusing its snapshot or posting activity.
    generation++;
    loaded.value = false;
    revision.value++;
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
    if (data.reason === "expired") return applyDenial("expired");
    if (state.value === "expired") return;
    if (
      data.reason === "ownership" &&
      (!state.value || state.value === "empty") &&
      (data.sole === null || typeof data.sole === "string")
    ) {
      if (comparison.value && comparison.value.reference !== data.sole)
        comparison.value = undefined;
      if (target === undefined) {
        sole = sole === undefined || sole === data.sole ? data.sole : null;
        return;
      }
      if (target === data.sole) return;
      // An open sheet need not have a reservation. Cover it and verify its
      // own target, since this snapshot may predate a newer authorisation.
      return recheckSheet();
    }
    // During reload the adapter may already be reading a draft's target
    // before the first successful snapshot has identified it here.
    if (
      data.reason === "recheck" &&
      !state.value &&
      (!target || data.target === target)
    )
      return recheckSheet();
    if (data.reason === "timeout" && data.deadline >= deadline)
      return protect("expired");
    if (
      (data.reason === "activity" || data.reason === "checked") &&
      Number.isSafeInteger(data.deadline)
    )
      // Clocks in separate tabs can differ slightly. Never exceed four hours locally.
      schedule(Math.min(data.deadline, Date.now() + 14400000));
    if (data.reason === "denied") {
      // An untargeted entry can lose ownership during the server snapshot.
      // It identifies no character. Reauthorise each open sheet independently.
      if (data.target === undefined) {
        if (!state.value) recheckSheet();
        return;
      }
      if (typeof data.target !== "string") return;
      if (target === undefined) {
        denied.add(data.target);
        discardPlay(session, data.target);
      }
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
  function bind(id: string, verify?: () => void) {
    verifyDenial = verify;
    const confirmed = replacement?.id === id ? replacement : undefined;
    select(id, confirmed?.from);
    replacement = undefined;
    if (confirmed?.until) schedule(confirmed.until);
    const bound = ++generation;
    sole = undefined;
    loaded.value = false;
    if ((state.value === "empty" && entryHidden) || state.value === "multiple")
      state.value = undefined;
    return {
      session: id,
      target,
      notify(result: SheetAccess<SavedEntry>) {
        if (
          bound !== generation ||
          state.value === "denied" ||
          state.value === "expired"
        )
          return;
        if (result.kind === "denied" && result.reference)
          target = result.reference;
        if (result.kind === "denied" || result.kind === "expired")
          return revoke(result.kind);
        if (result.kind !== "recheck" && result.deadline <= Date.now()) return;
        for (const removed of result.excluded ?? [])
          channel.postMessage({ reason: "denied", session, target: removed });
        // Only an untargeted empty or single-character entry describes the
        // entire account. Its reservation list can legitimately be empty.
        if (result.kind === "recheck") {
          if (result.sole !== undefined)
            channel.postMessage({
              reason: "ownership",
              session,
              sole: result.sole,
            });
          else
            for (const reference of result.references)
              channel.postMessage({
                reason: "recheck",
                session,
                target: reference,
              });
          return recheckSheet();
        }
        if (result.excluded !== undefined)
          channel.postMessage({
            reason: "ownership",
            session,
            sole: result.reference ?? null,
          });
        schedule(result.deadline);
        entryRefresh.value = undefined;
        comparison.value = undefined;
        const entry = result.kind === "empty" ? false : retainDraft();
        if (entry === true) {
          if (
            result.kind === "sheet" &&
            result.reference &&
            !denied.has(result.reference) &&
            (sole === undefined || sole === result.reference) &&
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
        if (result.kind !== "empty" && entry !== "review") discardEntry();
        if (result.kind === "sheet" && result.reference) {
          if (denied.has(result.reference)) return protect("denied");
          target = result.reference;
          if (sole !== undefined && sole !== target) return recheckSheet();
          sole = undefined;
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
    ) => Promise<number | "denied" | "expired" | "recheck">,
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
    const original = { session, target };
    interactions++;
    try {
      const result = await record(original.session, original.target);
      if (session !== original.session) return;
      if (result === "denied" || result === "recheck") {
        // The adapter has already checked the session and handled storage.
        // Peers may still be displaying the target this tab just left.
        channel.postMessage({ reason: result, ...original });
        if (disposed || target !== original.target || state.value) return;
        return result === "denied" ? protect("denied") : recheckSheet();
      }
      if (result === "expired") return revoke(result);
      if (bound !== generation) return;
      if (Date.now() >= deadline) return timeout();
      interrupted.value = false;
      schedule(result);
      channel.postMessage({ reason: "activity", session, deadline: result });
    } catch {
      if (bound === generation) interrupted.value = true;
    } finally {
      interactions--;
      if (disposed && !interactions) channel.close();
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
    restoreEntry(id: string) {
      if (
        disposed ||
        session !== id ||
        state.value === "denied" ||
        state.value === "expired"
      )
        return;
      target = undefined;
      state.value = "empty";
      refreshEntry(id);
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
      channel.onmessage = null;
      if (!interactions) channel.close();
    },
  };
}
