import { sessionDeadline } from "./session";
import {
  characterDocument,
  inventory,
  recordedLevels,
} from "./characterDocument";
import { definitions } from "./definitions";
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
function instant(value: unknown) {
  const ms = integer(value, 0);
  if (!Number.isFinite(new Date(ms).getTime())) throw new InvalidResponse();
  return ms;
}

function intervals(
  value: unknown,
  start: number,
  end: number,
  duration: number,
) {
  const boundaries = array(value).map(instant);
  let since = start,
    played = 0;
  for (const [index, at] of boundaries.entries()) {
    if (at < since || at > end) throw new InvalidResponse();
    if (index % 2 === 0) played += at - since;
    since = at;
  }
  if (
    since > end ||
    played + (boundaries.length % 2 === 0 ? end - since : 0) !== duration
  )
    throw new InvalidResponse();
  return boundaries;
}
function finishedPlay(value: unknown) {
  const record = object(value, [
    "operation",
    "transition",
    "number",
    "startedAt",
    "endedAt",
    "playedMs",
    "boundaries",
  ]);
  const operation = text(record.operation),
    transition = text(record.transition);
  if (![operation, transition].every((ref) => /^[a-f0-9]{64}$/.test(ref)))
    throw new InvalidResponse();
  const startedAt = instant(record.startedAt),
    endedAt = instant(record.endedAt),
    playedMs = integer(record.playedMs, 0);
  return {
    operation,
    transition,
    number: integer(record.number, 1),
    startedAt,
    endedAt,
    playedMs,
    boundaries: intervals(record.boundaries, startedAt, endedAt, playedMs),
  };
}
function playState(headers: Headers, body: Record<string, unknown>) {
  const operation = headers.get("X-Mira-Start");
  const slotVersion = headers.get("X-Mira-Slot-Version") ?? undefined;
  if (slotVersion !== undefined && !/^[a-f0-9]{64}$/.test(slotVersion))
    throw new InvalidResponse();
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
  const status = headers.get("X-Mira-Play-Status");
  const since = headers.get("X-Mira-Play-Since");
  const duration = headers.get("X-Mira-Played-Ms");
  const transition = headers.get("X-Mira-Transition");
  const lastTransition = headers.get("X-Mira-Last-Transition");
  if (
    [
      started,
      activity,
      status,
      since,
      duration,
      transition,
      lastTransition,
    ].every((value) => value === null)
  ) {
    if (body.timeline !== undefined) throw new InvalidResponse();
    return {
      operation,
      number,
      finished:
        body.finished === undefined ? undefined : finishedPlay(body.finished),
    };
  }
  if (
    (status !== "active" && status !== "paused") ||
    !transition ||
    !/^[a-f0-9]{64}$/.test(transition) ||
    (lastTransition !== null && !/^[a-f0-9]{64}$/.test(lastTransition)) ||
    (status === "paused" && !lastTransition) ||
    !duration ||
    !/^\d+$/.test(duration) ||
    !Number.isSafeInteger(Number(duration)) ||
    !since ||
    !Number.isFinite(Date.parse(since)) ||
    !started ||
    !activity ||
    !Number.isFinite(Date.parse(started)) ||
    !Number.isFinite(Date.parse(activity)) ||
    (status === "paused" && Date.parse(since) < Date.parse(activity)) ||
    Date.parse(since) < Date.parse(started) ||
    Date.parse(activity) < Date.parse(started)
  )
    throw new InvalidResponse();
  if (body.finished !== undefined) throw new InvalidResponse();
  const timeline = object(body.timeline, ["observedAt", "boundaries"]);
  const observedAt = instant(timeline.observedAt);
  const boundaries = intervals(
    timeline.boundaries,
    Date.parse(started),
    observedAt,
    Number(duration),
  );
  if (
    (boundaries.at(-1) ?? Date.parse(started)) !== Date.parse(since) ||
    (boundaries.length % 2 === 1) !== (status === "paused")
  )
    throw new InvalidResponse();
  return {
    operation,
    number,
    slotVersion,
    lastTransition,
    timing: {
      timeline: { observedAt, boundaries },
      status,
      since: new Date(since),
      playedMs: Number(duration),
      transition,
      startedAt: new Date(started),
      lastActivityAt: new Date(activity),
    },
  } as const;
}

export async function postPlay(
  session: string,
  target: string,
  operation: string,
  change: { status: "active" | "paused"; transition: string } | undefined,
  signal: AbortSignal,
  endedAt?: number,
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
      "X-Mira-Request":
        endedAt !== undefined
          ? "finish-play"
          : change
            ? change.status === "active"
              ? "pause-play"
              : "resume-play"
            : "start-play",
      ...(change ? { "X-Mira-Transition": change.transition } : {}),
      ...(endedAt !== undefined
        ? { "X-Mira-End": new Date(endedAt).toISOString() }
        : {}),
      "X-Mira-Start": operation,
    },
  });
  if (response.status === 204) return "confirmed";
  if (response.status === 401) return "expired";
  if (response.status === 404) return "denied";
  if ([400, 403, 409].includes(response.status)) return "rejected";
  return "uncertain";
}

export async function postSpend(
  session: string,
  target: string,
  operation: string,
  spend:
    | {
        id: string;
        version: string;
        remaining: number;
        sourceId: string;
        key: string;
        linkKey?: string;
        amount: number;
      }
    | {
        id: string;
        remaining: number;
        version: string;
        classId: string;
        die: number;
        amount: number;
      }
    | {
        activate?: "start" | "resume";
        id: string;
        rank: number;
        remaining: number;
        version: string;
        pactSourceId?: string;
      },
  check: boolean,
  signal: AbortSignal,
) {
  const response = await fetch("/api/play", {
    method: "POST",
    cache: "no-store",
    mode: "same-origin",
    redirect: "error",
    signal,
    headers: {
      "Content-Type": "application/json",
      "X-Mira-Session": session,
      "X-Mira-Character": target,
      "X-Mira-Start": operation,
      "X-Mira-Request":
        "sourceId" in spend
          ? check
            ? "check-counter"
            : "spend-counter"
          : "die" in spend
            ? check
              ? "check-dice"
              : "spend-dice"
            : check
              ? "check-slot"
              : "spend-slot",
    },
    body: JSON.stringify(spend),
  });
  if (response.status === 204) return "confirmed";
  if (response.status === 202 && check) return "ready";
  if (response.status === 401) return "expired";
  if (response.status === 404) return "denied";
  if ([400, 403, 409].includes(response.status)) return "rejected";
  return "uncertain";
}

function characterDto(body: Record<string, unknown>) {
  return {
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
  checkFinish?: string,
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
      ...(checkFinish ? { "X-Mira-Check-Finish": checkFinish } : {}),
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
    const data = object(body, [
      "character",
      "items",
      "definitions",
      "originOptions",
      "classOptions",
      "finished",
      "timeline",
      "checkedFinish",
    ]);
    let checkedFinish;
    if (data.checkedFinish !== undefined) {
      const checked = object(data.checkedFinish, [
        "operation",
        "transition",
        "number",
        "endedAt",
      ]);
      if (
        !checkFinish ||
        checked.operation !== checkFinish ||
        !/^[a-f0-9]{64}$/.test(text(checked.transition))
      )
        throw new InvalidResponse();
      checkedFinish = {
        operation: checkFinish,
        transition: text(checked.transition),
        number: integer(checked.number, 1),
        endedAt: instant(checked.endedAt),
      };
    }
    return {
      kind: "sheet",
      damageKey,
      basis,
      checkedFinish,
      reference,
      deadline: deadline(),
      dto: characterDto(data),
      play: playState(response.headers, data),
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
