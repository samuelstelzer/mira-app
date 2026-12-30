import { object, InvalidResponse, uuid } from "./validation";
export async function correctCount(
  session: string,
  target: string,
  command: { item: string; operation: string; basis: string } & (
    { total: number } | { amount: number; definitionId: string }
  ),
  signal: AbortSignal,
) {
  const response = await fetch("/api/character/count", {
    method: "POST",
    mode: "same-origin",
    redirect: "error",
    cache: "no-store",
    signal,
    headers: {
      "Content-Type": "application/json",
      "X-Mira-Session": session,
      "X-Mira-Character": target,
      "X-Mira-Request": "correct-count",
    },
    body: JSON.stringify(command),
  });
  if (response.status === 401) return "expired" as const;
  const body: unknown = await response.json();
  if (
    response.status === 404 &&
    object(body, ["code"]).code === "character_missing"
  )
    return "denied" as const;
  if (
    response.status === 400 &&
    object(body, ["code"]).code === "invalid_request"
  )
    return "invalid" as const;
  if (response.status !== 200) throw new InvalidResponse();
  const { outcome, item } = object(body, ["outcome", "item"]);
  if (command.item === "new" && outcome === "saved")
    return { outcome, item: uuid(item) } as const;
  if (item !== undefined) throw new InvalidResponse();
  if (
    outcome === "saved" ||
    outcome === "invalid" ||
    outcome === "unavailable" ||
    outcome === "conflict"
  )
    return outcome;
  throw new InvalidResponse();
}
