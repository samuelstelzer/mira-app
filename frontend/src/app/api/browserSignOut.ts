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

export async function clearPersonal(id: string) {
  try {
    if (!("caches" in window)) return;
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((name) => name.startsWith(prefix(id)))
        .map((name) => caches.delete(name)),
    );
  } finally {
    for (const key of personalKeys(id)) localStorage.removeItem(key);
  }
}
function passwordMarkers(id: string) {
  return personalKeys(id).filter((key) =>
    key.startsWith(prefix(id) + "password:"),
  );
}
// Publish before transport so closing the page cannot lose the warning.
// Only a confirmed change supersedes earlier uncertain attempts.
export function beginPasswordChange(id: string) {
  const previous = passwordMarkers(id);
  const marker = prefix(id) + "password:" + crypto.randomUUID();
  localStorage.setItem(marker, "1");
  return (changed: boolean) => {
    localStorage.removeItem(marker);
    if (changed) for (const key of previous) localStorage.removeItem(key);
  };
}
export const browserSignOut = {
  pending,
  openPasswordForm(id: string) {
    currentNonce();
    if (localStorage.getItem(accessKey) !== id) throw Error("Session changed");
    const marker = prefix(id) + "form:" + crypto.randomUUID();
    localStorage.setItem(marker, "1");
    return () => localStorage.removeItem(marker);
  },
  passwordUnconfirmed(id: string) {
    return passwordMarkers(id).length > 0;
  },
  observePassword(id: string, refresh: () => void) {
    function changed(event: StorageEvent) {
      if (
        event.key?.startsWith(prefix(id) + "password:") &&
        event.newValue === null
      )
        refresh();
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  },
  hasWork(id: string) {
    // Unknown records also require a warning. A cache alone can be discarded.
    return personalKeys(id).some(
      (key) => !key.startsWith(prefix(id) + "cache:"),
    );
  },
  lock(id: string) {
    const existing = pending();
    if (existing) return existing === id;
    if (localStorage.getItem(accessKey) !== id) return false;
    localStorage.setItem(pendingKey, id);
    return true;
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
  observe(
    onLock: (id: string) => void,
    reset: () => void,
    replaced: (previous: string) => void,
  ) {
    function changed(event: StorageEvent) {
      if (event.key === accessKey && event.oldValue) replaced(event.oldValue);
      if (event.key !== pendingKey || reserved(event.newValue)) return;
      if (event.newValue) onLock(event.newValue);
      else reset();
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  },
};
