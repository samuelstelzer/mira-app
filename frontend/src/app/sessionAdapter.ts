import { fetchSession, postCredentials } from "@/app/api/session";
import type { SessionSource } from "@/features/auth";

const lockName = "mira-session";
export const sessionAdapter: SessionSource = {
  read(signal) {
    const timeout = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
    return navigator.locks.request(lockName, { signal: timeout }, () =>
      fetchSession(timeout),
    );
  },
  signIn(email, password) {
    const signal = AbortSignal.timeout(15000);
    return navigator.locks.request(lockName, { signal }, async () => {
      // A different tab may have signed in while this form was open.
      if (await fetchSession(signal)) return "verify" as const;
      return postCredentials(email, password, signal);
    });
  },
};
