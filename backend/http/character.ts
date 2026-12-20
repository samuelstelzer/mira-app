import Fastify from "fastify";
import {
  SourceUnavailable,
  type CharacterRead,
} from "../application/character.ts";
import { validateOverview } from "../infrastructure/character-contract.ts";

export function characterApi(read: CharacterRead) {
  const api = Fastify({ exposeHeadRoutes: false });
  api.get("/api/character", async (_, reply) => {
    try {
      const result = await read();
      if (!result) return reply.code(404).send({ code: "character_missing" });
      validateOverview(result);
      return result;
    } catch (error) {
      if (error instanceof SourceUnavailable)
        return reply.code(503).send({ code: "source_unavailable" });
      return reply.code(500).send({ code: "character_invalid" });
    }
  });
  return api;
}
