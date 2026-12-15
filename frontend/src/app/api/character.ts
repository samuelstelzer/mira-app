interface CharacterDto {
  name: string;
  level: number;
  armorClass: number;
  initiativeBonus: number;
  speedFeet: number;
  abilities: {
    strength: number;
    dexterity: number;
    constitution: number;
    intelligence: number;
    wisdom: number;
    charisma: number;
  };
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
    !isObject(body) ||
    typeof body.name !== "string" ||
    !isObject(body.abilities)
  )
    throw new InvalidResponse();
  const abilities = body.abilities;
  return {
    name: body.name,
    level: integer(body.level),
    maxHitPoints: integer(body.maxHitPoints),
    armorClass: integer(body.armorClass),
    initiativeBonus: integer(body.initiativeBonus),
    speedFeet: integer(body.speedFeet),
    abilities: {
      strength: integer(abilities.strength),
      dexterity: integer(abilities.dexterity),
      constitution: integer(abilities.constitution),
      intelligence: integer(abilities.intelligence),
      wisdom: integer(abilities.wisdom),
      charisma: integer(abilities.charisma),
    },
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function integer(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value))
    throw new InvalidResponse();
  return value;
}
