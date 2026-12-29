import { InvalidResponse, object, integer, text } from "./validation";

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
  const { authenticated, signOutId } = object(await response.json(), [
    "authenticated",
    "signOutId",
  ]);
  if (authenticated === false && signOutId === undefined) return false;
  if (
    authenticated !== true ||
    typeof signOutId !== "string" ||
    !/^[a-f0-9]{64}$/.test(signOutId)
  )
    throw new InvalidResponse();
  return signOutId;
}

export async function endSession(id: string, signal: AbortSignal) {
  const response = await sessionRequest({
    method: "DELETE",
    headers: { "X-Mira-Request": "sign-out", "X-Mira-Sign-Out": id },
    signal,
  });
  if (response.status !== 204) throw new InvalidResponse();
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

export async function postCompletion(
  reference: string,
  fields: { displayName: string; password: string },
  signal: AbortSignal,
) {
  const response = await fetch("/api/registration/complete", {
    method: "POST",
    mode: "same-origin",
    redirect: "error",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-Mira-Request": "complete-registration",
    },
    body: JSON.stringify({ reference, ...fields }),
    signal,
  });
  const payload: unknown = await response.json();
  if (
    response.status === 409 &&
    object(payload, ["code"]).code === "session_changed"
  )
    return { kind: "session-changed" } as const;
  if (response.status !== 200) throw new InvalidResponse();
  const { kind } = object(payload, ["kind", "nameInvalid", "passwordError"]);
  if (kind === "errors") return fieldErrors(payload);
  object(payload, ["kind"]);
  if (kind === "signed-in" || kind === "created" || kind === "invalid")
    return { kind } as const;
  throw new InvalidResponse();
}

export async function postRegistration(
  link: { token: string } | { reference: string },
  fields: { displayName: string; password: string } | undefined,
  signal: AbortSignal,
) {
  const response = await fetch("/api/registration", {
    method: "POST",
    mode: "same-origin",
    redirect: "error",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-Mira-Request": "registration",
    },
    body: JSON.stringify({ ...link, ...fields }),
    signal,
  });
  const payload: unknown = await response.json();
  if (
    response.status === 409 &&
    object(payload, ["code"]).code === "session_changed"
  )
    return { kind: "session-changed" } as const;
  if (response.status !== 200) throw new InvalidResponse();
  const { kind } = object(payload, [
    "kind",
    "email",
    "reference",
    "nameInvalid",
    "passwordError",
  ]);
  if (kind === "invalid" || (fields && kind === "checked")) {
    object(payload, ["kind"]);
    return { kind } as const;
  }
  if (!fields && kind === "preview") {
    const { email, reference } = object(payload, [
      "kind",
      "email",
      "reference",
    ]);
    if (typeof reference === "string" && /^[a-f0-9]{64}$/.test(reference))
      return { kind, email: text(email), reference } as const;
  }
  if (fields && kind === "errors") return fieldErrors(payload);
  throw new InvalidResponse();
}
function fieldErrors(payload: unknown) {
  const { nameInvalid, passwordError } = object(payload, [
    "kind",
    "nameInvalid",
    "passwordError",
  ]);
  if (
    typeof nameInvalid === "boolean" &&
    (passwordError === "length" ||
      passwordError === "blocked" ||
      (nameInvalid && passwordError === null))
  )
    return { kind: "errors", nameInvalid, passwordError } as const;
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
