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

export interface SessionSource {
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
    hasWork(id: string): boolean;
    // A peer may have signed in again while the warning was open.
    lock(id: string): void | "stale";
    // Only the tab that cleared the shared lock should reset itself.
    finish(id: string): Promise<boolean>;
    observe(onLock: (id: string) => void, reset: () => void): () => void;
  };
}
