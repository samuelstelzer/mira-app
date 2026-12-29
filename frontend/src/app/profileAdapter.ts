import type { ProfileSource } from "@/features/auth";
import {
  fetchAccountProfile,
  postAccountProfile,
} from "@/app/api/accountProfile";
import { profileWork } from "@/app/api/profileWork";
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
    return {
      ...source,
      async save(edit, signal) {
        const request = source.save(edit, signal);
        submissions.set(session, request);
        try {
          return await request;
        } finally {
          if (submissions.get(session) === request) submissions.delete(session);
        }
      },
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
