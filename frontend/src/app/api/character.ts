import { characterDocument, inventory } from "./characterDocument";
import { definitions } from "./definitions";
import { InvalidResponse, object } from "./validation";
export { InvalidResponse };
export class InvalidCharacter extends Error {}
export class InvalidJson extends Error {}
export class SourceUnavailable extends Error {}

function characterDto(value: unknown) {
  const body = object(value, ["character", "items", "definitions"]);
  return {
    character: characterDocument(body.character),
    items: inventory(body.items),
    definitions: definitions(body.definitions),
  };
}
export type CharacterDto = ReturnType<typeof characterDto>;

export async function fetchCharacter(
  signal: AbortSignal,
): Promise<CharacterDto | null> {
  const response = await fetch("/api/character", { signal, cache: "no-store" });
  if (response.status === 502 || response.status === 504)
    throw new SourceUnavailable();
  if (![200, 404, 500, 503].includes(response.status))
    throw new InvalidResponse();
  const body: unknown = await response.json().catch((error: unknown) => {
    if (error instanceof SyntaxError) throw new InvalidJson();
    throw error;
  });
  if (response.status === 200) return characterDto(body);
  if (
    body &&
    typeof body === "object" &&
    Object.keys(body).length === 1 &&
    "code" in body
  ) {
    if (response.status === 404 && body.code === "character_missing")
      return null;
    if (response.status === 500 && body.code === "character_invalid")
      throw new InvalidCharacter();
    if (response.status === 503 && body.code === "source_unavailable")
      throw new SourceUnavailable();
  }
  throw new InvalidResponse();
}
