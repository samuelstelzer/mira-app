import {
  fetchSession,
  postActivity,
  postPassword,
  postCredentials,
  postCompletion,
  postRegistrationLink,
  postRegistration,
} from "@/app/api/session";
import { SessionCleanupError, type SessionSource } from "@/features/auth";
import {
  accessKey,
  beginPasswordChange,
  clearPersonal,
  browserSignOut,
  currentNonce,
  reserveSignOut,
  requireCurrent,
} from "@/app/api/browserSignOut";

const lockName = "mira-session";
export async function recordActivity(session: string, target?: string) {
  const nonce = currentNonce();
  if (localStorage.getItem(accessKey) !== session) return "expired" as const;
  const result = await postActivity(session, target);
  requireCurrent(nonce);
  if (localStorage.getItem(accessKey) !== session) return "expired" as const;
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
  cleanupFailed?: (failed: boolean) => void,
): SessionSource {
  return {
    async changePassword(session, currentPassword, newPassword, signal) {
      const nonce = currentNonce();
      if (localStorage.getItem(accessKey) !== session) return "expired";
      // Send directly. Never queue secrets behind a session lock or retry.
      let finish;
      try {
        finish = beginPasswordChange(session);
      } catch {
        return "storage";
      }
      const result = await postPassword(
        session,
        currentPassword,
        newPassword,
        AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      );
      requireCurrent(nonce);
      if (localStorage.getItem(accessKey) !== session) return "expired";
      finish(result === "changed");
      return result;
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
          const state = await fetchSession(timeout);
          requireCurrent(nonce);
          timeout.throwIfAborted();
          const previous = localStorage.getItem(accessKey);
          if (
            previous &&
            previous !== state.session &&
            previous !== state.expired
          ) {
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
              await clearPersonal(previous);
            } catch {
              // Keep the previous reference so the next check retries cleanup.
              // A background check may already have unmounted the submitting form.
              cleanupFailed?.(true);
              throw new SessionCleanupError();
            }
            requireCurrent(nonce);
            timeout.throwIfAborted();
            localStorage.removeItem(accessKey);
            cleanupFailed?.(false);
            if (!state.session) return false;
          }
          // Another tab can finish cleanup before this one retries.
          if (!previous || previous === state.session) cleanupFailed?.(false);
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
        },
      );
    },
    async signIn(email, password) {
      const nonce = reserveSignOut();
      const signal = AbortSignal.timeout(15000);
      return navigator.locks.request(lockName, { signal }, async () => {
        // A different tab may have signed in while this form was open.
        requireCurrent(nonce);
        const active = await fetchSession(signal);
        requireCurrent(nonce);
        if (active.session) return "verify" as const;
        return postCredentials(email, password, signal);
      });
    },
  };
}
export const sessionAdapter = createSessionAdapter(() => {});
