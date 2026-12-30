import Fastify from "fastify";
import type { sessions } from "../application/sign-in.ts";
import type { changePassword } from "../application/change-password.ts";
import type { registrationLinks } from "../application/registration.ts";
const previewPath = "/api/registration";
const completionPath = "/api/registration/complete";
const previewCookie = "__Host-mira-registration";
const registrationPath = "/api/registration-links";
const browserCookie = "__Host-mira-browser";
const sessionCookie = "__Host-mira-session";
const passwordPath = "/api/password";
const activityPath = "/api/session/activity";
function cookie(name: string, value: string) {
  return name + "=" + value + "; Path=/; Secure; HttpOnly; SameSite=Strict";
}
function sessionCookies(browser: string, token: string) {
  return [
    cookie(sessionCookie, token),
    cookie(browserCookie, browser) + "; Max-Age=172800",
  ];
}
export function readCookie(header: string | undefined, name: string) {
  const key = name + "=";
  const values = header
    ?.split(";")
    .map((item) => item.trim())
    .filter((item) => item.startsWith(key));
  const value = values?.length === 1 ? values[0]?.slice(key.length) : undefined;
  return value && /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}

export function sessionApi(
  access: ReturnType<typeof sessions>,
  origin: string,
  registration?: Pick<
    ReturnType<typeof registrationLinks>,
    "request" | "preview" | "complete"
  >,
  change?: ReturnType<typeof changePassword>,
) {
  if (
    new URL(origin).origin !== origin ||
    !/^https:\/\/|^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)
  )
    throw Error("Invalid Mira origin");
  const api = Fastify({ exposeHeadRoutes: false, bodyLimit: 8192 });
  api.addHook("onRequest", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const site = request.headers["sec-fetch-site"];
    if (
      request.url !== "/api/session" &&
      request.url !== activityPath &&
      request.url !== passwordPath &&
      request.url !== "/api/character" &&
      request.url !== registrationPath &&
      request.url !== completionPath &&
      request.url !== previewPath
    )
      return reply.code(404).send({ code: "not_found" });
    if (
      (site && site !== "same-origin") ||
      (request.headers.origin && request.headers.origin !== origin)
    ) {
      return reply.code(403).send({ code: "forbidden" });
    }
  });
  api.setErrorHandler((error, _, reply) => {
    const malformed =
      error instanceof Error &&
      "statusCode" in error &&
      typeof error.statusCode === "number" &&
      error.statusCode >= 400 &&
      error.statusCode < 500;
    return malformed
      ? reply.code(400).send({ code: "invalid_request" })
      : reply.code(503).send({ code: "unavailable" });
  });
  api.get("/api/session", async (request, reply) => {
    const header = request.headers.cookie;
    const state = await access.check(
      readCookie(header, browserCookie),
      readCookie(header, sessionCookie),
    );
    if (!state.authenticated && state.browser)
      reply.header("Set-Cookie", cookie(browserCookie, state.browser));
    if (!state.authenticated) {
      if (state.expired) reply.header("X-Mira-Expired", state.expired);
      return { authenticated: false };
    }
    return state;
  });
  api.post(passwordPath, async (request, reply) => {
    const headers = request.headers;
    if (
      headers.origin !== origin ||
      headers["x-mira-request"] !== "change-password"
    )
      return reply.code(403).send({ code: "forbidden" });
    const browser = readCookie(headers.cookie, browserCookie);
    const token = readCookie(headers.cookie, sessionCookie);
    const id = headers["x-mira-session"];
    if (
      !browser ||
      !token ||
      typeof id !== "string" ||
      !/^[a-f0-9]{64}$/.test(id)
    )
      return reply.code(401).send({ code: "session_changed" });
    const input = request.body;
    if (
      !input ||
      typeof input !== "object" ||
      !("currentPassword" in input) ||
      !("newPassword" in input) ||
      typeof input.currentPassword !== "string" ||
      !input.currentPassword.isWellFormed() ||
      typeof input.newPassword !== "string" ||
      Object.keys(input).length !== 2
    )
      return reply.code(400).send({ code: "invalid_request" });
    if (!change) return reply.code(503).send({ code: "unavailable" });
    const result = await change(
      browser,
      token,
      id,
      request.ip,
      input.currentPassword,
      input.newPassword,
    );
    if (result.kind === "session-changed")
      return reply.code(401).send({ code: "session_changed" });
    if (result.kind === "paused")
      return reply
        .header("Retry-After", result.retryAfterSeconds)
        .code(429)
        .send(result);
    if (result.kind === "failed") return reply.code(500).send(result);
    return result;
  });
  api.post(activityPath, async (request, reply) => {
    const headers = request.headers;
    if (headers.origin !== origin || headers["x-mira-request"] !== "activity")
      return reply.code(403).send({ code: "forbidden" });
    const browser = readCookie(headers.cookie, browserCookie);
    const token = readCookie(headers.cookie, sessionCookie);
    const session = headers["x-mira-session"];
    const target = headers["x-mira-character"];
    if (
      !browser ||
      !token ||
      typeof session !== "string" ||
      !/^[a-f0-9]{64}$/.test(session)
    )
      return reply.code(401).send({ code: "session_changed" });
    if (
      target !== undefined &&
      (typeof target !== "string" || !/^[a-f0-9]{64}$/.test(target))
    )
      return reply.code(404).send({ code: "character_missing" });
    const remaining = await access.activity(browser, token, session, target);
    if (remaining === undefined)
      return reply.code(401).send({ code: "session_changed" });
    if (remaining === "denied")
      return reply.code(404).send({ code: "character_missing" });
    return reply
      .header("X-Mira-Remaining-Ms", String(remaining))
      .code(204)
      .send();
  });
  api.delete("/api/session", async (request, reply) => {
    const id = request.headers["x-mira-sign-out"];
    if (
      request.headers.origin !== origin ||
      request.headers["x-mira-request"] !== "sign-out" ||
      typeof id !== "string" ||
      !/^[a-f0-9]{64}$/.test(id) ||
      !(await access.signOut(
        id,
        readCookie(request.headers.cookie, browserCookie),
      ))
    )
      return reply.code(403).send({ code: "forbidden" });
    // A delayed response must never clear a newer cookie.
    return reply.code(204).send();
  });
  for (const path of [previewPath, completionPath])
    api.post(path, async (request, reply) => {
      const completing = path === completionPath;
      const browser = readCookie(request.headers.cookie, browserCookie);
      if (
        !browser ||
        request.headers.origin !== origin ||
        request.headers["x-mira-request"] !==
          (completing ? "complete-registration" : "registration")
      )
        return reply.code(403).send({ code: "forbidden" });
      const input = request.body;
      if (!input || typeof input !== "object" || Array.isArray(input))
        return reply.code(400).send({ code: "invalid_request" });
      const resume =
        "reference" in input && typeof input.reference === "string"
          ? input.reference
          : undefined;
      const token =
        "token" in input && typeof input.token === "string"
          ? input.token
          : undefined;
      const fields =
        "displayName" in input &&
        typeof input.displayName === "string" &&
        "password" in input &&
        typeof input.password === "string"
          ? { displayName: input.displayName, password: input.password }
          : undefined;
      if (
        (completing && (!fields || resume === undefined)) ||
        (resume === undefined) === (token === undefined) ||
        Object.keys(input).length !== (fields ? 3 : 1)
      )
        return reply.code(400).send({ code: "invalid_request" });
      const state = await access.check(
        browser,
        readCookie(request.headers.cookie, sessionCookie),
      );
      if (state.authenticated || state.browser)
        return reply.code(409).send({ code: "session_changed" });
      const secret = token ?? readCookie(request.headers.cookie, previewCookie);
      if (!secret || !/^[a-f0-9]{64}$/.test(secret)) return { kind: "invalid" };
      if (!registration) return reply.code(503).send({ code: "unavailable" });
      if (completing && fields && resume !== undefined) {
        const result = await registration.complete(
          secret,
          resume,
          fields,
          browser,
          request.ip,
        );
        if (result.kind === "session-changed")
          return reply.code(409).send({ code: "session_changed" });
        if (result.kind === "signed-in") {
          reply.header("Set-Cookie", sessionCookies(browser, result.token));
          return { kind: "signed-in" };
        }
        return result;
      }
      const result = await registration.preview(secret, fields, resume);
      if (result.kind === "preview" && token)
        reply.header("Set-Cookie", cookie(previewCookie, secret));
      return result;
    });
  api.post(registrationPath, async (request, reply) => {
    if (
      !readCookie(request.headers.cookie, browserCookie) ||
      request.headers.origin !== origin ||
      request.headers["x-mira-request"] !== "registration-link"
    )
      return reply.code(403).send({ code: "forbidden" });
    const input = request.body;
    if (
      !input ||
      typeof input !== "object" ||
      !("email" in input) ||
      typeof input.email !== "string" ||
      !("language" in input) ||
      (input.language !== "de" && input.language !== "en") ||
      Object.keys(input).length !== 2
    )
      return reply.code(400).send({ code: "invalid_request" });
    if (!registration) return reply.code(503).send({ code: "unavailable" });
    const result = await registration.request(
      input.email,
      input.language,
      request.ip,
    );
    if (result === "invalid")
      return reply.code(400).send({ code: "invalid_request" });
    return reply.code(202).send({ accepted: true });
  });
  api.post("/api/session", async (request, reply) => {
    const browser = readCookie(request.headers.cookie, browserCookie);
    if (
      !browser ||
      request.headers.origin !== origin ||
      request.headers["x-mira-request"] !== "sign-in"
    )
      return reply.code(403).send({ code: "forbidden" });
    const input = request.body;
    if (
      !input ||
      typeof input !== "object" ||
      !("email" in input) ||
      !("password" in input) ||
      typeof input.email !== "string" ||
      typeof input.password !== "string" ||
      !input.email.isWellFormed() ||
      !input.password.isWellFormed() ||
      input.email.includes("\u0000") ||
      Object.keys(input).length !== 2
    )
      return reply.code(400).send({ code: "invalid_request" });
    const result = await access.signIn(
      browser,
      request.ip,
      input.email,
      input.password,
    );
    switch (result.kind) {
      case "session-changed":
        return reply.code(409).send({ code: "session_changed" });
      case "invalid":
        return reply.code(401).send({ code: "invalid_credentials" });
      case "paused":
        return reply
          .header("Retry-After", result.retryAfterSeconds)
          .code(429)
          .send({
            code: "paused",
            retryAfterSeconds: result.retryAfterSeconds,
          });
      case "signed-in":
        return reply
          .header("Set-Cookie", sessionCookies(browser, result.token))
          .send({ authenticated: true });
    }
  });
  return api;
}
