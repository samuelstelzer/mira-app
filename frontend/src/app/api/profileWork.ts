import { profilePrefix } from "@/app/api/browserSignOut";
import type { ProfileDraft } from "./accountProfile";

// A separate slot per open document keeps simultaneous edits independent.
const tab = crypto.randomUUID();
const submissionLock = (operation: string) => "mira-profile-save:" + operation;

// Only the first send may turn a pending record back into an unsent draft.
// Closing the document releases its lock even if no reply was received.
export function withProfileSubmission<T>(
  operation: string,
  send: () => Promise<T>,
) {
  return navigator.locks.request(submissionLock(operation), {}, send);
}

async function keyFor(secret: string) {
  const raw = Uint8Array.from(secret.match(/../g) ?? [], (byte) =>
    Number.parseInt(byte, 16),
  );
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
async function seal(secret: string, draft: ProfileDraft) {
  const key = await keyFor(secret);
  const bytes = new TextEncoder().encode(JSON.stringify(draft));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    bytes,
  );
  const encoded = btoa(
    String.fromCharCode(...iv) +
      Array.from(new Uint8Array(encrypted), (byte) =>
        String.fromCharCode(byte),
      ).join(""),
  );
  return (draft.operation ? "pending:" : "draft:") + encoded;
}

export function profileWork(session: string, verify: () => void) {
  const prefix = profilePrefix(session);
  const slot = prefix + tab;
  let secret: string | undefined;
  let sequence = 0;
  let original:
    | { key: string; value: string; edit: ProfileDraft & { operation: string } }
    | undefined;
  function reserve() {
    verify();
    // Reserve room for a typical sealed edit and publish the sign-out warning before typing.
    if (localStorage.getItem(slot) === null)
      localStorage.setItem(slot, "editing".padEnd(1024, "."));
  }
  function discard() {
    verify();
    sequence++;
    localStorage.removeItem(slot);
  }
  async function protect(draft: ProfileDraft) {
    reserve();
    if (!secret) throw Error("Profil fehlt");
    const order = ++sequence;
    const value = await seal(secret, draft);
    if (order !== sequence) return;
    verify();
    localStorage.setItem(slot, value);
  }
  async function begin(
    edit: ProfileDraft & { operation: string },
    signal: AbortSignal,
  ) {
    verify();
    if (!secret) throw Error("Profil fehlt");
    const order = ++sequence;
    const [pending, draft] = await Promise.all([
      seal(secret, edit),
      seal(secret, { ...edit, operation: undefined }),
    ]);
    verify();
    if (order !== sequence) throw Error("Entwurf geändert");
    // Covering the tab during preparation must never turn unsent input into an uncertain write.
    if (signal.aborted || !navigator.onLine) {
      localStorage.setItem(slot, draft);
      return;
    }
    localStorage.setItem(slot, pending);
    original = { key: slot, value: pending, edit };
    return (saved: boolean) => {
      verify();
      original = undefined;
      if (localStorage.getItem(slot) !== pending) return;
      if (saved) discard();
      else localStorage.setItem(slot, draft);
    };
  }
  async function restore(key: string, profile: ProfileDraft) {
    secret = key;
    original = undefined;
    const own = localStorage.getItem(slot);
    if (own?.startsWith("editing")) {
      discard();
      return;
    }
    const record = own
      ? slot
      : Object.keys(localStorage).find(
          (k) =>
            k.startsWith(prefix) &&
            localStorage.getItem(k)?.startsWith("pending:"),
        );
    if (!record) return;
    const value = localStorage.getItem(record);
    if (!value) return;
    const payload = Uint8Array.from(
      atob(value.slice(value.indexOf(":") + 1)),
      (c) => c.charCodeAt(0),
    );
    const bytes = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: payload.slice(0, 12) },
      await keyFor(key),
      payload.slice(12),
    );
    const draft: ProfileDraft = JSON.parse(new TextDecoder().decode(bytes));
    if (draft.owner !== profile.owner || (!own && !draft.operation))
      throw Error("Profil gewechselt");
    if (draft.operation) {
      const available = await navigator.locks.request(
        submissionLock(draft.operation),
        { ifAvailable: true, mode: "shared" },
        (lock) => lock !== null,
      );
      if (!available || localStorage.getItem(record) !== value) {
        // A remounted editor would otherwise reuse its own occupied slot.
        if (own) throw Error("Profilvorgang wird aktualisiert");
        return;
      }
    }
    // Older, name-only edits did not change either selection.
    const restored = {
      ...draft,
      player: draft.player ?? profile.player,
      dungeonMaster: draft.dungeonMaster ?? profile.dungeonMaster,
    };
    if (draft.operation)
      original = {
        key: record,
        value,
        edit: { ...restored, operation: draft.operation },
      };
    return restored;
  }
  function pending(operation: string) {
    verify();
    if (!original || original.edit.operation !== operation)
      throw Error("Vorgang fehlt");
    const { key, value, edit } = original;
    function current() {
      verify();
      return localStorage.getItem(key) === value;
    }
    return {
      edit,
      current,
      async finish(conflict: boolean) {
        // Another tab may already have cleared or reused the original slot.
        if (conflict) await protect({ ...edit, operation: undefined });
        if (current()) localStorage.removeItem(key);
        original = undefined;
      },
    };
  }
  return { protect, reserve, discard, restore, begin, pending };
}
