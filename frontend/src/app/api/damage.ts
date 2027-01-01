import {
  accessKey,
  currentNonce,
  reservation,
  requireCurrent,
} from "@/app/api/browserSignOut";

import { protectedInput } from "./protectedInput";
// sessionStorage survives reload but is copied by window.open and Duplicate Tab.
// Claim the tab identifier before looking up any personal record.
const tabKey = "mira:damage-tab";
async function claimTab(lifetime: Promise<void>) {
  const name = tabKey;
  let id = sessionStorage.getItem(name) ?? crypto.randomUUID();
  while (true) {
    const acquired = await new Promise<boolean>((resolve, reject) => {
      void navigator.locks
        .request(name + ":" + id, { ifAvailable: true }, async (lock) => {
          resolve(!!lock);
          if (lock) await lifetime;
        })
        .catch(reject);
    });
    if (acquired) return id;
    sessionStorage.removeItem(name);
    id = crypto.randomUUID();
  }
}
function warn(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = true;
}
export function damageTab() {
  const pending = new Map<string, Promise<void>>();
  let tab: Promise<string> | undefined;
  let releaseLock: (() => void) | undefined;
  return {
    release() {
      // Reclaim the lock on pageshow, retaining any writes still in flight.
      releaseLock?.();
      releaseLock = undefined;
      tab = undefined;
    },
    async bind(session: string) {
      if (!tab) {
        const lifetime = new Promise<void>((resolve) => {
          releaseLock = resolve;
        });
        tab = claimTab(lifetime);
      }
      const id = await tab;
      const prefix = "mira:personal:" + session + ":";
      const suffix = ":" + id;
      const targets = new Set(
        Object.keys(localStorage)
          .filter((key) => key.startsWith(prefix) && key.endsWith(suffix))
          .map(
            (key) =>
              key
                .slice(prefix.length, -suffix.length)
                .match(/^(?:damage|correction):([a-f0-9]{64})$/)?.[1],
          )
          .filter((ref) => ref !== undefined),
      );
      return {
        target: targets.size === 1 ? [...targets][0] : undefined,
        open(
          target: string,
          secret: string,
          purpose: "damage" | "correction" = "damage",
        ) {
          return sheetStorage(session, id, target, secret, pending, purpose);
        },
      };
    },
  };
}

function sheetStorage(
  session: string,
  tab: string,
  target: string,
  secret: string,
  pending: Map<string, Promise<void>>,
  purpose: "damage" | "correction",
) {
  const nonce = currentNonce();
  function nameFor(owner: string) {
    return "mira:personal:" + owner + ":" + purpose + ":" + target + ":" + tab;
  }
  const name = nameFor(session);
  const { encrypt, decrypt } = protectedInput(secret);
  function check() {
    requireCurrent(nonce);
    if (localStorage.getItem(accessKey) !== session)
      throw Error("Session changed");
  }
  return {
    reserve() {
      check();
      // Reserve room and publish the warning before enabling the input.
      sessionStorage.setItem(tabKey, tab);
      localStorage.setItem(name, (crypto.randomUUID() + ":").padEnd(512));
    },
    async load() {
      check();
      const id = reservation(localStorage.getItem(name));
      if (!id) return;
      await pending.get(id);
      check();
      const sealed = localStorage.getItem(name);
      if (!sealed?.startsWith(id)) return;
      const payload = sealed.slice(id.length).trim();
      if (!payload) return;
      const plain = await decrypt(payload);
      check();
      if (localStorage.getItem(name) !== sealed) throw Error("Draft changed");
      return plain;
    },
    async save(draft: string | undefined) {
      check();
      const id = reservation(localStorage.getItem(name));
      if (draft === undefined) {
        if (id) pending.delete(id);
        if (!pending.size) removeEventListener("beforeunload", warn);
        localStorage.removeItem(name);
        return;
      }
      if (!id) throw Error("Missing reservation");
      addEventListener("beforeunload", warn);
      // Only a verified timeout return transfers the original reservation.
      // Finish under the session lock, without holding it during encryption.
      const write = encrypt(draft).then((sealed) =>
        navigator.locks.request("mira-session", {}, () => {
          requireCurrent(nonce);
          const current = localStorage.getItem(accessKey);
          if (!current || pending.get(id) !== write) return;
          const destination = nameFor(current);
          if (localStorage.getItem(destination)?.startsWith(id))
            localStorage.setItem(destination, (id + sealed).padEnd(512));
        }),
      );
      pending.set(id, write);
      try {
        await write;
      } finally {
        if (pending.get(id) === write) pending.delete(id);
        if (!pending.size) removeEventListener("beforeunload", warn);
      }
    },
  };
}
