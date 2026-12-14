interface CharacterDto {
  name: string;
  level: number;
  currentHitPoints: number | null;
  maxHitPoints: number;
}

export class InvalidResponse extends Error {}

export async function fetchCharacter(
  signal: AbortSignal,
): Promise<CharacterDto | null> {
  const response = await fetch("/api/character", { signal, cache: "no-store" });
  if (response.status === 404) {
    const error: unknown = await response.json();
    if (
      error &&
      typeof error === "object" &&
      "detail" in error &&
      error.detail === "character_missing"
    ) {
      return null;
    }
  }
  if (!response.ok) throw new Error("Abruf fehlgeschlagen");

  const body: unknown = await response.json().catch((error: unknown) => {
    if (error instanceof SyntaxError) throw new InvalidResponse();
    throw error;
  });
  if (
    !body ||
    typeof body !== "object" ||
    !("name" in body) ||
    typeof body.name !== "string" ||
    !("level" in body) ||
    typeof body.level !== "number" ||
    !Number.isInteger(body.level) ||
    !("currentHitPoints" in body) ||
    (body.currentHitPoints !== null &&
      (typeof body.currentHitPoints !== "number" ||
        !Number.isInteger(body.currentHitPoints))) ||
    !("maxHitPoints" in body) ||
    typeof body.maxHitPoints !== "number" ||
    !Number.isInteger(body.maxHitPoints)
  ) {
    throw new InvalidResponse();
  }
  const { name, level, currentHitPoints, maxHitPoints } = body;
  return { name, level, currentHitPoints, maxHitPoints };
}
