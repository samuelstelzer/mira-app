import type { FastifyInstance } from "fastify";
import { Value } from "typebox/value";
import {
  readCatalogue,
  readPublishedRule,
  InvalidPublishedRule,
  searchNames,
  type CatalogueReader,
} from "../application/catalogue.ts";
import {
  categories,
  entries,
  matches,
  publishedRule,
} from "../infrastructure/catalogue-contract.ts";

export function registerCatalogue(api: FastifyInstance, read: CatalogueReader) {
  api.get<{ Params: { id: string }; Querystring: { from?: unknown } }>(
    "/api/rules/:id",
    async (request, reply) => {
      reply.header("Cache-Control", "no-store");
      try {
        const { from } = request.query;
        if (from !== undefined && from !== "catalogue")
          return reply.code(404).send({ code: "rule_unavailable" });
        const rule = await readPublishedRule(read, request.params.id, from);
        if (!rule) return reply.code(404).send({ code: "rule_unavailable" });
        if (!Value.Check(publishedRule, rule)) throw new InvalidPublishedRule();
        return rule;
      } catch (error) {
        if (error instanceof InvalidPublishedRule)
          return reply.code(500).send({ code: "invalid_rule" });
        return reply.code(503).send({ code: "catalogue_unavailable" });
      }
    },
  );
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
  for (const category of [
    undefined,
    "spell",
    "class",
    "equipment",
    "creature",
  ] as const) {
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
