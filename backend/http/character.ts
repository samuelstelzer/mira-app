import { readCookie } from "./session.ts";
import Fastify from "fastify";
import {
  SourceUnavailable,
  type CharacterRead,
} from "../application/character.ts";
import { validateOverviewSchema } from "../infrastructure/character-contract.ts";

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
          validateOverviewSchema(result.snapshot);
          reply.header("X-Mira-Character", result.reference);
          reply.header("X-Mira-Damage-Key", result.damageKey);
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
