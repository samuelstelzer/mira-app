import { InvalidResponse, object, integer } from "./validation";

async function sessionRequest(init: RequestInit) {
  return fetch("/api/session", {
    ...init,
    cache: "no-store",
    redirect: "error",
    mode: "same-origin",
  });
}

export async function fetchSession(signal: AbortSignal) {
  const response = await sessionRequest({ signal });
  if (response.status !== 200) throw new InvalidResponse();
  const { authenticated } = object(await response.json(), ["authenticated"]);
  if (typeof authenticated !== "boolean") throw new InvalidResponse();
  return authenticated;
}

export async function postCredentials(
  email: string,
  password: string,
  signal: AbortSignal,
) {
  const response = await sessionRequest({
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Mira-Request": "sign-in",
    },
    body: JSON.stringify({ email, password }),
    signal,
  });
  const payload: unknown = await response.json();
  if (
    response.status === 200 &&
    object(payload, ["authenticated"]).authenticated === true
  )
    return "verify" as const;
  if (
    response.status === 401 &&
    object(payload, ["code"]).code === "invalid_credentials"
  )
    return "invalid" as const;
  if (
    response.status === 409 &&
    object(payload, ["code"]).code === "session_changed"
  )
    return "verify" as const;
  if (response.status === 429) {
    const body = object(payload, ["code", "retryAfterSeconds"]);
    if (body.code === "paused")
      return { retryAfterSeconds: integer(body.retryAfterSeconds, 1) };
  }
  throw new InvalidResponse();
}

export async function postRegistrationLink(
  email: string,
  language: "de" | "en",
  signal: AbortSignal,
) {
  const response = await fetch("/api/registration-links", {
    method: "POST",
    mode: "same-origin",
    redirect: "error",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-Mira-Request": "registration-link",
    },
    body: JSON.stringify({ email, language }),
    signal,
  });
  const payload: unknown = await response.json();
  if (
    response.status === 202 &&
    object(payload, ["accepted"]).accepted === true
  )
    return "accepted" as const;
  if (
    response.status === 400 &&
    object(payload, ["code"]).code === "invalid_request"
  )
    return "invalid" as const;
  if (
    response.status === 503 &&
    object(payload, ["code"]).code === "unavailable"
  )
    return "unavailable" as const;
  throw new InvalidResponse();
}
