import {
  creation,
  correction,
  responses,
} from "../infrastructure/character-contract.ts";
import {
  categories,
  entries,
  unavailable,
  matches,
  publishedRule,
  ruleUnavailable,
  invalidRule,
  invalidQuery,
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
        403: forbidden,
        503: response("Catalogue unavailable", unavailable),
      },
    },
  };
}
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
const sessionUnavailable = error("unavailable");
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
          503: sessionUnavailable,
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
          503: sessionUnavailable,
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
          503: sessionUnavailable,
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
          503: sessionUnavailable,
        },
      },
    },
    "/api/session": {
      get: {
        operationId: "checkSession",
        parameters: [
          {
            in: "header",
            name: "X-Mira-Creation-Session",
            schema: signOutId,
            description:
              "Previous sign-out reference with a pending creation. Grants no access.",
          },
        ],
        description:
          "Check this browser without renewing the session. A signed-out response can set an HttpOnly browser binding.",
        responses: {
          200: {
            headers: {
              "X-Mira-Creation-Key": {
                description:
                  "Authenticated browser and account only. Never persist or log.",
                schema: signOutId,
              },
              "X-Mira-Creation-Previous": {
                description:
                  "Previous key for a submitted creation only after matching the authenticated account.",
                schema: signOutId,
              },
              "X-Mira-Creation-Pending": {
                description:
                  "After cookie loss, retain only the sealed submission pending sign-in.",
                schema: { type: "string", const: "1" },
              },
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
          503: sessionUnavailable,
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
          503: sessionUnavailable,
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
          503: sessionUnavailable,
        },
      },
    },
    "/api/catalogue": catalogue("listCategories", categories),
    "/api/catalogue/spell": catalogue("listSpells", entries),
    "/api/catalogue/class": catalogue("listClasses", entries),
    "/api/rules/{id}": {
      get: {
        operationId: "readPublishedRule",
        description:
          "Read one exact variant under the grants of the specified list, without a character. At least one name is present. Spell rank, components and published descriptions appear only where available. Classes have a hit die. Locations belong to the cited language edition.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Opaque variant ID from the selected list",
            schema: { type: "string", minLength: 1 },
          },
          {
            name: "from",
            in: "query",
            description:
              "Use catalogue grants instead of name search grants. Unknown or repeated values return 404.",
            schema: { type: "string", enum: ["catalogue"] },
          },
        ],
        responses: {
          200: response(
            "Published variant and permitted evidence",
            publishedRule,
          ),
          403: forbidden,
          404: response("Unknown or unavailable variant", ruleUnavailable),
          500: response("Inconsistent published material", invalidRule),
          503: response("Catalogue unavailable", unavailable),
        },
      },
    },
    "/api/name-search": {
      get: {
        operationId: "searchNames",
        description:
          "Search permitted German and English names. Each identity appears once with its rules edition and an optional public source title (null if unavailable). Group only matches of the same category with the same non-null conceptId. matched identifies the current language(s) or gives the recorded alternative or historical name, language and kind. Exact matches precede substrings in strength. Ties favor current names, then citation order.",
        parameters: [
          {
            name: "q",
            in: "query",
            required: true,
            description:
              "A single contiguous name fragment. Case and surrounding whitespace are ignored.",
            schema: { type: "string", pattern: "\\S" },
          },
        ],
        responses: {
          200: response("Matching names across available categories", matches),
          400: response("Missing, blank or repeated query", invalidQuery),
          403: forbidden,
          503: response("Catalogue unavailable", unavailable),
        },
      },
    },
    "/api/play": {
      post: {
        operationId: "savePlay",
        description:
          "Use both cookies. Use a JSON body only for spend-slot / check-slot (rank), spend-dice / check-dice (class and die) or spend-counter / check-counter (source and local key, optional fixed-cost link). Dice and counters require active play. Check never charges. Reuse the same action ID and inputs on retry. Read the protected sheet again after saving or losing a reply. A matching operation is idempotent.",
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
            schema: {
              enum: [
                "start-play",
                "pause-play",
                "resume-play",
                "finish-play",
                "spend-slot",
                "check-slot",
                "spend-dice",
                "check-dice",
                "spend-counter",
                "check-counter",
              ],
            },
          },
          {
            in: "header",
            name: "X-Mira-End",
            schema: {
              type: "string",
              format: "date-time",
              pattern: "^\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d\\.\\d{3}Z$",
            },
            description: "Required only for finish. UTC with milliseconds.",
          },
          {
            in: "header",
            name: "X-Mira-Transition",
            schema: signOutId,
            description:
              "Required for pause, resume or finish, forbidden otherwise.",
          },
          ...["X-Mira-Session", "X-Mira-Character", "X-Mira-Start"].map(
            (name) => ({
              in: "header",
              name,
              required: true,
              schema: signOutId,
            }),
          ),
        ],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                oneOf: [
                  {
                    type: "object",
                    additionalProperties: false,
                    required: ["id", "version", "rank", "remaining"],
                    properties: {
                      id: {
                        type: "string",
                        format: "uuid",
                        description:
                          "Fresh lowercase UUID v4 per confirmed spend",
                      },
                      activate: {
                        enum: ["start", "resume"],
                        description:
                          "Confirm the start or resume and spend together. Omit during active play.",
                      },
                      version: {
                        ...signOutId,
                        description:
                          "Use X-Mira-Start for start, X-Mira-Transition for resume or X-Mira-Slot-Version during active play.",
                      },
                      rank: { type: "integer", minimum: 1, maximum: 9 },
                      remaining: {
                        type: "integer",
                        minimum: 1,
                        maximum: 2147483647,
                      },
                      pactSourceId: { type: "string", minLength: 1 },
                    },
                  },
                  {
                    type: "object",
                    additionalProperties: false,
                    required: [
                      "id",
                      "version",
                      "remaining",
                      "classId",
                      "die",
                      "amount",
                    ],
                    properties: {
                      id: {
                        type: "string",
                        format: "uuid",
                        description:
                          "Fresh lowercase UUID v4 per confirmed spend",
                      },
                      version: {
                        ...signOutId,
                        description:
                          "Use X-Mira-Slot-Version during active play.",
                      },
                      classId: { type: "string", minLength: 1 },
                      die: { type: "integer", minimum: 1, maximum: 2147483647 },
                      amount: {
                        type: "integer",
                        minimum: 1,
                        maximum: 2147483647,
                      },
                      remaining: {
                        type: "integer",
                        minimum: 1,
                        maximum: 2147483647,
                      },
                    },
                  },
                  {
                    type: "object",
                    additionalProperties: false,
                    required: [
                      "id",
                      "version",
                      "remaining",
                      "sourceId",
                      "key",
                      "amount",
                    ],
                    properties: {
                      id: {
                        type: "string",
                        format: "uuid",
                        description:
                          "Fresh lowercase UUID v4 per confirmed spend",
                      },
                      version: {
                        ...signOutId,
                        description:
                          "Use X-Mira-Slot-Version during active play.",
                      },
                      sourceId: { type: "string", minLength: 1 },
                      key: { type: "string", minLength: 1 },
                      linkKey: {
                        type: "string",
                        minLength: 1,
                        description:
                          "If supplied, amount must match this link's fixed cost.",
                      },
                      amount: {
                        type: "integer",
                        minimum: 1,
                        maximum: 2147483647,
                      },
                      remaining: {
                        type: "integer",
                        minimum: 1,
                        maximum: 2147483647,
                      },
                    },
                  },
                ],
              },
            },
          },
        },
        responses: {
          202: {
            description: "Original spend absent and still valid on check",
          },
          204: { description: "Session change confirmed" },
          400: error("invalid_request"),
          401: error("session_changed"),
          403: forbidden,
          404: error("character_missing"),
          409: error("start_changed"),
          503: unavailable,
        },
      },
    },
    "/api/character": {
      patch: {
        operationId: "correctCharacter",
        description:
          "Correct a named section on the authorised sheet. Bind the operation UUID to this target, the last read basis and the submitted change. Read again after confirmation.",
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
            schema: { type: "string", const: "correct-character" },
          },
          ...["X-Mira-Session", "X-Mira-Character"].map((name) => ({
            in: "header",
            name,
            required: true,
            schema: signOutId,
          })),
        ],
        requestBody: {
          required: true,
          content: { "application/json": { schema: correction } },
        },
        responses: {
          204: { description: "Correction saved" },
          400: error("invalid_request"),
          401: error("session_changed"),
          403: forbidden,
          404: error("character_missing"),
          409: error("character_changed"),
          422: error("correction_invalid"),
          503: error("source_unavailable"),
        },
      },
      post: {
        operationId: "createFirstCharacter",
        description:
          "Create only for an empty account with both session cookies. Supply a fresh operation UUID and an explicit rule set and core package version. An identical committed request returns the same reference. Use reconcile-character with the original body to check the outcome without creating a character. Only creation_absent permits a retry after an empty account read.",
        parameters: [
          {
            in: "header",
            name: "X-Mira-Session",
            required: true,
            schema: signOutId,
          },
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
            schema: {
              type: "string",
              enum: ["create-character", "reconcile-character"],
            },
          },
        ],
        requestBody: {
          required: true,
          content: { "application/json": { schema: creation } },
        },
        responses: {
          200: response("Saved character", object({ reference: signOutId })),
          400: error("invalid_request"),
          401: error("session_changed"),
          403: forbidden,
          404: error("creation_absent"),
          409: error("character_exists"),
          410: error("creation_removed"),
          422: error("rules_unavailable"),
          503: unavailable,
        },
      },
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
          {
            in: "header",
            name: "X-Mira-Check-Finish",
            schema: signOutId,
            description:
              "Original start reference. Return checkedFinish only for the authorized character's matching finished session, even during later play.",
          },
        ],
        responses: {
          200: {
            ...response("Berechnungsgrundlagen", responses[200]),
            headers: {
              ...deadline,
              "X-Mira-Start": {
                required: true,
                schema: signOutId,
                description:
                  "Proposal or saved start operation for this owner and sheet.",
              },
              "X-Mira-Number": {
                required: true,
                schema: { type: "integer", minimum: 1 },
              },
              "X-Mira-Started": {
                schema: { type: "string", format: "date-time" },
                description:
                  "Present for active and paused sessions, together with last activity, status, duration and next transition.",
              },
              "X-Mira-Play-Status": { schema: { enum: ["active", "paused"] } },
              "X-Mira-Play-Since": {
                schema: { type: "string", format: "date-time" },
                description: "Server time of the start or latest transition.",
              },
              "X-Mira-Played-Ms": {
                schema: { type: "integer", minimum: 0 },
                description:
                  "Real play duration at read time, excluding pauses.",
              },
              "X-Mira-Slot-Version": {
                schema: signOutId,
                description:
                  "Resource proposal context for the current play interval.",
              },
              "X-Mira-Transition": {
                schema: signOutId,
                description: "Next pause, resume or finish revision.",
              },
              "X-Mira-Last-Transition": {
                schema: signOutId,
                description: "Most recently saved pause or resume, if any.",
              },
              "X-Mira-Last-Activity": {
                schema: { type: "string", format: "date-time" },
              },
              "X-Mira-Character": {
                required: true,
                schema: { type: "string", pattern: "^[a-f0-9]{64}$" },
              },
              "X-Mira-Basis": {
                required: true,
                schema: signOutId,
                description: "Opaque revision of the authorised snapshot",
              },
              "X-Mira-Damage-Key": {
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
