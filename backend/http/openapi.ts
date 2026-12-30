import { responses } from "../infrastructure/character-contract.ts";
function response<T>(description: string, schema: T) {
  return { description, content: { "application/json": { schema } } };
}

function object(properties: Record<string, unknown>) {
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}
function error(code: string) {
  return response(code, object({ code: { type: "string", const: code } }));
}
const forbidden = error("forbidden");
const unavailable = error("unavailable");
const signOutId = { type: "string", pattern: "^[a-f0-9]{64}$" };
const deadline = {
  "X-Mira-Remaining-Ms": {
    required: true,
    schema: { type: "integer", minimum: 1, maximum: 14400000 },
  },
};
export const openapi = {
  openapi: "3.1.0",
  info: { title: "Mira", version: "1.0.0" },
  paths: {
    "/api/registration": {
      post: {
        operationId: "previewRegistration",
        description:
          "Check a link or its proposed fields without consuming it. Requires the browser binding. A successful preview sets a session-only HttpOnly cookie for reload with its matching reference.",
        parameters: [
          {
            in: "header",
            name: "X-Mira-Request",
            required: true,
            schema: { type: "string", const: "registration" },
          },
          {
            in: "header",
            name: "Origin",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                oneOf: ["token", "reference"].flatMap((key) => {
                  const link = {
                    [key]: { type: "string", writeOnly: key === "token" },
                  };
                  return [
                    object(link),
                    object({
                      ...link,
                      displayName: { type: "string" },
                      password: { type: "string", writeOnly: true },
                    }),
                  ];
                }),
              },
            },
          },
        },
        responses: {
          200: response("Registration preview", {
            oneOf: [
              object({
                kind: { const: "preview" },
                email: { type: "string" },
                reference: { type: "string", pattern: "^[a-f0-9]{64}$" },
              }),
              object({ kind: { const: "invalid" } }),
              object({
                kind: { const: "errors" },
                nameInvalid: { type: "boolean" },
                passwordError: { enum: ["blocked", "length", null] },
              }),
              object({ kind: { const: "checked" } }),
            ],
          }),
          400: error("invalid_request"),
          403: forbidden,
          409: error("session_changed"),
          503: unavailable,
        },
      },
    },
    "/api/registration/complete": {
      post: {
        operationId: "completeRegistration",
        description:
          "Create an account using the matching registration cookie, reference and browser binding. Only signed-in sets fresh session credentials. Verify the session after success or a lost response.",
        parameters: [
          {
            in: "header",
            name: "X-Mira-Request",
            required: true,
            schema: { type: "string", const: "complete-registration" },
          },
          {
            in: "header",
            name: "Origin",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: object({
                reference: { type: "string" },
                displayName: { type: "string" },
                password: { type: "string", writeOnly: true },
              }),
            },
          },
        },
        responses: {
          200: response("Registration outcome", {
            oneOf: [
              object({ kind: { enum: ["invalid", "created", "signed-in"] } }),
              object({
                kind: { const: "errors" },
                nameInvalid: { type: "boolean" },
                passwordError: { enum: ["blocked", "length", null] },
              }),
            ],
          }),
          400: error("invalid_request"),
          403: forbidden,
          409: error("session_changed"),
          503: unavailable,
        },
      },
    },
    "/api/registration-links": {
      post: {
        operationId: "requestRegistrationLink",
        description:
          "Same-origin JSON request using the browser cookie from GET /api/session. Acknowledges syntax only. Delivery is conditional and asynchronous.",
        parameters: [
          {
            in: "header",
            name: "X-Mira-Request",
            required: true,
            schema: { type: "string", const: "registration-link" },
          },
          {
            in: "header",
            name: "Origin",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: object({
                email: { type: "string" },
                language: { type: "string", enum: ["de", "en"] },
              }),
            },
          },
        },
        responses: {
          202: response(
            "Accepted",
            object({ accepted: { type: "boolean", const: true } }),
          ),
          400: error("invalid_request"),
          403: forbidden,
          503: unavailable,
        },
      },
    },
    "/api/password": {
      post: {
        operationId: "changePassword",
        description:
          "Requires both session cookies and the original session reference. Replace the password and revoke every other session atomically. Never replay after an uncertain result.",
        parameters: [
          {
            in: "header",
            name: "Origin",
            required: true,
            schema: { type: "string" },
          },
          {
            in: "header",
            name: "X-Mira-Request",
            required: true,
            schema: { type: "string", const: "change-password" },
          },
          {
            in: "header",
            name: "X-Mira-Session",
            required: true,
            schema: signOutId,
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: object({
                currentPassword: { type: "string", writeOnly: true },
                newPassword: { type: "string", writeOnly: true },
              }),
            },
          },
        },
        responses: {
          200: response(
            "Confirmed result",
            object({
              kind: {
                type: "string",
                enum: [
                  "changed",
                  "incorrect",
                  "unchanged",
                  "length",
                  "blocked",
                ],
              },
            }),
          ),
          400: error("invalid_request"),
          401: error("session_changed"),
          403: forbidden,
          429: {
            ...response(
              "Pause",
              object({
                kind: { type: "string", const: "paused" },
                retryAfterSeconds: { type: "integer", minimum: 1 },
              }),
            ),
            headers: {
              "Retry-After": {
                required: true,
                schema: { type: "integer", minimum: 1 },
              },
            },
          },
          500: response(
            "Confirmed write failure",
            object({ kind: { type: "string", const: "failed" } }),
          ),
          503: unavailable,
        },
      },
    },
    "/api/session/activity": {
      post: {
        operationId: "recordActivity",
        description:
          "Record one deliberate interaction for the original session. Never replay or send on passive reads.",
        parameters: [
          {
            in: "header",
            name: "Origin",
            required: true,
            schema: { type: "string" },
          },
          {
            in: "header",
            name: "X-Mira-Request",
            required: true,
            schema: { type: "string", const: "activity" },
          },
          {
            in: "header",
            name: "X-Mira-Session",
            required: true,
            schema: signOutId,
          },
          { in: "header", name: "X-Mira-Character", schema: signOutId },
        ],
        responses: {
          204: { description: "Activity recorded", headers: deadline },
          401: error("session_changed"),
          403: forbidden,
          404: error("character_missing"),
          503: unavailable,
        },
      },
    },
    "/api/session": {
      get: {
        operationId: "checkSession",
        description:
          "Check this browser without renewing the session. A signed-out response can set an HttpOnly browser binding.",
        responses: {
          200: {
            headers: {
              "X-Mira-Expired": {
                description:
                  "Original reference only for a matching expired session",
                schema: signOutId,
              },
            },
            ...response("Session state", {
              oneOf: [
                object({ authenticated: { type: "boolean", const: false } }),
                object({
                  authenticated: { type: "boolean", const: true },
                  signOutId,
                  returnFrom: { oneOf: [signOutId, { type: "null" }] },
                  remainingMs: deadline["X-Mira-Remaining-Ms"].schema,
                }),
              ],
            }),
          },
          403: forbidden,
          503: unavailable,
        },
      },
      delete: {
        operationId: "signOut",
        description:
          "End the original session only. A live target requires its HttpOnly browser binding.",
        parameters: [
          {
            in: "header",
            name: "Origin",
            required: true,
            schema: { type: "string" },
          },
          {
            in: "header",
            name: "X-Mira-Request",
            required: true,
            schema: { type: "string", const: "sign-out" },
          },
          {
            in: "header",
            name: "X-Mira-Sign-Out",
            required: true,
            schema: signOutId,
          },
        ],
        responses: {
          204: { description: "Original session ended or already absent" },
          403: forbidden,
          503: unavailable,
        },
      },
      post: {
        operationId: "signIn",
        description:
          "Same-origin JSON request using the browser cookie from GET. Sets a fresh HttpOnly session cookie on success.",
        parameters: [
          {
            in: "header",
            name: "X-Mira-Request",
            required: true,
            schema: { type: "string", const: "sign-in" },
          },
          {
            in: "header",
            name: "Origin",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: object({
                email: { type: "string" },
                password: { type: "string", writeOnly: true },
              }),
            },
          },
        },
        responses: {
          200: response(
            "Signed in",
            object({ authenticated: { type: "boolean", const: true } }),
          ),
          400: error("invalid_request"),
          401: error("invalid_credentials"),
          403: forbidden,
          409: error("session_changed"),
          429: response(
            "Wait before retrying",
            object({
              code: { type: "string", const: "paused" },
              retryAfterSeconds: { type: "integer", minimum: 1 },
            }),
          ),
          503: unavailable,
        },
      },
    },
    "/api/character": {
      get: {
        operationId: "readCharacter",
        description:
          "Requires both session cookies and signOutId as X-Mira-Session. With no target resolve the account. An item requires its actual character reference.",
        parameters: [
          {
            in: "header",
            name: "X-Mira-Session",
            required: true,
            schema: signOutId,
          },
          {
            in: "header",
            name: "X-Mira-Character",
            schema: { type: "string", pattern: "^[a-f0-9]{64}$" },
          },
          {
            in: "header",
            name: "X-Mira-Item",
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          200: {
            ...response("Berechnungsgrundlagen", responses[200]),
            headers: {
              ...deadline,
              "X-Mira-Character": {
                required: true,
                schema: { type: "string", pattern: "^[a-f0-9]{64}$" },
              },
            },
          },
          204: { description: "No owned characters", headers: deadline },
          401: error("session_changed"),
          403: forbidden,
          409: { ...error("selection_unavailable"), headers: deadline },
          404: response("Figur fehlt", responses[404]),
          500: response("Inkonsistenter Bestand", responses[500]),
          503: response("Quelle nicht verfügbar", responses[503]),
        },
      },
    },
  },
};
