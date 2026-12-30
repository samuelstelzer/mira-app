import type { FastifyInstance } from "fastify";
import Type from "typebox";
import { Value } from "typebox/value";
import type { CorrectCount } from "../application/correct-count.ts";
import { readCookie } from "./session.ts";

const uuid = Type.String({
  pattern: "^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$",
});
const reference = Type.String({ pattern: "^[a-f0-9]{64}$" });
export const correction = Type.Union([
  Type.Object(
    {
      operation: uuid,
      item: uuid,
      basis: reference,
      total: Type.Integer({ minimum: 0, maximum: 2147483647 }),
    },
    { additionalProperties: false },
  ),
  Type.Object(
    {
      operation: uuid,
      item: Type.Union([uuid, Type.Literal("new")]),
      definitionId: Type.String({ minLength: 1 }),
      basis: reference,
      amount: Type.Integer({ minimum: 1, maximum: 2147483647 }),
    },
    { additionalProperties: false },
  ),
]);
export const equipment = Type.Object(
  {
    operation: uuid,
    item: uuid,
    basis: reference,
    equipped: Type.Boolean(),
  },
  { additionalProperties: false },
);
export function countApi(
  api: FastifyInstance,
  origin: string,
  correct: CorrectCount,
) {
  for (const [path, header, schema] of [
    ["/api/character/count", "correct-count", correction],
    ["/api/character/equipment", "set-equipment", equipment],
  ] as const)
    api.post(path, async (request, reply) => {
      const headers = request.headers;
      if (headers.origin !== origin || headers["x-mira-request"] !== header)
        return reply.code(403).send({ code: "forbidden" });
      const browser = readCookie(headers.cookie, "__Host-mira-browser");
      const token = readCookie(headers.cookie, "__Host-mira-session");
      const session = headers["x-mira-session"];
      const target = headers["x-mira-character"];
      if (!browser || !token || !Value.Check(reference, session))
        return reply.code(401).send({ code: "session_changed" });
      if (!Value.Check(reference, target) || !Value.Check(schema, request.body))
        return reply.code(400).send({ code: "invalid_request" });
      const outcome = await correct({
        ...request.body,
        browser,
        token,
        session,
        target,
      });
      if (outcome === "unauthorized")
        return reply.code(401).send({ code: "session_changed" });
      if (outcome === "denied")
        return reply.code(404).send({ code: "character_missing" });
      return typeof outcome === "string" ? { outcome } : outcome;
    });
}
