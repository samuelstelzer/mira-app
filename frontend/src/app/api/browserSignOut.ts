import { protectedInput } from "./protectedInput";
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

const entryPrefix = (id: string) => prefix(id) + "entry:";
// The same-account return moves the request together with the draft markers.
const creationKey = (session: string) => entryPrefix(session) + "creation";
export function hasCreation(session: string) {
  return localStorage.getItem(creationKey(session)) !== null;
}
export function pendingCreation(session: string, original?: string) {
  const nonce = currentNonce();
  const key = creationKey(session);
  const stored = localStorage.getItem(key);
  const raw = original ?? stored;
  if (raw === null) return;
  // A peer may have settled our submission. Its receipt remains readable,
  // but only the live reservation permits a write or removal.
  const reserved = stored === raw;
  function verify() {
    requireCurrent(nonce);
    if (
      localStorage.getItem(accessKey) !== session ||
      localStorage.getItem(key) !== stored
    )
      throw Error("Session changed");
  }
  verify();
  return {
    raw,
    reserved,
    verify,
    clear() {
      verify();
      if (!reserved) return;
      localStorage.removeItem(key);
    },
  };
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

export function reservation(record: string | null) {
  return record?.match(/^[a-f0-9-]{36}:/)?.[0];
}

export function submittedRecord(key: string) {
  const value = localStorage.getItem(key);
  const id = reservation(value);
  return id && value?.startsWith(id + "!") ? value : undefined;
}
export function submittedCorrections(session: string) {
  return personalKeys(session).filter(
    (key) =>
      key.startsWith(prefix(session) + "correction:") && submittedRecord(key),
  );
}
function sheetRecord(id: string, key: string) {
  return (
    key.startsWith(prefix(id) + "damage:") ||
    key.startsWith(prefix(id) + "correction:")
  );
}
// A late denial cannot revoke work started after the request. Recheck access
// if a reservation changed, including a replacement under the same name.
export function damageAtRequest(id: string) {
  const keys = () => personalKeys(id).filter((key) => sheetRecord(id, key));
  const token = (key: string) => reservation(localStorage.getItem(key));
  const before = new Map(keys().map((key) => [key, token(key)]));
  return function forget(excluded: (target: string) => boolean) {
    const removed = new Set<string>();
    const recheck = new Set<string>();
    for (const key of keys()) {
      const [target] = key.slice(prefix(id).length).split(":").slice(1);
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

export async function clearPersonal(
  id: string,
  returning?: string,
  keepSubmissions = false,
) {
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
      if (
        keepSubmissions &&
        (key === creationKey(id) ||
          (key.startsWith(prefix(id) + "correction:") && submittedRecord(key)))
      )
        continue;
      // Only a verified timeout return may carry protected drafts forward.
      if (
        returning &&
        (sheetRecord(id, key) ||
          key.startsWith(playKey(id, "")) ||
          key.startsWith(resourcePrefix(id)) ||
          key.startsWith(entryPrefix(id)))
      )
        continue;
      localStorage.removeItem(key);
    }
  }
}

export async function transferSubmissions(
  id: string,
  next: string,
  prior: string,
  secret: string,
  signal: AbortSignal,
) {
  const nonce = currentNonce();
  const records = submittedCorrections(id);
  if (hasCreation(id)) records.push(creationKey(id));
  // Finish all asynchronous work before moving any record. A failed transfer
  // must be retryable with the predecessor reference, even with multiple tabs.
  const moves = [];
  for (const key of records) {
    const value = localStorage.getItem(key);
    if (!value) throw Error("Missing submission");
    const marker = key === creationKey(id) ? "" : reservation(value) + "!";
    if (!value.startsWith(marker)) throw Error("Submission changed");
    const raw = await protectedInput(prior).decrypt(
      value.slice(marker.length).trim(),
    );
    const sealed = await protectedInput(secret).encrypt(raw);
    moves.push({
      key,
      value,
      destination: prefix(next) + key.slice(prefix(id).length),
      replacement: marker + sealed,
    });
  }
  requireCurrent(nonce);
  signal.throwIfAborted();
  if (
    localStorage.getItem(accessKey) !== id ||
    moves.some(
      ({ key, value, destination }) =>
        localStorage.getItem(key) !== value ||
        localStorage.getItem(destination) !== null,
    )
  )
    throw Error("Submission changed");
  const moved = [];
  try {
    for (const move of moves) {
      localStorage.removeItem(move.key);
      moved.push(move);
      localStorage.setItem(move.destination, move.replacement);
    }
  } catch (error) {
    for (const move of moved.reverse()) {
      localStorage.removeItem(move.destination);
      localStorage.setItem(move.key, move.value);
    }
    throw error;
  }
}
export function transferDrafts(id: string, returning: string) {
  for (const key of personalKeys(id)) {
    const value = localStorage.getItem(key);
    if (
      !value ||
      !(
        sheetRecord(id, key) ||
        key.startsWith(playKey(id, "")) ||
        key.startsWith(resourcePrefix(id)) ||
        key.startsWith(entryPrefix(id))
      )
    )
      continue;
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
