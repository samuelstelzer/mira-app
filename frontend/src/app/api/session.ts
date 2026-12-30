import { InvalidResponse, object, integer, text } from "./validation";

async function sessionRequest(init: RequestInit) {
  return fetch("/api/session", {
    ...init,
    cache: "no-store",
    redirect: "error",
    mode: "same-origin",
  });
}

export function sessionDeadline(started: number, remaining: unknown) {
  const ms = integer(remaining, 1);
  if (ms > 14400000) throw new InvalidResponse();
  return started + ms;
}
function reference(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}
export async function fetchSession(signal: AbortSignal) {
  const started = Date.now();
  const response = await sessionRequest({ signal });
  if (response.status !== 200) throw new InvalidResponse();
  const { authenticated, signOutId, returnFrom, remainingMs } = object(
    await response.json(),
    ["authenticated", "signOutId", "returnFrom", "remainingMs"],
  );
  const expired = response.headers.get("X-Mira-Expired") ?? undefined;
  if (
    authenticated === false &&
    signOutId === undefined &&
    remainingMs === undefined &&
    returnFrom === undefined &&
    (expired === undefined || reference(expired))
  )
    return {
      session: false,
      expired,
      returnFrom: undefined,
      deadline: undefined,
    } as const;
  if (
    authenticated !== true ||
    expired !== undefined ||
    !reference(signOutId) ||
    (returnFrom !== null && !reference(returnFrom))
  )
    throw new InvalidResponse();
  const deadline = sessionDeadline(started, remainingMs);
  if (deadline <= Date.now()) throw new InvalidResponse();
  return {
    session: signOutId,
    deadline,
    returnFrom: returnFrom ?? undefined,
    expired: undefined,
  };
}

export async function postPassword(
  session: string,
  currentPassword: string,
  newPassword: string,
  signal: AbortSignal,
) {
  const response = await fetch("/api/password", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    mode: "same-origin",
    signal,
    headers: {
      "Content-Type": "application/json",
      "X-Mira-Request": "change-password",
      "X-Mira-Session": session,
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (response.status === 401) return "expired" as const;
  const payload: unknown = await response.json();
  if (response.status === 429) {
    const { kind, retryAfterSeconds } = object(payload, [
      "kind",
      "retryAfterSeconds",
    ]);
    const seconds = integer(retryAfterSeconds, 1);
    if (
      kind === "paused" &&
      seconds <= 900 &&
      response.headers.get("Retry-After") === String(seconds)
    )
      return { retryAfterSeconds: seconds };
    throw new InvalidResponse();
  }
  const { kind } = object(payload, ["kind"]);
  if (response.status === 500 && kind === "failed") return "failed" as const;
  if (
    response.status === 200 &&
    (kind === "changed" ||
      kind === "incorrect" ||
      kind === "unchanged" ||
      kind === "length" ||
      kind === "blocked")
  )
    return kind;
  throw new InvalidResponse();
}

export async function postActivity(session: string, target?: string) {
  const started = Date.now();
  const response = await fetch("/api/session/activity", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    mode: "same-origin",
    signal: AbortSignal.timeout(15000),
    headers: {
      "X-Mira-Request": "activity",
      "X-Mira-Session": session,
      ...(target ? { "X-Mira-Character": target } : {}),
    },
  });
  if (response.status === 401) return "expired" as const;
  if (
    response.status === 404 &&
    target &&
    object(await response.json(), ["code"]).code === "character_missing"
  )
    return "denied" as const;
  if (response.status !== 204) throw new InvalidResponse();
  return sessionDeadline(
    started,
    Number(response.headers.get("X-Mira-Remaining-Ms")),
  );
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
