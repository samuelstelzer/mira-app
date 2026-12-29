import { mapProfileReceipt, type ProfileSource } from "@/features/auth";
import {
  fetchAccountProfile,
  postAccountProfile,
} from "@/app/api/accountProfile";
import { profileWork, withProfileSubmission } from "@/app/api/profileWork";
import {
  accessKey,
  currentNonce,
  requireCurrent,
} from "@/app/api/browserSignOut";

// The account slot is remounted after visibility checks. A returning editor must
// read after its own submission, even when the previous view was already destroyed.
export function createProfileAdapter() {
  const submissions = new Map<string, Promise<unknown>>();
  return (session: string, expired: () => void): ProfileSource => {
    const source = personalProfile(session, expired);
    async function track<T>(request: Promise<T>) {
      submissions.set(session, request);
      try {
        return await request;
      } finally {
        if (submissions.get(session) === request) submissions.delete(session);
      }
    }
    return {
      ...source,
      save: (edit, signal) =>
        track(
          withProfileSubmission(edit.operation, () =>
            source.save(edit, signal),
          ),
        ),
      reconcile: (operation, repeat, signal) =>
        track(source.reconcile(operation, repeat, signal)),
      async read(signal) {
        const current = submissions.get(session);
        if (current) await current.catch(() => undefined);
        signal.throwIfAborted();
        return source.read(signal);
      },
    };
  };
}

function personalProfile(session: string, expired: () => void): ProfileSource {
  function verifyAccount() {
    currentNonce();
    if (localStorage.getItem(accessKey) !== session) {
      expired();
      throw Error("Sitzung gewechselt");
    }
  }
  const work = profileWork(session, verifyAccount);
  function check<T extends { deadline?: number }>(
    nonce: string | null,
    result: T | undefined,
  ) {
    requireCurrent(nonce);
    verifyAccount();
    if (!result) {
      expired();
      throw Error("Sitzung beendet");
    }
    if (result.deadline !== undefined && result.deadline <= Date.now())
      throw Error("Veraltete Profilantwort");
    return result;
  }
  return {
    session,
    reserve: work.reserve,
    protect: work.protect,
    discard: work.discard,
    async read(signal) {
      const nonce = currentNonce();
      verifyAccount();
      const timeout = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
      const response = await fetchAccountProfile(session, timeout);
      timeout.throwIfAborted();
      const result = check(nonce, response);
      const draft = await work.restore(result.draftKey, result.profile);
      timeout.throwIfAborted();
      check(nonce, result);
      return { ...result.profile, draft };
    },
    async reconcile(operation, repeat, signal) {
      const unknown = { kind: "unconfirmed" } as const;
      try {
        const nonce = currentNonce();
        const pending = work.pending(operation);
        const { edit } = pending;
        const timeout = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
        async function lookup() {
          timeout.throwIfAborted();
          requireCurrent(nonce);
          verifyAccount();
          if (!navigator.onLine) throw Error("Offline");
          const response = await fetchAccountProfile(
            session,
            timeout,
            operation,
          );
          timeout.throwIfAborted();
          const { profile, receipt } = check(nonce, response);
          return {
            kind: mapProfileReceipt(edit, profile, receipt),
            profile,
          } as const;
        }
        let outcome = await lookup();
        if (repeat && outcome.kind === "missing") {
          timeout.throwIfAborted();
          requireCurrent(nonce);
          if (!navigator.onLine || !pending.current()) return unknown;
          const response = await postAccountProfile(session, {
            ...edit,
            displayName: edit.displayName.trim(),
          });
          signal.throwIfAborted();
          requireCurrent(nonce);
          verifyAccount();
          if (!response) {
            expired();
            return unknown;
          }
          if (response.kind === "saved") {
            outcome = {
              kind: "confirmed",
              profile: check(nonce, response).profile,
            };
          } else if (response.kind === "conflict") {
            // A parallel retry can have committed between the lookup and the write.
            outcome = await lookup();
          } else return unknown;
        }
        if (outcome.kind === "unconfirmed") return unknown;
        if (outcome.kind !== "missing")
          await pending.finish(outcome.kind === "conflict");
        requireCurrent(nonce);
        verifyAccount();
        return { kind: outcome.kind, profile: outcome.profile };
      } catch {
        return unknown;
      }
    },
    async save(edit, signal) {
      const nonce = currentNonce();
      verifyAccount();
      if (!navigator.onLine) return { kind: "failed" };
      const finish = await work.begin(edit, signal).catch(() => false as const);
      if (finish === false) return { kind: "storage" };
      if (!finish) return { kind: "failed" };
      try {
        requireCurrent(nonce);
        verifyAccount();
        if (signal.aborted || !navigator.onLine) {
          finish(false);
          return { kind: "failed" };
        }
        const result = await postAccountProfile(session, {
          ...edit,
          displayName: edit.displayName.trim(),
        });
        requireCurrent(nonce);
        // A confirmed refusal leaves a draft even when the editor was covered.
        if (!result) {
          finish(false);
          expired();
          return { kind: "failed" };
        }
        if (result.kind === "saved") check(nonce, result);
        finish(result.kind === "saved");
        if (result.kind === "conflict") check(nonce, result);
        return result;
      } catch {
        return { kind: "unconfirmed" };
      }
    },
  };
}
