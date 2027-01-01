import {
  fetchSession,
  postActivity,
  postCredentials,
  postCompletion,
  postRegistrationLink,
  postRegistration,
} from "@/app/api/session";
import { SessionCleanupError, type SessionSource } from "@/features/auth";
import {
  accessKey,
  damageAtRequest,
  clearPersonal,
  transferDrafts,
  hasCreation,
  submittedCorrections,
  transferSubmissions,
  browserSignOut,
  currentNonce,
  reserveSignOut,
  requireCurrent,
} from "@/app/api/browserSignOut";

const lockName = "mira-session";
export { entryWarning } from "@/app/api/browserSignOut";
export async function recordActivity(session: string, target?: string) {
  const nonce = currentNonce();
  if (localStorage.getItem(accessKey) !== session) return "expired" as const;
  const forget = damageAtRequest(session);
  const result = await postActivity(session, target);
  requireCurrent(nonce);
  if (localStorage.getItem(accessKey) !== session) return "expired" as const;
  if (
    result === "denied" &&
    target &&
    forget((ref) => ref === target).recheck.length
  )
    return "recheck" as const;
  return result;
}
export function createSessionAdapter(
  checked: (
    session: string | false,
    from?: string,
    expired?: string,
    deadline?: number,
    previous?: string,
  ) => void,
): SessionSource & { creationKey: (id: string) => string } {
  let creation: { session: string; secret: string } | undefined;
  // Every session read can confirm revocation, including the sign-in preflight.
  async function readCurrent(timeout: AbortSignal, nonce: string | null) {
    const owner = localStorage.getItem(accessKey);
    const hasSubmission = (id: string) =>
      hasCreation(id) || submittedCorrections(id).length > 0;
    const pending = owner && hasSubmission(owner) ? owner : undefined;
    const state = await fetchSession(timeout, pending);
    requireCurrent(nonce);
    timeout.throwIfAborted();
    const previous = localStorage.getItem(accessKey);
    if (
      owner !== previous ||
      (previous &&
        !pending &&
        hasSubmission(previous) &&
        state.session !== previous)
    )
      throw Error("Session changed");
    creation =
      state.session && state.secret
        ? { session: state.session, secret: state.secret }
        : undefined;
    if (previous && previous !== state.session && previous !== state.expired) {
      // Protect every tab before fallible cleanup. Only a verified
      // predecessor may keep its destination for a same-account return.
      checked(
        false,
        undefined,
        state.returnFrom ?? state.expired,
        undefined,
        previous,
      );
      try {
        const returning =
          state.session && state.returnFrom === previous
            ? state.session
            : undefined;
        const keepSealed = !state.session && state.keepCreation && !!pending;
        const resume =
          state.session && state.prior && state.secret && !!pending;
        await clearPersonal(previous, returning, keepSealed || !!resume);
        requireCurrent(nonce);
        timeout.throwIfAborted();
        if (keepSealed) return false;
        if (returning) transferDrafts(previous, returning);
        else if (resume && state.session && state.prior && state.secret)
          await transferSubmissions(
            previous,
            state.session,
            state.prior,
            state.secret,
            timeout,
          );
      } catch {
        // Keep the previous reference so the next check retries cleanup.
        throw new SessionCleanupError();
      }
      requireCurrent(nonce);
      timeout.throwIfAborted();
      localStorage.removeItem(accessKey);
      if (!state.session) return false;
    }
    if (state.session) {
      reserveSignOut();
      localStorage.setItem(accessKey, state.session);
    }
    checked(
      state.session,
      state.returnFrom,
      state.expired,
      state.deadline,
      previous ?? undefined,
    );
    return state.session;
  }
  return {
    creationKey(id) {
      if (creation?.session !== id)
        throw Error("Missing verified creation key");
      return creation.secret;
    },
    async complete(reference, fields) {
      const nonce = reserveSignOut();
      const signal = AbortSignal.timeout(15000);
      return navigator.locks.request(lockName, { signal }, async () => {
        requireCurrent(nonce);
        const result = await postCompletion(reference, fields, signal);
        requireCurrent(nonce);
        return result;
      });
    },
    async preview(link, fields) {
      const nonce = currentNonce();
      const signal = AbortSignal.timeout(15000);
      return navigator.locks.request(lockName, { signal }, async () => {
        requireCurrent(nonce);
        const result = await postRegistration(link, fields, signal);
        requireCurrent(nonce);
        return result;
      });
    },
    async requestLink(email, language) {
      try {
        if (browserSignOut.pending() !== null) return "unavailable";
        const nonce = currentNonce();
        const result = await postRegistrationLink(
          email,
          language,
          AbortSignal.timeout(15000),
        );
        requireCurrent(nonce);
        return result;
      } catch {
        return "uncertain";
      }
    },
    exit: browserSignOut,
    read(signal) {
      const timeout = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
      return navigator.locks.request(
        lockName,
        { signal: timeout },
        async () => {
          const nonce = currentNonce();
          return readCurrent(timeout, nonce);
        },
      );
    },
    async signIn(email, password) {
      const nonce = reserveSignOut();
      const signal = AbortSignal.timeout(15000);
      return navigator.locks.request(lockName, { signal }, async () => {
        // A different tab may have signed in while this form was open.
        requireCurrent(nonce);
        const active = await readCurrent(signal, nonce);
        requireCurrent(nonce);
        if (active) return "verify" as const;
        return postCredentials(email, password, signal);
      });
    },
  };
}
export const sessionAdapter = createSessionAdapter(() => {});
