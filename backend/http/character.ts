import type { CharacterCorrection } from "../application/correct-character.ts";
import type { SavePlay } from "../application/play.ts";
import { readCookie } from "./session.ts";
import Fastify from "fastify";
import {
  SourceUnavailable,
  type CharacterRead,
  type CharacterCreation,
} from "../application/character.ts";
import {
  parseCreation,
  parseCorrection,
  validateOverviewSchema,
} from "../infrastructure/character-contract.ts";

export function characterApi(
  read: CharacterRead,
  api = Fastify({ exposeHeadRoutes: false }),
  creation?: {
    origin: string;
    save: CharacterCreation;
    correct?: CharacterCorrection;
  },
) {
  api.get("/api/character", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const headers = request.headers;
    const browser = readCookie(headers.cookie, "__Host-mira-browser");
    const token = readCookie(headers.cookie, "__Host-mira-session");
    const session = headers["x-mira-session"];
    const target = headers["x-mira-character"];
    const item = headers["x-mira-item"];
    const checkFinish = headers["x-mira-check-finish"];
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
      (item !== undefined && (!target || typeof item !== "string")) ||
      (checkFinish !== undefined &&
        (typeof checkFinish !== "string" ||
          !/^[a-f0-9]{64}$/.test(checkFinish)))
    )
      return reply.code(404).send({ code: "character_missing" });
    try {
      const result = await read({
        browser,
        token,
        session,
        target,
        item,
        checkFinish,
      });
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
          validateOverviewSchema(result.snapshot);
          reply.header("X-Mira-Character", result.reference);
          reply.header("X-Mira-Damage-Key", result.damageKey);
          reply.header("X-Mira-Basis", result.basis);
          const play = result.play;
          const sheet = {
            ...result.snapshot,
            checkedFinish: result.checkedFinish,
          };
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
          if ("startedAt" in play)
            return {
              ...sheet,
              timeline: {
                observedAt: play.observedAt,
                boundaries: play.boundaries,
              },
            };
          return play.finished ? { ...sheet, finished: play.finished } : sheet;
      }
    } catch (error) {
      if (error instanceof SourceUnavailable)
        return reply.code(503).send({ code: "source_unavailable" });
      return reply.code(500).send({ code: "character_invalid" });
    }
  });
  if (creation)
    api.post("/api/character", async (request, reply) => {
      reply.header("Cache-Control", "no-store");
      const headers = request.headers;
      if (
        headers.origin !== creation.origin ||
        (headers["x-mira-request"] !== "create-character" &&
          headers["x-mira-request"] !== "reconcile-character")
      )
        return reply.code(403).send({ code: "forbidden" });
      const browser = readCookie(headers.cookie, "__Host-mira-browser");
      const token = readCookie(headers.cookie, "__Host-mira-session");
      const session = headers["x-mira-session"];
      const unauthorized = () =>
        reply.code(401).send({ code: "session_changed" });
      if (
        !browser ||
        !token ||
        typeof session !== "string" ||
        !/^[a-f0-9]{64}$/.test(session)
      )
        return unauthorized();
      const input = parseCreation(request.body);
      if (
        !input ||
        headers["x-mira-character"] !== undefined ||
        headers["x-mira-item"] !== undefined
      )
        return reply.code(400).send({ code: "invalid_request" });
      try {
        const result = await creation.save({
          input,
          browser,
          token,
          session,
          checkOnly: headers["x-mira-request"] === "reconcile-character",
        });
        switch (result.kind) {
          case "unauthorized":
            return unauthorized();
          case "absent":
            return reply.code(404).send({ code: "creation_absent" });
          case "removed":
            return reply.code(410).send({ code: "creation_removed" });
          case "conflict":
            return reply.code(409).send({ code: "character_exists" });
          case "rules":
            return reply.code(422).send({ code: "rules_unavailable" });
          case "saved":
            return { reference: result.reference };
        }
      } catch {
        return reply.code(503).send({ code: "unavailable" });
      }
    });
  const correct = creation?.correct;
  if (creation && correct)
    api.patch("/api/character", async (request, reply) => {
      reply.header("Cache-Control", "no-store");
      const headers = request.headers;
      if (
        headers.origin !== creation.origin ||
        headers["x-mira-request"] !== "correct-character"
      )
        return reply.code(403).send({ code: "forbidden" });
      const browser = readCookie(headers.cookie, "__Host-mira-browser");
      const token = readCookie(headers.cookie, "__Host-mira-session");
      const session = headers["x-mira-session"],
        target = headers["x-mira-character"];
      if (
        !browser ||
        !token ||
        typeof session !== "string" ||
        !/^[a-f0-9]{64}$/.test(session)
      )
        return reply.code(401).send({ code: "session_changed" });
      if (
        typeof target !== "string" ||
        !/^[a-f0-9]{64}$/.test(target) ||
        headers["x-mira-item"] !== undefined
      )
        return reply.code(404).send({ code: "character_missing" });
      const input = parseCorrection(request.body);
      if (!input) return reply.code(400).send({ code: "invalid_request" });
      try {
        const result = await correct({
          browser,
          token,
          session,
          target,
          input,
        });
        switch (result) {
          case "saved":
            return reply.code(204).send();
          case "invalid":
            return reply.code(422).send({ code: "correction_invalid" });
          case "unauthorized":
            return reply.code(401).send({ code: "session_changed" });
          case "denied":
            return reply.code(404).send({ code: "character_missing" });
          case "conflict":
            return reply.code(409).send({ code: "character_changed" });
        }
      } catch {
        return reply.code(503).send({ code: "source_unavailable" });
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
        action !== "finish-play" &&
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
    const end = h["x-mira-end"];
    let change: Parameters<SavePlay>[0]["change"];
    if (action === "finish-play") {
      if (
        !valid(transition) ||
        typeof end !== "string" ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(end) ||
        !Number.isFinite(Date.parse(end)) ||
        new Date(end).toISOString() !== end
      )
        return reply.code(400).send({ code: "invalid_request" });
      change = { action, transition, endedAt: Date.parse(end) };
    } else {
      if (end !== undefined)
        return reply.code(400).send({ code: "invalid_request" });
      if (!spending && action !== "start-play" && valid(transition))
        change = { action, transition };
    }
    try {
      const result = await save({
        change,
        spend: counter
          ? { counter, check: action === "check-counter" }
          : slot
            ? { slot, check: action === "check-slot" }
            : dice
              ? { dice, check: action === "check-dice" }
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
