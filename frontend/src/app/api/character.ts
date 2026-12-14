interface CharacterDto {
  name: string;
  level: number;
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

  const body: unknown = await response.json();
  if (
    !body ||
    typeof body !== "object" ||
    !("name" in body) ||
    typeof body.name !== "string" ||
    !("level" in body) ||
    typeof body.level !== "number" ||
    !Number.isInteger(body.level)
  ) {
    throw new InvalidResponse();
  }
  return { name: body.name, level: body.level };
}
