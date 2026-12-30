import { sessionDeadline } from "./session";
import { characterDocument, inventory } from "./characterDocument";
import { definitions, names } from "./definitions";
import {
  InvalidResponse,
  object,
  array,
  unique,
  text,
  uuid,
} from "./validation";
export { InvalidResponse };
export class InvalidCharacter extends Error {}
export class InvalidJson extends Error {}
export class SourceUnavailable extends Error {}

function characterDto(value: unknown) {
  const body = object(value, [
    "character",
    "items",
    "definitions",
    "stackOptions",
    "copyOptions",
  ]);
  function options(key: "copyOptions" | "stackOptions") {
    return array(key in body ? body[key] : []).map((entry) => {
      const option = object(entry, [
        "id",
        "basis",
        "origin",
        "edition",
        "translations",
      ]);
      const { origin } = option;
      if (
        (origin !== "homebrew" && origin !== "compendium") ||
        (origin === "homebrew" && "edition" in option) ||
        !/^[a-f0-9]{64}$/.test(text(option.basis))
      )
        throw new InvalidResponse();
      return {
        stackable: key === "stackOptions",
        id: origin === "homebrew" ? uuid(option.id) : text(option.id),
        basis: text(option.basis),
        origin,
        edition: origin === "compendium" ? text(option.edition) : undefined,
        name: names(option.translations),
      } as const;
    });
  }
  const itemOptions = [...options("stackOptions"), ...options("copyOptions")];
  unique(itemOptions);
  return {
    itemOptions,
    character: characterDocument(body.character),
    items: inventory(body.items),
    definitions: definitions(body.definitions),
  };
}
export type CharacterDto = ReturnType<typeof characterDto>;

export async function fetchCharacter(
  signal: AbortSignal,
  session: string,
  target?: string,
) {
  const started = Date.now();
  const response = await fetch("/api/character", {
    signal,
    cache: "no-store",
    mode: "same-origin",
    redirect: "error",
    headers: {
      "X-Mira-Session": session,
      ...(target === undefined ? {} : { "X-Mira-Character": target }),
    },
  });
  function deadline() {
    return sessionDeadline(
      started,
      Number(response.headers.get("X-Mira-Remaining-Ms")),
    );
  }
  if (response.status === 401) return { kind: "expired" } as const;
  if (response.status === 204 && target === undefined)
    return { kind: "empty", deadline: deadline() } as const;
  if (response.status === 502 || response.status === 504)
    throw new SourceUnavailable();
  if (![200, 404, 409, 500, 503].includes(response.status))
    throw new InvalidResponse();
  const body: unknown = await response.json().catch((error: unknown) => {
    if (error instanceof SyntaxError) throw new InvalidJson();
    throw error;
  });
  if (response.status === 200) {
    const reference = response.headers.get("X-Mira-Character");
    if (
      !reference ||
      !/^[a-f0-9]{64}$/.test(reference) ||
      (target !== undefined && target !== reference)
    )
      throw new InvalidResponse();
    return {
      kind: "sheet",
      reference,
      deadline: deadline(),
      countKey: response.headers.get("X-Mira-Count-Key"),
      dto: characterDto(body),
    } as const;
  }
  if (
    body &&
    typeof body === "object" &&
    Object.keys(body).length === 1 &&
    "code" in body
  ) {
    if (response.status === 404 && body.code === "character_missing")
      return { kind: "denied" } as const;
    if (
      response.status === 409 &&
      body.code === "selection_unavailable" &&
      target === undefined
    )
      return { kind: "multiple", deadline: deadline() } as const;
    if (response.status === 500 && body.code === "character_invalid")
      throw new InvalidCharacter();
    if (response.status === 503 && body.code === "source_unavailable")
      throw new SourceUnavailable();
  }
  throw new InvalidResponse();
}
