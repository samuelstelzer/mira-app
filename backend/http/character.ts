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
    const transition = h["x-mira-transition"];
    if (
      h.origin !== origin ||
      (action !== "start-play" &&
        action !== "pause-play" &&
        action !== "resume-play" &&
        action !== "spend-slot" &&
        action !== "check-slot")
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
      (action !== "spend-slot" &&
        action !== "check-slot" &&
        request.body !== undefined) ||
      h["x-mira-item"] !== undefined
    )
      return reply.code(400).send({ code: "invalid_request" });
    const spending = action === "spend-slot" || action === "check-slot";
    const slot = spending ? readSlot(request.body) : undefined;
    if (
      (spending && !slot) ||
      (action === "start-play" || spending
        ? transition !== undefined
        : !valid(transition))
    )
      return reply.code(400).send({ code: "invalid_request" });
    try {
      const result = await save({
        spend: slot ? { slot, check: action === "check-slot" } : undefined,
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

function readSlot(body: unknown) {
  if (
    !body ||
    typeof body !== "object" ||
    Object.keys(body).some(
      (k) =>
        ![
          "id",
          "version",
          "rank",
          "remaining",
          "pactSourceId",
          "activate",
        ].includes(k),
    )
  )
    return;
  const { id, version, rank, remaining, pactSourceId, activate } =
    body as Record<string, unknown>;
  if (
    (activate !== undefined && activate !== "start" && activate !== "resume") ||
    typeof id !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      id,
    ) ||
    typeof version !== "string" ||
    !/^[a-f0-9]{64}$/.test(version) ||
    typeof rank !== "number" ||
    !Number.isInteger(rank) ||
    rank < 1 ||
    rank > 9 ||
    typeof remaining !== "number" ||
    !Number.isInteger(remaining) ||
    remaining < 1 ||
    remaining > 2147483647 ||
    (pactSourceId !== undefined &&
      (typeof pactSourceId !== "string" ||
        !pactSourceId ||
        pactSourceId.includes("\0")))
  )
    return;
  return { id, version, rank, remaining, pactSourceId, activate } as const;
}
