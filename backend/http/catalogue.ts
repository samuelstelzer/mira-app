import type { FastifyInstance } from "fastify";
import { Value } from "typebox/value";
import {
  readCatalogue,
  type CatalogueReader,
} from "../application/catalogue.ts";
import { categories, entries } from "../infrastructure/catalogue-contract.ts";

export function registerCatalogue(api: FastifyInstance, read: CatalogueReader) {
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
