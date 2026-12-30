import { object, InvalidResponse, uuid } from "./validation";
export async function correctCount(
  session: string,
  target: string,
  command: { item: string; operation: string; basis: string } & (
    | { total: number }
    | { amount: number; definitionId: string }
    | { equipped: boolean }
  ),
  signal: AbortSignal,
) {
  const equipment = "equipped" in command;
  const response = await fetch(
    equipment ? "/api/character/equipment" : "/api/character/count",
    {
      method: "POST",
      mode: "same-origin",
      redirect: "error",
      cache: "no-store",
      signal,
      headers: {
        "Content-Type": "application/json",
        "X-Mira-Session": session,
        "X-Mira-Character": target,
        "X-Mira-Request": equipment ? "set-equipment" : "correct-count",
      },
      body: JSON.stringify(command),
    },
  );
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
  if (!equipment && command.item === "new" && outcome === "saved")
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
