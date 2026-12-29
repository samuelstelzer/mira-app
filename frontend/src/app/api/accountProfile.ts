import { sessionDeadline } from "./session";
import { InvalidResponse, object, text } from "./validation";

export async function fetchAccountProfile(
  session: string,
  signal: AbortSignal,
) {
  const started = Date.now();
  const response = await fetch("/api/account-profile", {
    signal,
    cache: "no-store",
    mode: "same-origin",
    redirect: "error",
    headers: { "X-Mira-Session": session },
  });
  if (response.status === 401) return;
  if (response.status !== 200) throw Error("Profilabruf fehlgeschlagen");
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
    profile: { displayName: text(displayName), player, dungeonMaster },
  };
}
