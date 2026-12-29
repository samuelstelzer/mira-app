import Fastify from "fastify";
import type {
  AccountProfileAccess,
  Edit,
} from "../application/account-profile.ts";
import { readCookie } from "./session.ts";

const path = "/api/account-profile";
function validOperation(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      value,
    )
  );
}
function reference(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}
function input(value: unknown): value is Omit<
  Edit,
  "player" | "dungeonMaster"
> & {
  player: unknown;
  dungeonMaster: unknown;
} {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 6)
    return false;
  return (
    "player" in value &&
    "dungeonMaster" in value &&
    "displayName" in value &&
    typeof value.displayName === "string" &&
    "owner" in value &&
    reference(value.owner) &&
    "version" in value &&
    reference(value.version) &&
    "operation" in value &&
    validOperation(value.operation)
  );
}
export function accountProfileApi(
  access: AccountProfileAccess,
  origin: string,
  api = Fastify({ exposeHeadRoutes: false }),
) {
  api.route({
    method: ["GET", "POST"],
    url: path,
    async handler(request, reply) {
      reply.header("Cache-Control", "no-store");
      const headers = request.headers;
      const writing = request.method === "POST";
      if (
        writing &&
        (headers.origin !== origin ||
          headers["x-mira-request"] !== "change-profile")
      )
        return reply.code(403).send({ code: "forbidden" });
      const browser = readCookie(headers.cookie, "__Host-mira-browser");
      const token = readCookie(headers.cookie, "__Host-mira-session");
      const session = headers["x-mira-session"];
      const unauthorized = () =>
        reply.code(401).send({ code: "session_changed" });
      if (!browser || !token || !reference(session)) return unauthorized();
      const missing = () => reply.code(404).send({ code: "not_found" });
      const operation = headers["x-mira-operation"];
      if (operation !== undefined && (writing || !validOperation(operation)))
        return missing();
      if (
        request.url !== path ||
        headers["x-mira-account"] !== undefined ||
        headers["x-mira-owner"] !== undefined
      )
        return missing();
      let edit: Edit | undefined;
      if (writing) {
        if (!input(request.body))
          return reply.code(400).send({ code: "invalid_request" });
        const { player, dungeonMaster } = request.body;
        if (typeof player !== "boolean" || typeof dungeonMaster !== "boolean")
          return reply.code(422).send({ code: "invalid_roles" });
        edit = { ...request.body, player, dungeonMaster };
      }
      const unavailable = () =>
        reply.code(503).send({ code: "profile_unavailable" });
      try {
        const result = await access({
          browser,
          token,
          session,
          ...(operation ? { operation } : {}),
          ...(edit ? { edit } : {}),
        });
        switch (result.kind) {
          case "unauthorized":
            return unauthorized();
          case "foreign":
            return missing();
          case "invalid":
            return reply.code(422).send({ code: "invalid_name" });
          case "unavailable":
            return unavailable();
        }
        reply.header("X-Mira-Remaining-Ms", result.remainingMs);
        reply.header("X-Mira-Profile", result.owner);
        reply.header("X-Mira-Version", result.profile.version);
        if (!writing) reply.header("X-Mira-Draft-Key", result.draftKey);
        if (operation && result.receipt)
          reply.header("X-Mira-Receipt", result.receipt);
        if (result.kind === "conflict") reply.code(409);
        const { displayName, player, dungeonMaster } = result.profile;
        return { displayName, player, dungeonMaster };
      } catch {
        return writing
          ? reply.code(503).send({ code: "unconfirmed" })
          : unavailable();
      }
    },
  });
  return api;
}
