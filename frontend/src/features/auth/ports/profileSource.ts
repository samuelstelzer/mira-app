export interface AccountProfile {
  displayName: string;
  player: boolean;
  dungeonMaster: boolean;
  owner: string;
  version: string;
}
export interface ProfileDraft extends AccountProfile {
  operation?: string;
}
export interface ProfileSource {
  session: string;
  read(signal: AbortSignal): Promise<AccountProfile & { draft?: ProfileDraft }>;
  reserve(): void;
  protect(draft: ProfileDraft): Promise<void>;
  discard(): void;
  reconcile(
    operation: string,
    repeat: boolean,
    signal: AbortSignal,
  ): Promise<
    | { kind: "confirmed" | "conflict" | "missing"; profile: AccountProfile }
    | { kind: "unconfirmed" }
  >;
  save(
    draft: ProfileDraft & { operation: string },
    signal: AbortSignal,
  ): Promise<
    | { kind: "saved" | "conflict"; profile: AccountProfile }
    | {
        kind: "failed" | "invalid" | "invalidRoles" | "unconfirmed" | "storage";
      }
  >;
}
