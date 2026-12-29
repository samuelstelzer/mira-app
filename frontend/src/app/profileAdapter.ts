import type { ProfileSource } from "@/features/auth";
import { fetchAccountProfile } from "@/app/api/accountProfile";
import {
  accessKey,
  currentNonce,
  requireCurrent,
} from "@/app/api/browserSignOut";

export function personalProfile(
  session: string,
  expired: () => void,
): ProfileSource {
  function verifyAccount() {
    if (localStorage.getItem(accessKey) !== session) {
      expired();
      throw Error("Sitzung gewechselt");
    }
  }
  return {
    session,
    async read(signal) {
      const nonce = currentNonce();
      verifyAccount();
      const timeout = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
      const result = await fetchAccountProfile(session, timeout);
      timeout.throwIfAborted();
      requireCurrent(nonce);
      verifyAccount();
      if (!result) {
        expired();
        throw Error("Sitzung beendet");
      }
      // Another tab may already have confirmed a later deadline.
      if (result.deadline <= Date.now()) throw Error("Veraltete Profilantwort");
      return result.profile;
    },
  };
}
