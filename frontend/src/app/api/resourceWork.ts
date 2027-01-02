type ResourceWork = (
  | {
      rank?: never;
      pactSourceId?: never;
      dice?: never;
      counter: {
        sourceId: string;
        key: string;
        linkKey?: string;
        input: string;
      };
    }
  | { rank: number; pactSourceId?: string; dice?: never; counter?: never }
  | {
      rank?: never;
      pactSourceId?: never;
      counter?: never;
      dice: { classId: string; die: number; input: string };
    }
) & {
  // Browser-only grouping for alternative payments. The request keeps the exact pool and action ID.
  feat?: string;
  activate?: "start" | "resume";
  evening?: number;
  id: string;
  operation: string;
  version: string;

  remaining: number;
  state: "draft" | "pending" | "rejected" | "saved";
};

import {
  accessKey,
  currentNonce,
  requireCurrent,
  resourcePrefix,
} from "@/app/api/browserSignOut";
import { postSpend } from "@/app/api/character";

export function discardResources(session: string, target?: string) {
  for (const key of Object.keys(localStorage))
    if (key.startsWith(resourcePrefix(session, target)))
      localStorage.removeItem(key);
}
function submitted(work?: ResourceWork | null) {
  return work?.state === "pending" || work?.state === "saved";
}
export function resourceWork(
  session: string,
  target: () => string | undefined,
  protect: (reason: "expired" | "denied") => void,
  invalidate: () => void,
) {
  function scope() {
    currentNonce();
    const reference = target();
    if (!reference || localStorage.getItem(accessKey) !== session)
      throw Error("Inactive sheet");
    return reference;
  }
  function key(work: ResourceWork) {
    return (
      resourcePrefix(session, scope()) +
      JSON.stringify(
        work.feat
          ? ["feat", work.feat]
          : work.counter
            ? ["counter", work.counter.sourceId, work.counter.key]
            : work.dice
              ? ["dice", work.dice.classId, work.dice.die]
              : [work.rank, work.pactSourceId],
      )
    );
  }
  return {
    list() {
      const prefix = resourcePrefix(session, scope());
      return Object.keys(localStorage)
        .filter((k) => k.startsWith(prefix))
        .map(
          (k) => JSON.parse(localStorage.getItem(k) ?? "null") as ResourceWork,
        );
    },
    replace(
      previous: ResourceWork | undefined,
      next: ResourceWork | undefined,
    ) {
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
      if (submitted(previous) || submitted(next)) invalidate();
      return true;
    },
    async submit(work: ResourceWork, check: boolean, signal: AbortSignal) {
      signal.throwIfAborted();
      const nonce = currentNonce();
      const reference = scope();
      if (localStorage.getItem(key(work)) !== JSON.stringify(work))
        return "uncertain" as const;
      const { id, version, remaining, operation, dice, counter } = work;
      const outcome = await postSpend(
        session,
        reference,
        operation,
        counter
          ? {
              id,
              version,
              remaining,
              sourceId: counter.sourceId,
              key: counter.key,
              linkKey: counter.linkKey,
              amount: Number(counter.input),
            }
          : dice
            ? {
                id,
                version,
                remaining,
                classId: dice.classId,
                die: dice.die,
                amount: Number(dice.input),
              }
            : {
                id,
                version,
                remaining,
                rank: work.rank,
                pactSourceId: work.pactSourceId,
                activate: work.activate,
              },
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
    observe(refresh: (submitted: boolean) => void) {
      function changed(event: StorageEvent) {
        const reference = target();
        // Before the first sheet resolves, any submission in this session may supersede it.
        if (event.key?.startsWith(resourcePrefix(session, reference))) {
          let changedSubmission = true;
          try {
            changedSubmission =
              submitted(JSON.parse(event.oldValue ?? "null")) ||
              submitted(JSON.parse(event.newValue ?? "null"));
          } catch {
            /* Treat unreadable changes as a possible submission. */
          }
          if (changedSubmission) invalidate();
          refresh(changedSubmission);
        }
      }
      addEventListener("storage", changed);
      return () => removeEventListener("storage", changed);
    },
  };
}
