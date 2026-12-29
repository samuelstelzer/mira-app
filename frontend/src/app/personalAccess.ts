import { ref } from "vue";

export type EntryState = "empty" | "multiple" | "denied" | "expired";

// One browser view. A resumed tab must verify the same target even if the
// account's single character was replaced while the tab was asleep.
export function personalAccess(
  destination?: string,
  channel = new BroadcastChannel("mira-access"),
) {
  const state = ref<EntryState>();
  const denied = new Set<string>();
  let session: string | undefined;
  let target = destination;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function protect(reason: "expired" | "denied") {
    clearTimeout(timer);
    state.value = reason;
    target = undefined;
  }
  channel.onmessage = ({ data }) => {
    if (!session) return;
    if (data?.reason === "checked" && data.session !== session)
      protect("expired");
    if (session !== data?.session) return;
    if (data.reason === "expired") protect("expired");
    if (data.reason === "denied" && typeof data.target === "string") {
      // Ordinary entry doesn't know which character is in flight yet.
      if (target === undefined) denied.add(data.target);
      if (target === data.target) protect("denied");
    }
  };
  function revoke(id: string, reason: "expired" | "denied") {
    if (session !== id) return;
    channel.postMessage({ reason, session, target });
    protect(reason);
  }
  function bind(id: string) {
    if (session !== id) {
      if (session) target = undefined;
      denied.clear();
      clearTimeout(timer);
      state.value = undefined;
      session = id;
    } else if (state.value === "empty" || state.value === "multiple")
      state.value = undefined;
    return {
      session: id,
      target,
      notify(result: {
        kind: EntryState | "sheet";
        deadline?: number;
        reference?: string;
      }) {
        if (
          id !== session ||
          state.value === "denied" ||
          state.value === "expired"
        )
          return;
        if (result.kind === "denied" || result.kind === "expired")
          return revoke(id, result.kind);
        if (!result.deadline || result.deadline <= Date.now())
          return revoke(id, "expired");
        clearTimeout(timer);
        timer = setTimeout(
          () => revoke(id, "expired"),
          result.deadline - Date.now(),
        );
        if (result.kind === "sheet" && result.reference) {
          if (denied.has(result.reference)) return protect("denied");
          target = result.reference;
          denied.clear();
        } else if (result.kind !== "sheet") state.value = result.kind;
      },
    };
  }
  return {
    state,
    bind,
    checked(current: string | false) {
      // A newly opened tab can be the first to observe a server-side revocation.
      // Its result can invalidate other views, never authorize one.
      channel.postMessage({ reason: "checked", session: current });
      if (session && session !== current) protect("expired");
    },
    dispose() {
      clearTimeout(timer);
      channel.close();
    },
  };
}
