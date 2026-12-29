import { endSession } from "@/app/api/session";

export const accessKey = "mira:access";
const pendingKey = "mira:sign-out";
const prefix = (id: string) => "mira:personal:" + id + ":";
function personalKeys(id: string) {
  return Object.keys(localStorage).filter((key) => key.startsWith(prefix(id)));
}

// Reserve more than the lock needs while there is still space. The nonce also
// invalidates requests queued before another tab completed sign-out.
const reserved = (value: string | null) => value?.startsWith("ready:") === true;
function pending() {
  const value = localStorage.getItem(pendingKey);
  return reserved(value) ? null : value;
}
export function currentNonce() {
  const current = localStorage.getItem(pendingKey);
  if (current !== null && !reserved(current)) throw Error("Sign-out pending");
  return current;
}
export function reserveSignOut() {
  const current = currentNonce();
  if (current !== null) return current;
  const nonce = ("ready:" + crypto.randomUUID()).padEnd(80, ".");
  localStorage.setItem(pendingKey, nonce);
  return nonce;
}
export function requireCurrent(nonce: string | null) {
  if (localStorage.getItem(pendingKey) !== nonce)
    throw Error("Session changed");
}

const entryPrefix = (id: string) => prefix(id) + "entry:";
// The same-account return moves the request together with the draft markers.
const creationKey = (session: string) => entryPrefix(session) + "creation";
export function hasCreation(session: string) {
  return localStorage.getItem(creationKey(session)) !== null;
}
export async function reserveCreation(session: string, request: string) {
  return navigator.locks.request("mira-sign-out-cleanup", {}, () => {
    const nonce = currentNonce();
    if (localStorage.getItem(accessKey) !== session)
      throw Error("Session changed");
    if (hasCreation(session)) return;
    localStorage.setItem(creationKey(session), request);
    return () => {
      requireCurrent(nonce);
      const key = creationKey(session);
      if (
        localStorage.getItem(accessKey) !== session ||
        localStorage.getItem(key) !== request
      )
        throw Error("Session changed");
      localStorage.removeItem(key);
    };
  });
}
export function entryWarning() {
  const tab = crypto.randomUUID();
  return {
    update(session: string, dirty: boolean) {
      currentNonce();
      if (localStorage.getItem(accessKey) !== session)
        throw Error("Session changed");
      // Reserve the byte before editing. No field value leaves this tab.
      localStorage.setItem(entryPrefix(session) + tab, dirty ? "1" : "0");
    },
    clear() {
      // A peer may already have moved the marker to a replacement session.
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith("mira:personal:") && key.endsWith(":entry:" + tab))
          localStorage.removeItem(key);
      }
    },
  };
}

export async function clearPersonal(id: string, successor?: string) {
  if ("caches" in window) {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((name) => name.startsWith(prefix(id)))
        .map((name) => caches.delete(name)),
    );
  }
  for (const key of personalKeys(id)) {
    if (successor && key.startsWith(entryPrefix(id))) {
      const marker = localStorage.getItem(key);
      if (marker === null) continue;
      // Reuse the old reservation even if the storage quota is exhausted.
      localStorage.removeItem(key);
      try {
        localStorage.setItem(
          entryPrefix(successor) + key.slice(entryPrefix(id).length),
          marker,
        );
      } catch (error) {
        localStorage.setItem(key, marker);
        throw error;
      }
      continue;
    }
    localStorage.removeItem(key);
  }
}
export const browserSignOut = {
  pending,
  hasWork(id: string) {
    // Unknown records also require a warning. A cache alone can be discarded.
    return personalKeys(id).some(
      (key) =>
        !key.startsWith(prefix(id) + "cache:") &&
        !(key.startsWith(entryPrefix(id)) && localStorage.getItem(key) === "0"),
    );
  },
  lock(id: string) {
    const active = localStorage.getItem(accessKey);
    if (active !== null && active !== id) return "stale" as const;
    const existing = pending();
    if (existing && existing !== id) throw Error("Sign-out already pending");
    localStorage.setItem(pendingKey, id);
  },
  async finish(id: string) {
    if (localStorage.getItem(pendingKey) !== id) return false;
    await endSession(id, AbortSignal.timeout(15000));
    // A slow reply must not remove a later lock or newer work.
    return navigator.locks.request("mira-sign-out-cleanup", {}, async () => {
      if (localStorage.getItem(pendingKey) !== id) return false;
      await clearPersonal(id);
      if (localStorage.getItem(accessKey) === id)
        localStorage.removeItem(accessKey);
      localStorage.removeItem(pendingKey);
      return true;
    });
  },
  observe(onLock: (id: string) => void, reset: () => void) {
    function changed(event: StorageEvent) {
      if (event.key !== pendingKey || reserved(event.newValue)) return;
      if (event.newValue) onLock(event.newValue);
      else reset();
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  },
};
