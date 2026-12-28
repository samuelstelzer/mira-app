export type SignInResult = "verify" | "invalid" | { retryAfterSeconds: number };
export interface SessionSource {
  read(signal: AbortSignal): Promise<boolean>;
  signIn(email: string, password: string): Promise<SignInResult>;
}
