import { responses } from "../infrastructure/character-contract.ts";
import {
  categories,
  entries,
  unavailable,
} from "../infrastructure/catalogue-contract.ts";
function catalogue(
  operationId: string,
  schema: typeof categories | typeof entries,
) {
  return {
    get: {
      operationId,
      responses: {
        200: response(
          "Available catalogue material for independent reading",
          schema,
        ),
        503: response("Catalogue unavailable", unavailable),
      },
    },
  };
}
function response<T>(description: string, schema: T) {
  return { description, content: { "application/json": { schema } } };
}

export const openapi = {
  openapi: "3.1.0",
  info: { title: "Mira", version: "1.0.0" },
  paths: {
    "/api/catalogue": catalogue("listCategories", categories),
    "/api/catalogue/spell": catalogue("listSpells", entries),
    "/api/catalogue/class": catalogue("listClasses", entries),
    "/api/character": {
      get: {
        operationId: "readCharacter",
        description:
          "Aktueller Charakter. Der ersten Stufe fehlen beide TP-Felder, danach sind Wurf und Ausgleich verpflichtend.",
        responses: {
          200: response("Berechnungsgrundlagen", responses[200]),
          404: response("Figur fehlt", responses[404]),
          500: response("Inkonsistenter Bestand", responses[500]),
          503: response("Quelle nicht verfügbar", responses[503]),
        },
      },
    },
  },
};
