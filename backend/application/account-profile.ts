import { validDisplayName } from "./display-name.ts";

export interface Profile {
  displayName: string;
  player: boolean;
  dungeonMaster: boolean;
  version: string;
}
export interface Edit extends Profile {
  owner: string;
  operation: string;
}
export function changeProfile(current: Profile, edit: Profile) {
  if (!validDisplayName(edit.displayName)) return { kind: "invalid" } as const;
  if (edit.version !== current.version) return { kind: "conflict" } as const;
  const displayName = edit.displayName.trim();
  const { player, dungeonMaster } = edit;
  if (
    displayName === current.displayName &&
    player === current.player &&
    dungeonMaster === current.dungeonMaster
  )
    return { kind: "unchanged" } as const;
  return { kind: "change", displayName, player, dungeonMaster } as const;
}
export type AccountProfileAccess = (access: {
  browser: string;
  token: string;
  session: string;
  operation?: string;
  edit?: Edit;
}) => Promise<
  | { kind: "unauthorized" | "unavailable" | "foreign" | "invalid" }
  | {
      kind: "profile" | "conflict";
      receipt?: "applied" | "missing";
      remainingMs: number;
      profile: Profile;
      owner: string;
      draftKey: string;
    }
>;
