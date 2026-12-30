import {
  decideSignIn,
  sessionActive,
  type Attempt,
  type Decision,
  type SessionSecrets,
  type StoredSession,
} from "./sign-in.ts";
import { passwordChoice } from "./password-policy.ts";

type Rejection =
  | Extract<Decision, { kind: "invalid" | "paused" | "session-changed" }>
  | { kind: "length" | "blocked" | "unchanged" };
export interface PasswordStore {
  // Lock the sign-in buckets through commit. Recheck the original session under
  // lock after verification, before replacing the hash and revoking peers.
  change(
    keys: { browserDigest: string; sessionDigest: string; source: string },
    decide: (
      attempt: Attempt,
      session: StoredSession,
    ) => Promise<Rejection | { kind: "replace"; hash: string }>,
    active: (session: StoredSession) => boolean,
  ): Promise<Rejection | { kind: "changed" | "failed" }>;
}
export function changePassword(
  store: PasswordStore,
  secrets: Pick<SessionSecrets, "digest" | "verify"> & {
    hashPassword: (password: string) => Promise<string>;
  },
  clock: () => number,
) {
  return async (
    browser: string,
    token: string,
    id: string,
    source: string,
    current: string,
    next: string,
  ) => {
    const sessionDigest = secrets.digest(token);
    const active = (session: StoredSession) =>
      session.sessionDigest === sessionDigest &&
      secrets.digest("sign-out:" + sessionDigest) === id &&
      sessionActive(session, clock());
    const result = await store.change(
      { browserDigest: secrets.digest(browser), sessionDigest, source },
      async (attempt, session) => {
        if (!active(session)) return { kind: "session-changed" };
        const proof = await decideSignIn(
          attempt,
          current,
          secrets.verify,
          clock(),
        );
        if (proof.kind !== "signed-in") return proof;
        const { password, passwordError } = passwordChoice(next);
        if (password === current.normalize("NFC")) return { kind: "unchanged" };
        if (passwordError) return { kind: passwordError };
        return { kind: "replace", hash: await secrets.hashPassword(password) };
      },
      active,
    );
    if (result.kind === "invalid")
      return result.retryAfterSeconds
        ? ({
            kind: "paused",
            retryAfterSeconds: result.retryAfterSeconds,
          } as const)
        : ({ kind: "incorrect" } as const);
    return result;
  };
}
