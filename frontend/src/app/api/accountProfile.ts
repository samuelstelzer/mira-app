import { sessionDeadline } from "./session";
import { InvalidResponse, object, text } from "./validation";

function reference(response: Response, header: string) {
  const value = response.headers.get(header);
  if (!value || !/^[a-f0-9]{64}$/.test(value)) throw new InvalidResponse();
  return value;
}
async function decode(response: Response, started: number) {
  const deadline = sessionDeadline(
    started,
    Number(response.headers.get("X-Mira-Remaining-Ms")),
  );
  const { displayName, player, dungeonMaster } = object(await response.json(), [
    "displayName",
    "player",
    "dungeonMaster",
  ]);
  if (typeof player !== "boolean" || typeof dungeonMaster !== "boolean")
    throw new InvalidResponse();
  return {
    deadline,
    profile: {
      displayName: text(displayName),
      player,
      dungeonMaster,
      owner: reference(response, "X-Mira-Profile"),
      version: reference(response, "X-Mira-Version"),
    },
  };
}
const options = {
  cache: "no-store",
  mode: "same-origin",
  redirect: "error",
} as const;
export async function fetchAccountProfile(
  session: string,
  signal: AbortSignal,
  operation?: string,
) {
  const started = Date.now();
  const response = await fetch("/api/account-profile", {
    ...options,
    signal,
    headers: {
      "X-Mira-Session": session,
      ...(operation ? { "X-Mira-Operation": operation } : {}),
    },
  });
  if (response.status === 401) return;
  if (response.status !== 200) throw Error("Profilabruf fehlgeschlagen");
  const receipt = response.headers.get("X-Mira-Receipt");
  if (operation && receipt !== "applied" && receipt !== "missing")
    throw new InvalidResponse();
  return {
    ...(await decode(response, started)),
    receipt,
    draftKey: reference(response, "X-Mira-Draft-Key"),
  };
}
export interface ProfileDraft {
  displayName: string;
  player: boolean;
  dungeonMaster: boolean;
  owner: string;
  version: string;
  operation?: string;
}
export async function postAccountProfile(
  session: string,
  edit: ProfileDraft & { operation: string },
) {
  const started = Date.now();
  const response = await fetch("/api/account-profile", {
    ...options,
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: {
      "X-Mira-Session": session,
      "X-Mira-Request": "change-profile",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(edit),
  });
  if (response.status === 401) return;
  if (response.status === 200 || response.status === 409) {
    const result = await decode(response, started);
    if (
      edit.owner !== result.profile.owner ||
      (response.status === 200 &&
        (result.profile.displayName !== edit.displayName.trim() ||
          result.profile.player !== edit.player ||
          result.profile.dungeonMaster !== edit.dungeonMaster))
    )
      throw new InvalidResponse();
    return {
      ...result,
      kind:
        response.status === 200 ? ("saved" as const) : ("conflict" as const),
    };
  }
  const { code } = object(await response.json(), ["code"]);
  if (response.status === 422 && code === "invalid_name")
    return { kind: "invalid" } as const;
  if (response.status === 422 && code === "invalid_roles")
    return { kind: "invalidRoles" } as const;
  if (response.status === 503 && code === "profile_unavailable")
    return { kind: "failed" } as const;
  throw new InvalidResponse();
}
