export type SignInResult = "verify" | "invalid" | { retryAfterSeconds: number };
export type LinkResult = "invalid" | "unavailable" | "uncertain" | "accepted";
export type RegistrationLink = { token: string } | { reference: string };
export type RegistrationResult =
  | { kind: "preview"; email: string; reference: string }
  | { kind: "invalid" }
  | { kind: "checked" }
  | { kind: "session-changed" }
  | {
      kind: "errors";
      nameInvalid: boolean;
      passwordError: "length" | "blocked" | null;
    };
export class SessionCleanupError extends Error {}

export type PasswordResult =
  | "storage"
  | "incorrect"
  | "changed"
  | "unchanged"
  | "blocked"
  | "length"
  | "failed"
  | "expired"
  | { retryAfterSeconds: number };
export interface SessionSource {
  changePassword(
    session: string,
    currentPassword: string,
    newPassword: string,
    signal: AbortSignal,
  ): Promise<PasswordResult>;
  complete(
    reference: string,
    fields: { displayName: string; password: string },
  ): Promise<
    | Exclude<RegistrationResult, { kind: "preview" | "checked" }>
    | { kind: "signed-in" }
    | { kind: "created" }
  >;
  preview(
    link: RegistrationLink,
    fields?: { displayName: string; password: string },
  ): Promise<RegistrationResult>;
  requestLink(email: string, language: "de" | "en"): Promise<LinkResult>;
  read(signal: AbortSignal): Promise<string | false>;
  signIn(email: string, password: string): Promise<SignInResult>;
  exit: {
    pending(): string | null;
    openPasswordForm(id: string): () => void;
    passwordUnconfirmed(id: string): boolean;
    observePassword(id: string, refresh: () => void): () => void;
    hasWork(id: string): boolean;
    // A stale confirmation must not lock a replacement session.
    lock(id: string): boolean;
    // Only the tab that cleared the shared lock should reset itself.
    finish(id: string): Promise<boolean>;
    observe(
      onLock: (id: string) => void,
      reset: () => void,
      replaced: (previous: string) => void,
    ): () => void;
  };
}
