export type SignInResult = "verify" | "invalid" | { retryAfterSeconds: number };
export type LinkResult = "invalid" | "unavailable" | "uncertain" | "accepted";
export interface SessionSource {
  requestLink(email: string, language: "de" | "en"): Promise<LinkResult>;
  read(signal: AbortSignal): Promise<boolean>;
  signIn(email: string, password: string): Promise<SignInResult>;
}
