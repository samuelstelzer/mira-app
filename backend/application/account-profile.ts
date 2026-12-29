export type AccountProfileRead = (access: {
  browser: string;
  token: string;
  session: string;
}) => Promise<
  | { kind: "unauthorized" }
  | { kind: "unavailable" }
  | {
      kind: "profile";
      remainingMs: number;
      profile: { displayName: string; player: boolean; dungeonMaster: boolean };
    }
>;
