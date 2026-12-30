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

// Keep the original key so open slot actions survive an upgrade.
export function resourcePrefix(session: string, target?: string) {
  return (
    prefix(session) + "slots:" + (target === undefined ? "" : target + ":")
  );
}

export function playKey(session: string, reference: string) {
  return prefix(session) + "play:" + reference;
}

export function submittedPlay(session: string) {
  const submissions = new Map<string, string | null>();
  for (const key of personalKeys(session)) {
    if (key.startsWith(playKey(session, "")))
      submissions.set(key, localStorage.getItem(key));
  }
  return submissions;
}

// Only a server-confirmed return to the same account can carry a submitted play operation.
export function restorePlay(previous: string, current: string) {
  for (const key of personalKeys(previous)) {
    if (key.startsWith(resourcePrefix(previous))) {
      const stored = localStorage.getItem(key);
      if (stored)
        localStorage.setItem(
          prefix(current) + key.slice(prefix(previous).length),
          stored,
        );
    }
  }
  for (const [key, operation] of submittedPlay(previous)) {
    if (operation)
      localStorage.setItem(
        prefix(current) + key.slice(prefix(previous).length),
        operation,
      );
  }
}

export async function clearPersonal(id: string) {
  if ("caches" in window) {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((name) => name.startsWith(prefix(id)))
        .map((name) => caches.delete(name)),
    );
  }
  for (const key of personalKeys(id)) localStorage.removeItem(key);
}
export const browserSignOut = {
  pending,
  hasWork(id: string) {
    // Unknown records also require a warning. A cache alone can be discarded.
    return personalKeys(id).some(
      (key) => !key.startsWith(prefix(id) + "cache:"),
    );
  },
  lock(id: string) {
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
