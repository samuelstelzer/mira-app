export type SignInResult = "verify" | "invalid" | { retryAfterSeconds: number };
export type LinkResult = "invalid" | "unavailable" | "uncertain" | "accepted";
export interface SessionSource {
  requestLink(email: string, language: "de" | "en"): Promise<LinkResult>;
  read(signal: AbortSignal): Promise<string | false>;
  signIn(email: string, password: string): Promise<SignInResult>;
  exit: {
    pending(): string | null;
    hasWork(id: string): boolean;
    lock(id: string): void;
    // Only the tab that cleared the shared lock should reset itself.
    finish(id: string): Promise<boolean>;
    observe(onLock: (id: string) => void, reset: () => void): () => void;
  };
}
