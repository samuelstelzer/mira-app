export interface ProfileSource {
  session: string;
  read(
    signal: AbortSignal,
  ): Promise<{ displayName: string; player: boolean; dungeonMaster: boolean }>;
}
