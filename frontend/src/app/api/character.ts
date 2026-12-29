import { sessionDeadline } from "./session";
import { characterDocument, inventory } from "./characterDocument";
import { definitions } from "./definitions";
import { InvalidResponse, object } from "./validation";
export { InvalidResponse };
export class InvalidCharacter extends Error {}
export class InvalidJson extends Error {}
export class SourceUnavailable extends Error {}

function playState(headers: Headers) {
  const operation = headers.get("X-Mira-Start");
  const raw = headers.get("X-Mira-Number");
  const number = Number(raw);
  if (
    !operation ||
    !/^[a-f0-9]{64}$/.test(operation) ||
    !Number.isSafeInteger(number) ||
    number < 1 ||
    String(number) !== raw
  )
    throw new InvalidResponse();
  const started = headers.get("X-Mira-Started"),
    activity = headers.get("X-Mira-Last-Activity");
  if (started === null && activity === null) return { operation, number };
  if (
    !started ||
    !activity ||
    !Number.isFinite(Date.parse(started)) ||
    !Number.isFinite(Date.parse(activity)) ||
    Date.parse(activity) < Date.parse(started)
  )
    throw new InvalidResponse();
  return {
    operation,
    number,
    timing: {
      startedAt: new Date(started),
      lastActivityAt: new Date(activity),
    },
  };
}

export async function postStart(
  session: string,
  target: string,
  operation: string,
  signal: AbortSignal,
) {
  const response = await fetch("/api/play", {
    method: "POST",
    cache: "no-store",
    mode: "same-origin",
    redirect: "error",
    signal,
    headers: {
      "X-Mira-Session": session,
      "X-Mira-Character": target,
      "X-Mira-Request": "start-play",
      "X-Mira-Start": operation,
    },
  });
  if (response.status === 204) return "confirmed";
  if (response.status === 401) return "expired";
  if (response.status === 404) return "denied";
  if ([400, 403, 409].includes(response.status)) return "rejected";
  return "uncertain";
}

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
      dto: characterDto(body),
      play: playState(response.headers),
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
