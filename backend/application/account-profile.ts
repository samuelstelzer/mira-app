import { validDisplayName } from "./display-name.ts";

export interface Profile {
  displayName: string;
  player: boolean;
  dungeonMaster: boolean;
  version: string;
}
export interface Edit {
  displayName: string;
  version: string;
  owner: string;
  operation: string;
}
export function changeName(
  current: Profile,
  edit: Pick<Edit, "displayName" | "version">,
) {
  if (!validDisplayName(edit.displayName)) return { kind: "invalid" } as const;
  if (edit.version !== current.version) return { kind: "conflict" } as const;
  const displayName = edit.displayName.trim();
  if (displayName === current.displayName)
    return { kind: "unchanged" } as const;
  return { kind: "change", displayName } as const;
}
export type AccountProfileAccess = (access: {
  browser: string;
  token: string;
  session: string;
  edit?: Edit;
}) => Promise<
  | { kind: "unauthorized" | "unavailable" | "foreign" | "invalid" }
  | {
      kind: "profile" | "conflict";
      remainingMs: number;
      profile: Profile;
      owner: string;
      draftKey: string;
    }
>;
