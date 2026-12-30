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

export function reservation(record: string | null) {
  return record?.match(/^[a-f0-9-]{36}:/)?.[0];
}

// A late denial cannot revoke work started after the request. Recheck access
// if a reservation changed, including a replacement under the same name.
export function damageAtRequest(id: string) {
  const start = prefix(id) + "damage:";
  const keys = () => personalKeys(id).filter((key) => key.startsWith(start));
  const token = (key: string) => reservation(localStorage.getItem(key));
  const before = new Map(keys().map((key) => [key, token(key)]));
  return function forget(excluded: (target: string) => boolean) {
    const removed = new Set<string>();
    const recheck = new Set<string>();
    for (const key of keys()) {
      const [target] = key.slice(start.length).split(":");
      if (!target || !excluded(target)) continue;
      if (!before.has(key) || before.get(key) !== token(key)) {
        recheck.add(target);
        continue;
      }
      localStorage.removeItem(key);
      removed.add(target);
    }
    // Drop each older reservation, even when a peer started a new draft for
    // that character. In that case cover the whole target until reauthorised.
    for (const target of recheck) removed.delete(target);
    return { removed: [...removed], recheck: [...recheck] };
  };
}

export async function clearPersonal(id: string, returning?: string) {
  try {
    if (!("caches" in window)) return;
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((name) => name.startsWith(prefix(id)))
        .map((name) => caches.delete(name)),
    );
  } finally {
    for (const key of personalKeys(id)) {
      // Only a verified timeout return may carry protected drafts forward.
      if (returning && key.startsWith(prefix(id) + "damage:")) continue;
      localStorage.removeItem(key);
    }
  }
}

export function transferDamage(id: string, returning: string) {
  for (const key of personalKeys(id)) {
    const value = localStorage.getItem(key);
    if (!value || !key.startsWith(prefix(id) + "damage:")) continue;
    // Both session references have equal length. Don't require space for a
    // second copy of the ciphertext when returning with storage at quota.
    localStorage.removeItem(key);
    try {
      localStorage.setItem(
        prefix(returning) + key.slice(prefix(id).length),
        value,
      );
    } catch (error) {
      localStorage.setItem(key, value);
      throw error;
    }
  }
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
