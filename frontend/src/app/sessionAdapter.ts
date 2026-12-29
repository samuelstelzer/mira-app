import {
  fetchSession,
  postCredentials,
  postCompletion,
  postRegistrationLink,
  postRegistration,
} from "@/app/api/session";
import type { SessionSource } from "@/features/auth";
import {
  browserSignOut,
  currentNonce,
  reserveSignOut,
  requireCurrent,
} from "@/app/api/browserSignOut";

const lockName = "mira-session";
export const sessionAdapter: SessionSource = {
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
    return navigator.locks.request(lockName, { signal: timeout }, async () => {
      const nonce = currentNonce();
      const state = await fetchSession(timeout);
      requireCurrent(nonce);
      if (state) reserveSignOut();
      return state;
    });
  },
  async signIn(email, password) {
    const nonce = reserveSignOut();
    const signal = AbortSignal.timeout(15000);
    return navigator.locks.request(lockName, { signal }, async () => {
      // A different tab may have signed in while this form was open.
      requireCurrent(nonce);
      const active = await fetchSession(signal);
      requireCurrent(nonce);
      if (active) return "verify" as const;
      return postCredentials(email, password, signal);
    });
  },
};
