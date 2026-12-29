interface SlotWork {
  activate?: "start" | "resume";
  id: string;
  operation: string;
  version: string;
  rank: number;
  pactSourceId?: string;
  remaining: number;
  state: "pending" | "draft" | "saved" | "rejected";
}
import {
  accessKey,
  currentNonce,
  requireCurrent,
  slotPrefix,
} from "@/app/api/browserSignOut";
import { postSlot } from "@/app/api/character";

export function discardSlots(session: string, target?: string) {
  for (const key of Object.keys(localStorage))
    if (key.startsWith(slotPrefix(session, target)))
      localStorage.removeItem(key);
}
export function slotWork(
  session: string,
  target: () => string | undefined,
  protect: (reason: "expired" | "denied") => void,
) {
  function scope() {
    currentNonce();
    const reference = target();
    if (!reference || localStorage.getItem(accessKey) !== session)
      throw Error("Inactive sheet");
    return reference;
  }
  function key(work: SlotWork) {
    return (
      slotPrefix(session, scope()) +
      JSON.stringify([work.rank, work.pactSourceId])
    );
  }
  return {
    list() {
      const prefix = slotPrefix(session, scope());
      return Object.keys(localStorage)
        .filter((k) => k.startsWith(prefix))
        .map((k) => JSON.parse(localStorage.getItem(k) ?? "null") as SlotWork);
    },
    replace(previous: SlotWork | undefined, next: SlotWork | undefined) {
      const work = previous ?? next;
      if (!work) return false;
      const name = key(work);
      if (
        localStorage.getItem(name) !==
        (previous ? JSON.stringify(previous) : null)
      )
        return false;
      if (next) localStorage.setItem(name, JSON.stringify(next));
      else localStorage.removeItem(name);
      return true;
    },
    async submit(work: SlotWork, check: boolean, signal: AbortSignal) {
      signal.throwIfAborted();
      const nonce = currentNonce();
      const reference = scope();
      if (localStorage.getItem(key(work)) !== JSON.stringify(work))
        return "uncertain" as const;
      const {
        id,
        version,
        rank,
        pactSourceId,
        remaining,
        operation,
        activate,
      } = work;
      const outcome = await postSlot(
        session,
        reference,
        operation,
        { id, version, rank, pactSourceId, remaining, activate },
        check,
        AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      );
      signal.throwIfAborted();
      requireCurrent(nonce);
      if (scope() !== reference) return "uncertain" as const;
      if (outcome === "expired" || outcome === "denied") {
        protect(outcome);
        return "uncertain" as const;
      }
      return outcome;
    },
    observe(refresh: () => void) {
      function changed(event: StorageEvent) {
        const reference = target();
        if (reference && event.key?.startsWith(slotPrefix(session, reference)))
          refresh();
      }
      addEventListener("storage", changed);
      return () => removeEventListener("storage", changed);
    },
  };
}
