import type { CharacterCorrection } from "../application/correct-character.ts";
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
          validateOverviewSchema(result.snapshot);
          reply.header("X-Mira-Character", result.reference);
          reply.header("X-Mira-Damage-Key", result.damageKey);
          reply.header("X-Mira-Basis", result.basis);
          reply.header("X-Mira-Count-Key", result.countKey);
          return result.snapshot;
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
