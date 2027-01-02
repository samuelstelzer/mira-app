import { sessionDeadline } from "./session";
import {
  characterDocument,
  inventory,
  recordedLevels,
} from "./characterDocument";
import { definitions, names } from "./definitions";
import {
  InvalidResponse,
  object,
  uuid,
  text,
  array,
  integer,
  unique,
} from "./validation";
export { InvalidResponse };
export class InvalidCharacter extends Error {}
export class InvalidJson extends Error {}
export class SourceUnavailable extends Error {}

function readOptions(raw: unknown) {
  const result = array(raw).map((item) => {
    const row = object(item, [
      "id",
      "type",
      "edition",
      "speedFeet",
      "darkvision",
    ]);
    const { type } = row;
    if (type !== "species" && type !== "background" && type !== "feat")
      throw new InvalidResponse();
    const basic = {
      id: text(row.id),
      edition: text(row.edition),
      type,
    } as const;
    if (type === "species") {
      if (typeof row.darkvision !== "boolean") throw new InvalidResponse();
      return {
        ...basic,
        speedFeet: integer(row.speedFeet, 0),
        darkvision: row.darkvision,
      };
    }
    if ("speedFeet" in row || "darkvision" in row) throw new InvalidResponse();
    return basic;
  });
  unique(result);
  return result;
}
function characterDto(value: unknown) {
  const body = object(value, [
    "character",
    "items",
    "definitions",
    "originOptions",
    "classOptions",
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
    classOptions:
      "classOptions" in body
        ? array(body.classOptions).map((v) => {
            const row = object(v, ["id", "hitDie"]);
            return { id: text(row.id), hitDie: integer(row.hitDie, 1) };
          })
        : undefined,
    originOptions:
      "originOptions" in body ? readOptions(body.originOptions) : undefined,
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
    const damageKey = response.headers.get("X-Mira-Damage-Key");
    const basis = response.headers.get("X-Mira-Basis");
    if (
      !basis ||
      !/^[a-f0-9]{64}$/.test(basis) ||
      !damageKey ||
      !/^[a-f0-9]{64}$/.test(damageKey) ||
      !reference ||
      !/^[a-f0-9]{64}$/.test(reference) ||
      (target !== undefined && target !== reference)
    )
      throw new InvalidResponse();
    return {
      kind: "sheet",
      damageKey,
      basis,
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

export interface CreationDto {
  recordedMaximum?: number;
  language?: string;
  levels?: ReturnType<typeof recordedLevels>;
  operation: string;
  name: string;
  ruleSet: string;
  version: string;
  baseAbilities: Partial<
    Record<
      | "strength"
      | "dexterity"
      | "constitution"
      | "intelligence"
      | "wisdom"
      | "charisma",
      number
    >
  >;
}
export function storedCreation(raw: string): CreationDto {
  const value = object(JSON.parse(raw), [
    "recordedMaximum",
    "language",
    "operation",
    "name",
    "ruleSet",
    "version",
    "baseAbilities",
    "levels",
  ]);
  const partial = characterDocument({
    kind: "partial",
    name: value.name,
    baseAbilities: value.baseAbilities,
  });
  return {
    name: partial.name,
    ...("recordedMaximum" in value
      ? { recordedMaximum: integer(value.recordedMaximum, 1) }
      : {}),
    ...("language" in value ? { language: text(value.language) } : {}),
    ...("levels" in value ? { levels: recordedLevels(value.levels) } : {}),
    baseAbilities: partial.baseAbilities,
    ruleSet: text(value.ruleSet),
    version: text(value.version),
    operation: uuid(value.operation),
  };
}
export async function postCharacter(
  session: string,
  input: CreationDto,
  checkOnly = false,
  signal?: AbortSignal,
) {
  const response = await fetch("/api/character", {
    method: "POST",
    cache: "no-store",
    mode: "same-origin",
    redirect: "error",
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000),
    headers: {
      "Content-Type": "application/json",
      "X-Mira-Session": session,
      "X-Mira-Request": checkOnly ? "reconcile-character" : "create-character",
    },
    body: JSON.stringify(input),
  });
  const body: unknown = await response.json();
  if (response.status === 200) {
    const { reference } = object(body, ["reference"]);
    if (typeof reference === "string" && /^[a-f0-9]{64}$/.test(reference))
      return { reference };
  } else {
    const { code } = object(body, ["code"]);
    if (checkOnly && response.status === 404 && code === "creation_absent")
      return "absent" as const;
    if (response.status === 410 && code === "creation_removed")
      return "removed" as const;
    if (response.status === 409 && code === "character_exists")
      return "conflict" as const;
    if (response.status === 401 && code === "session_changed")
      return "expired" as const;
    if (response.status === 400 && code === "invalid_request")
      return "invalid" as const;
    if (response.status === 422 && code === "rules_unavailable")
      return "rules" as const;
  }
  throw new InvalidResponse();
}

export async function patchCharacter(
  session: string,
  target: string,
  input: unknown,
) {
  const response = await fetch("/api/character", {
    method: "PATCH",
    mode: "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      "X-Mira-Session": session,
      "X-Mira-Character": target,
      "X-Mira-Request": "correct-character",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  if (response.status === 204) return "saved" as const;
  const { code } = object(await response.json(), ["code"]);
  if (response.status === 401 && code === "session_changed")
    return "expired" as const;
  if (response.status === 404 && code === "character_missing")
    return "denied" as const;
  if (response.status === 409 && code === "character_changed")
    return "conflict" as const;
  if (
    (response.status === 422 && code === "correction_invalid") ||
    (response.status === 400 && code === "invalid_request")
  )
    return "invalid" as const;
  throw new InvalidResponse();
}
