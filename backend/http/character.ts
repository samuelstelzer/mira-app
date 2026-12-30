import type { SavePlay } from "../application/play.ts";
import { readCookie } from "./session.ts";
import Fastify from "fastify";
import {
  SourceUnavailable,
  type CharacterRead,
} from "../application/character.ts";
import { validateOverview } from "../infrastructure/character-contract.ts";

export function characterApi(
  read: CharacterRead,
  api = Fastify({ exposeHeadRoutes: false }),
) {
  api.get("/api/character", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const headers = request.headers;
    const browser = readCookie(headers.cookie, "__Host-mira-browser");
    const token = readCookie(headers.cookie, "__Host-mira-session");
    const session = headers["x-mira-session"];
    const target = headers["x-mira-character"];
    const item = headers["x-mira-item"];
    const unauthorized = () =>
      reply.code(401).send({ code: "session_changed" });
    if (
      !browser ||
      !token ||
      typeof session !== "string" ||
      !/^[a-f0-9]{64}$/.test(session)
    )
      return unauthorized();
    if (
      (target !== undefined && typeof target !== "string") ||
      (item !== undefined && (!target || typeof item !== "string"))
    )
      return reply.code(404).send({ code: "character_missing" });
    try {
      const result = await read({ browser, token, session, target, item });
      if (result.kind === "unauthorized") return unauthorized();
      reply.header("X-Mira-Remaining-Ms", result.remainingMs);
      switch (result.kind) {
        case "empty":
          return reply.code(204).send();
        case "multiple":
          return reply.code(409).send({ code: "selection_unavailable" });
        case "denied":
          return reply.code(404).send({ code: "character_missing" });
        case "sheet":
          validateOverview(result.snapshot);
          reply.header("X-Mira-Character", result.reference);
          const play = result.play;
          reply.header("X-Mira-Start", play.operation);
          reply.header("X-Mira-Number", play.number);
          if ("startedAt" in play) {
            reply.header("X-Mira-Play-Status", play.status);
            reply.header(
              "X-Mira-Play-Since",
              new Date(play.since).toISOString(),
            );
            reply.header("X-Mira-Played-Ms", play.playedMs);
            if (play.slotVersion)
              reply.header("X-Mira-Slot-Version", play.slotVersion);
            reply.header("X-Mira-Transition", play.transition);
            if (play.lastTransition)
              reply.header("X-Mira-Last-Transition", play.lastTransition);
            reply.header(
              "X-Mira-Started",
              new Date(play.startedAt).toISOString(),
            );
            reply.header(
              "X-Mira-Last-Activity",
              new Date(play.lastActivityAt).toISOString(),
            );
          }
          return result.snapshot;
      }
    } catch (error) {
      if (error instanceof SourceUnavailable)
        return reply.code(503).send({ code: "source_unavailable" });
      return reply.code(500).send({ code: "character_invalid" });
    }
  });
  return api;
}

export function playApi(
  api: ReturnType<typeof characterApi>,
  origin: string,
  save: SavePlay,
) {
  api.post("/api/play", async (request, reply) => {
    const h = request.headers;
    reply.header("Cache-Control", "no-store");
    const action = h["x-mira-request"];
    const spendingDice = action === "spend-dice" || action === "check-dice";
    const spendingSlot = action === "spend-slot" || action === "check-slot";
    const spendingCounter =
      action === "spend-counter" || action === "check-counter";
    const spending = spendingDice || spendingSlot || spendingCounter;
    const transition = h["x-mira-transition"];
    if (
      h.origin !== origin ||
      (action !== "start-play" &&
        action !== "pause-play" &&
        action !== "resume-play" &&
        !spending)
    )
      return reply.code(403).send({ code: "forbidden" });
    const browser = readCookie(h.cookie, "__Host-mira-browser");
    const token = readCookie(h.cookie, "__Host-mira-session");
    const session = h["x-mira-session"],
      target = h["x-mira-character"],
      operation = h["x-mira-start"];
    const valid = (value: unknown): value is string =>
      typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
    const unauthorized = () =>
      reply.code(401).send({ code: "session_changed" });
    if (!browser || !token || !valid(session)) return unauthorized();
    if (
      !valid(target) ||
      !valid(operation) ||
      (!spending && request.body !== undefined) ||
      h["x-mira-item"] !== undefined
    )
      return reply.code(400).send({ code: "invalid_request" });
    const slot = spendingSlot ? readSlot(request.body) : undefined;
    const counter = spendingCounter ? readCounter(request.body) : undefined;
    const dice = spendingDice ? readDice(request.body) : undefined;
    if (
      (spending && !slot && !dice && !counter) ||
      (action === "start-play" || spending
        ? transition !== undefined
        : !valid(transition))
    )
      return reply.code(400).send({ code: "invalid_request" });
    try {
      const result = await save({
        spend: counter
          ? { counter, check: action === "check-counter" }
          : slot
            ? { slot, check: action === "check-slot" }
            : dice
              ? { dice, check: action === "check-dice" }
              : undefined,
        change:
          !spending && action !== "start-play" && valid(transition)
            ? { action, transition }
            : undefined,
        browser,
        token,
        session,
        target,
        operation,
      });
      if (result === "unauthorized") return unauthorized();
      if (result === "denied")
        return reply.code(404).send({ code: "character_missing" });
      if (result === "ready") return reply.code(202).send();
      if (result === "conflict")
        return reply.code(409).send({ code: "start_changed" });
      return reply.code(204).send();
    } catch {
      return reply.code(503).send({ code: "unavailable" });
    }
  });
}

function positive(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 2147483647
  );
}
function readSpend(body: unknown, keys: string[]) {
  if (
    !body ||
    typeof body !== "object" ||
    Object.keys(body).some(
      (k) => !["id", "version", "remaining", ...keys].includes(k),
    )
  )
    return;
  const data = body as Record<string, unknown>;
  const { id, version, remaining } = data;
  if (
    typeof id !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      id,
    ) ||
    typeof version !== "string" ||
    !/^[a-f0-9]{64}$/.test(version) ||
    !positive(remaining)
  )
    return;
  return { data, base: { id, version, remaining } };
}
function readSlot(body: unknown) {
  const spend = readSpend(body, ["rank", "activate", "pactSourceId"]);
  if (!spend) return;
  const { rank, activate, pactSourceId } = spend.data;
  if (
    !positive(rank) ||
    rank > 9 ||
    (activate !== undefined && activate !== "start" && activate !== "resume") ||
    (pactSourceId !== undefined &&
      (typeof pactSourceId !== "string" ||
        !pactSourceId ||
        pactSourceId.includes("\0")))
  )
    return;
  return { ...spend.base, rank, activate, pactSourceId } as const;
}
function readDice(body: unknown) {
  const spend = readSpend(body, ["classId", "die", "amount"]);
  if (!spend) return;
  const { classId, die, amount } = spend.data;
  if (
    typeof classId !== "string" ||
    !classId ||
    classId.includes("\0") ||
    !positive(die) ||
    !positive(amount)
  )
    return;
  return { ...spend.base, classId, die, amount };
}

function readCounter(body: unknown) {
  const spend = readSpend(body, ["sourceId", "key", "linkKey", "amount"]);
  if (!spend) return;
  const { sourceId, key, linkKey, amount } = spend.data;
  function identifier(value: unknown): value is string {
    return typeof value === "string" && !!value && !value.includes("\0");
  }
  if (
    !identifier(sourceId) ||
    !identifier(key) ||
    (linkKey !== undefined && !identifier(linkKey)) ||
    !positive(amount)
  )
    return;
  return { ...spend.base, sourceId, key, linkKey, amount };
}
