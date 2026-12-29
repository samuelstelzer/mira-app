import Fastify from "fastify";
import type { AccountProfileRead } from "../application/account-profile.ts";
import { readCookie } from "./session.ts";

export function accountProfileApi(
  read: AccountProfileRead,
  api = Fastify({ exposeHeadRoutes: false }),
) {
  api.get("/api/account-profile", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const headers = request.headers;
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
    if (
      request.url !== "/api/account-profile" ||
      headers["x-mira-account"] !== undefined ||
      headers["x-mira-owner"] !== undefined
    )
      return reply.code(404).send({ code: "not_found" });
    const unavailable = () =>
      reply.code(503).send({ code: "profile_unavailable" });
    try {
      const result = await read({ browser, token, session });
      if (result.kind === "unauthorized") return unauthorized();
      if (result.kind === "unavailable") return unavailable();
      reply.header("X-Mira-Remaining-Ms", result.remainingMs);
      const { displayName, player, dungeonMaster } = result.profile;
      return { displayName, player, dungeonMaster };
    } catch {
      return unavailable();
    }
  });
  return api;
}
