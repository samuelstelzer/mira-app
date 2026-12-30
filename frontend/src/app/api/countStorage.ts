import { accessKey, currentNonce, requireCurrent } from "./browserSignOut";
import { correctCount } from "./correctCount";

interface CountDraft {
  individual?: {
    name: { de: string; en?: string };
    origin: "compendium" | "homebrew";
    edition?: string;
  };
  definitionId?: string;
  item: string;
  basis: string;
  before: number;
  input: string;
  operation?: string;
  rejection?: "invalid" | "unavailable" | "conflict";
}
const prefix = (session: string) => "mira:personal:" + session + ":counts:";
export function previousCountSession() {
  const session = localStorage.getItem(accessKey);
  return session &&
    Object.keys(localStorage).some((k) => k.startsWith(prefix(session)))
    ? session
    : undefined;
}
export function resumeCounts(previous: string, session: string) {
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix(previous))) continue;
    const value = localStorage.getItem(key);
    if (value?.startsWith("sealed:"))
      localStorage.setItem(
        prefix(session) + key.slice(prefix(previous).length),
        value,
      );
  }
}
export function clearCounts(session: string, target?: string) {
  const start = prefix(session) + (target ? target + ":" : "");
  for (const key of Object.keys(localStorage))
    if (key.startsWith(start)) localStorage.removeItem(key);
}

async function keyFor(secret: string | null) {
  if (!secret || !/^[a-f0-9]{64}$/.test(secret))
    throw Error("Missing work key");
  const raw = Uint8Array.from(secret.match(/../g) ?? [], (byte) =>
    Number.parseInt(byte, 16),
  );
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
async function seal(secret: string | null, draft: CountDraft) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new TextEncoder().encode(JSON.stringify(draft));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await keyFor(secret),
    bytes,
  );
  return (
    "sealed:" +
    btoa(
      String.fromCharCode(...iv) +
        Array.from(new Uint8Array(encrypted), (byte) =>
          String.fromCharCode(byte),
        ).join(""),
    )
  );
}
async function unseal(secret: string | null, value: string) {
  const bytes = Uint8Array.from(atob(value.slice(7)), (c) => c.charCodeAt(0));
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, 12) },
    await keyFor(secret),
    bytes.slice(12),
  );
  const draft: CountDraft = JSON.parse(new TextDecoder().decode(decrypted));
  return draft;
}
export function countAdapter(
  session: string,
  target: () => string | undefined,
  secret: () => string | null,
  protect: (reason: "expired" | "denied") => void,
) {
  function scope() {
    currentNonce();
    const id = target();
    if (!id || localStorage.getItem(accessKey) !== session)
      throw Error("Session changed");
    return prefix(session) + id + ":";
  }
  const versions = new Map<string, string>();
  const writes = new Map<string, Promise<void>>();
  const editing = "editing:" + crypto.randomUUID();
  return {
    async load() {
      const start = scope();
      await Promise.all(writes.values());
      const drafts: CountDraft[] = [];
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(start)) continue;
        const value = localStorage.getItem(key);
        if (!value?.startsWith("sealed:")) continue;
        const draft = await unseal(secret(), value);
        if (key !== start + draft.item) throw Error("Wrong count target");
        if (localStorage.getItem(key) !== value || writes.has(key)) continue;
        versions.set(key, value);
        drafts.push(draft);
      }
      scope();
      return drafts;
    },
    store(
      item: string,
      previous: CountDraft | undefined,
      next: CountDraft | undefined,
    ) {
      const key = scope() + item;
      const original = localStorage.getItem(key);
      if (
        original !== (previous ? versions.get(key) : null) &&
        !original?.startsWith("editing:")
      )
        throw Error("Draft changed");
      if (!next) {
        writes.delete(key);
        versions.delete(key);
        localStorage.removeItem(key);
        return;
      }
      // Warn other tabs immediately. Only the latest keystroke may replace this slot.
      if (!original?.startsWith("sealed:")) {
        localStorage.setItem(key, editing);
        versions.set(key, editing);
      }
      const value = versions.get(key);
      const write = seal(secret(), next)
        .then((sealed) => {
          if (writes.get(key) !== write) return;
          scope();
          if (localStorage.getItem(key) !== value) throw Error("Draft changed");
          localStorage.setItem(key, sealed);
          versions.set(key, sealed);
        })
        .finally(() => {
          if (writes.get(key) === write) writes.delete(key);
        });
      writes.set(key, write);
      return write;
    },
    observe(change: () => void) {
      function listener(event: StorageEvent) {
        if (
          event.key?.startsWith(prefix(session) + target() + ":") &&
          !event.newValue?.startsWith("editing:")
        )
          change();
      }
      window.addEventListener("storage", listener);
      return () => window.removeEventListener("storage", listener);
    },
    async submit(
      {
        draftKey,
        ...command
      }: Parameters<typeof correctCount>[2] & { draftKey?: string },
      signal: AbortSignal,
    ) {
      const nonce = currentNonce();
      const id = target();
      const key = scope() + (draftKey ?? command.item);
      signal.throwIfAborted();
      if (
        !id ||
        !navigator.onLine ||
        localStorage.getItem(key) !== versions.get(key)
      )
        throw Error("Cannot submit");
      const result = await correctCount(
        session,
        id,
        command,
        AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      );
      signal.throwIfAborted();
      requireCurrent(nonce);
      scope();
      if (result === "expired" || result === "denied") {
        protect(result);
        throw Error("Access lost");
      }
      return result;
    },
  };
}
