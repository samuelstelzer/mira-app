export interface AccountProfile {
  displayName: string;
  player: boolean;
  dungeonMaster: boolean;
  owner: string;
  version: string;
}
export interface NameDraft {
  displayName: string;
  owner: string;
  version: string;
  operation?: string;
}
export interface ProfileSource {
  session: string;
  read(signal: AbortSignal): Promise<AccountProfile & { draft?: NameDraft }>;
  reserve(): void;
  protect(draft: NameDraft): Promise<void>;
  discard(): void;
  save(
    draft: NameDraft & { operation: string },
    signal: AbortSignal,
  ): Promise<
    | { kind: "saved" | "conflict"; profile: AccountProfile }
    | { kind: "failed" | "invalid" | "unconfirmed" | "storage" }
  >;
}
