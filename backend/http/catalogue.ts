import type { FastifyInstance } from "fastify";
import { Value } from "typebox/value";
import {
  readCatalogue,
  searchNames,
  type CatalogueReader,
} from "../application/catalogue.ts";
import {
  categories,
  entries,
  matches,
} from "../infrastructure/catalogue-contract.ts";

export function registerCatalogue(api: FastifyInstance, read: CatalogueReader) {
  api.get<{ Querystring: { q?: unknown } }>(
    "/api/name-search",
    async (request, reply) => {
      reply.header("Cache-Control", "no-store");
      const { q } = request.query;
      if (typeof q !== "string" || !q.trim())
        return reply.code(400).send({ code: "invalid_query" });
      try {
        const result = await searchNames(read, q);
        if (!Value.Check(matches, result))
          throw new Error("Invalid search result");
        return result;
      } catch {
        return reply.code(503).send({ code: "catalogue_unavailable" });
      }
    },
  );
  for (const category of [undefined, "spell", "class"] as const) {
    api.get(
      category ? "/api/catalogue/" + category : "/api/catalogue",
      async (_, reply) => {
        reply.header("Cache-Control", "no-store");
        try {
          const result = await readCatalogue(read, category);
          if (!Value.Check(category ? entries : categories, result))
            throw new Error("Invalid catalogue");
          return result;
        } catch {
          return reply.code(503).send({ code: "catalogue_unavailable" });
        }
      },
    );
  }
}
