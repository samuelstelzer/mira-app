import {
  accessKey,
  currentNonce,
  reservation,
  requireCurrent,
} from "@/app/api/browserSignOut";

function decode(value: string) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
function encode(value: Uint8Array) {
  return btoa(Array.from(value, (byte) => String.fromCharCode(byte)).join(""));
}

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
      const prefix = "mira:personal:" + session + ":damage:";
      const suffix = ":" + id;
      const targets = Object.keys(localStorage)
        .filter((key) => key.startsWith(prefix) && key.endsWith(suffix))
        .map((key) => key.slice(prefix.length, -suffix.length))
        .filter((ref) => /^[a-f0-9]{64}$/.test(ref));
      return {
        target: targets.length === 1 ? targets[0] : undefined,
        open(target: string, secret: string) {
          return damageStorage(session, id, target, secret, pending);
        },
      };
    },
  };
}

function damageStorage(
  session: string,
  tab: string,
  target: string,
  secret: string,
  pending: Map<string, Promise<void>>,
) {
  const nonce = currentNonce();
  function nameFor(owner: string) {
    return "mira:personal:" + owner + ":damage:" + target + ":" + tab;
  }
  const name = nameFor(session);
  const key = crypto.subtle.importKey(
    "raw",
    Uint8Array.from(secret.match(/../g) ?? [], (byte) => parseInt(byte, 16)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  function check() {
    requireCurrent(nonce);
    if (localStorage.getItem(accessKey) !== session)
      throw Error("Session changed");
  }
  async function encrypt(draft: string) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new TextEncoder().encode(draft);
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await key,
      data,
    );
    return encode(new Uint8Array([...iv, ...new Uint8Array(encrypted)]));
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
      const bytes = decode(payload);
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: bytes.slice(0, 12) },
        await key,
        bytes.slice(12),
      );
      check();
      if (localStorage.getItem(name) !== sealed) throw Error("Draft changed");
      return new TextDecoder().decode(plain);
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
