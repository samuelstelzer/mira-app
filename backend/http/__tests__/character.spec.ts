import {
  parseCharacter,
  validateOverviewSchema,
} from "../../infrastructure/character-contract.ts";
import { readFileSync } from "node:fs";
import { openapi } from "../openapi.ts";
import { beforeEach, describe, it, expect } from "vitest";
import {
  SourceUnavailable,
  type CharacterRead,
} from "../../application/character.ts";
import { characterApi, playApi } from "../character.ts";

describe("first save", () => {
  const body = {
    operation: "01234567-1234-4234-8234-012345678901",
    name: "Nera",
    baseAbilities: { dexterity: 16 },
    ruleSet: "core:rule-set:standard:2024",
    version: "C",
  };
  const origin = "https://example.test";
  const headers = {
    origin,
    "x-mira-request": "create-character",
    "x-mira-session": "c".repeat(64),
    cookie:
      "__Host-mira-browser=" +
      "a".repeat(64) +
      "; __Host-mira-session=" +
      "b".repeat(64),
  };
  async function submit(payload: object, extra: Record<string, string> = {}) {
    const api = characterApi(
      async () => ({ kind: "unauthorized" }),
      undefined,
      {
        origin,
        save: async () => ({ kind: "saved", reference: "d".repeat(64) }),
      },
    );
    try {
      return await api.inject({
        method: "POST",
        url: "/api/character",
        headers: { ...headers, ...extra },
        payload,
      });
    } finally {
      await api.close();
    }
  }
  it.each(["A\u0000B", "\ud800", "\udfff"])(
    "rejects a language that cannot be persisted %#",
    async (language) => {
      expect((await submit({ ...body, language })).statusCode).toBe(400);
    },
  );
  it("only sends a closed correction to its authenticated target", async () => {
    const target = "f".repeat(64);
    const input = {
      operation: body.operation,
      basis: "a".repeat(64),
      change: { kind: "scores", baseAbilities: { dexterity: 11 } },
    };
    const api = characterApi(
      async () => ({ kind: "unauthorized" }),
      undefined,
      {
        origin,
        save: async () => ({ kind: "rules" }),
        correct: async (request) => {
          expect(request.target).toBe(target);
          expect(request.input).toEqual(input);
          return "saved";
        },
      },
    );
    const send = (payload: object, extra: Record<string, string> = {}) =>
      api.inject({
        url: "/api/character",
        method: "PATCH",
        headers: {
          ...headers,
          "x-mira-character": target,
          "x-mira-request": "correct-character",
          ...extra,
        },
        payload,
      });
    try {
      expect((await send(input)).statusCode).toBe(204);
      for (const source of ["A\u0000B", "\ud800", "\udfff"]) {
        expect(
          (
            await send({
              ...input,
              change: {
                ...input.change,
                armorAdjustment: { kind: "modifier", value: 2, source },
              },
            })
          ).statusCode,
        ).toBe(400);
      }
      expect((await send(input, { origin: "null" })).statusCode).toBe(403);
      expect(
        (await send(input, { "x-mira-character": "bad" })).statusCode,
      ).toBe(404);
      expect(
        (
          await send({
            ...input,
            change: { kind: "scores", abilities: { dexterity: 14 } },
          })
        ).statusCode,
      ).toBe(400);
      expect((await send({ ...input, owner: target })).statusCode).toBe(400);
    } finally {
      await api.close();
    }
  });
  it("accepts reconciliation with the same closed request and session", async () => {
    const result = await submit(body, {
      "x-mira-request": "reconcile-character",
    });
    expect(result.statusCode).toBe(200);
    expect(result.json()).toEqual({ reference: "d".repeat(64) });
  });
  it("confirms the saved reference", async () => {
    expect((await submit(body)).json()).toEqual({ reference: "d".repeat(64) });
  });
  it.each([
    { name: " " },
    { owner: "me" },
    { baseAbilities: { dexterity: 0 } },
    { baseAbilities: { dexterity: 1.5 } },
    { baseAbilities: { unknown: 2 } },
    { operation: "bad" },
    { ruleSet: undefined },
  ])("refuses invalid input %j", async (fields) => {
    expect((await submit({ ...body, ...fields })).statusCode).toBe(400);
  });
  it.each([
    ["origin", "https://other.test", 403],
    ["x-mira-request", "", 403],
    ["x-mira-session", "", 401],
    ["cookie", "", 401],
    ["x-mira-character", "target", 400],
  ] as const)("checks %s", async (key, value, status) => {
    expect((await submit(body, { [key]: value })).statusCode).toBe(status);
  });
});
describe("characterApi", () => {
  it("rejects malformed historical references before querying the sheet", async () => {
    const api = characterApi(async () => ({ kind: "unauthorized" }));
    try {
      const response = await api.inject({
        method: "GET",
        url: "/api/character",
        headers: {
          cookie:
            "__Host-mira-browser=" +
            "a".repeat(64) +
            "; __Host-mira-session=" +
            "b".repeat(64),
          "x-mira-session": "c".repeat(64),
          "x-mira-check-finish": "invalid",
        },
      });
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ code: "character_missing" });
    } finally {
      await api.close();
    }
  });
  const cases: [CharacterRead, number, string][] = [
    [async () => ({ kind: "unauthorized" }), 401, "session_changed"],
    [
      async () => ({ kind: "multiple", remainingMs: 1000 }),
      409,
      "selection_unavailable",
    ],
    [
      async () => ({ kind: "denied", remainingMs: 1000 }),
      404,
      "character_missing",
    ],
    [
      async () => {
        throw new SourceUnavailable("private");
      },
      503,
      "source_unavailable",
    ],
    [
      async () => {
        throw new Error("private");
      },
      500,
      "character_invalid",
    ],
  ];
  describe.each(cases)(
    "given the outcome %s for HTTP %i (%s)",
    (read, status, code) => {
      let response: { headers: object; statusCode: number; json(): unknown };
      beforeEach(async () => {
        const api = characterApi(read);
        try {
          response = await api.inject({
            method: "GET",
            url: "/api/character",
            headers: {
              cookie:
                "__Host-mira-browser=" +
                "a".repeat(64) +
                "; __Host-mira-session=" +
                "b".repeat(64),
              "x-mira-session": "c".repeat(64),
            },
          });
        } finally {
          await api.close();
        }
      });
      it("reports the status and code without leaking details", () => {
        expect(response.headers).not.toHaveProperty("x-mira-damage-key");
        expect(response.statusCode).toBe(status);
        expect(response.json()).toEqual({ code });
      });
    },
  );
  describe.each([
    ["POST", "/api/character"],
    ["PATCH", "/api/character"],
    ["PUT", "/api/character"],
    ["DELETE", "/api/character"],
    ["GET", "/api/character/other"],
  ] as const)("when requesting %s %s", (method, url) => {
    let calls: number;
    let status: number;
    beforeEach(async () => {
      calls = 0;
      const api = characterApi(async () => {
        calls++;
        return { kind: "unauthorized" };
      });
      try {
        status = (await api.inject({ method, url })).statusCode;
      } finally {
        await api.close();
      }
    });
    it("rejects the request without reading the character", () => {
      expect(status).toBe(404);
      expect(calls).toBe(0);
    });
  });
});

describe("playApi", () => {
  const origin = "https://mira.test";
  const reference = "a".repeat(64);
  const headers = {
    origin,
    cookie:
      "__Host-mira-browser=" + reference + "; __Host-mira-session=" + reference,
    "x-mira-session": reference,
    "x-mira-character": reference,
    "x-mira-request": "start-play",
    "x-mira-start": reference,
  };
  const slot = {
    id: "7b54ab56-604c-4c7a-842c-2b337ba2417a",
    rank: 2,
    remaining: 1,
    version: reference,
  };
  it.each([
    { activate: "pause" },
    { activate: null },
    { rank: 0 },
    { remaining: 0 },
    { id: "bad" },
    { rank: 1.2 },
    { pactSourceId: null },
    { item: "foreign" },
    { version: "bad" },
  ])("rejects malformed slot input %o", async (change) => {
    const api = characterApi(async () => ({ kind: "unauthorized" }));
    playApi(api, origin, async () => "confirmed");
    try {
      const res = await api.inject({
        method: "POST",
        url: "/api/play",
        headers: { ...headers, "x-mira-request": "spend-slot" },
        payload: { ...slot, ...change },
      });
      expect(res.statusCode).toBe(400);
    } finally {
      await api.close();
    }
  });
  const counter = {
    id: slot.id,
    version: reference,
    remaining: 2,
    amount: 1,
    sourceId: "ranger",
    key: "focus",
    linkKey: "step",
  };
  it.each([
    { amount: 0 },
    { amount: -1 },
    { amount: 1.2 },
    { key: "" },
    { linkKey: null },
    { die: 10 },
    { sourceId: "" },
    { rank: 1 },
    { activate: "resume" },
    { remaining: null },
    { id: "bad" },
  ])("rejects malformed counter %o", async (change) => {
    const api = characterApi(async () => ({ kind: "unauthorized" }));
    playApi(api, origin, async () => "confirmed");
    try {
      const res = await api.inject({
        method: "POST",
        url: "/api/play",
        headers: { ...headers, "x-mira-request": "spend-counter" },
        payload: { ...counter, ...change },
      });
      expect(res.statusCode).toBe(400);
    } finally {
      await api.close();
    }
  });
  it("checks a counter receipt without spending", async () => {
    const api = characterApi(async () => ({ kind: "unauthorized" }));
    let spend;
    playApi(api, origin, async (request) => {
      spend = request.spend;
      return "ready";
    });
    try {
      const res = await api.inject({
        method: "POST",
        url: "/api/play",
        headers: { ...headers, "x-mira-request": "check-counter" },
        payload: counter,
      });
      expect(res.statusCode).toBe(202);
      expect(spend).toEqual({ counter, check: true });
    } finally {
      await api.close();
    }
  });
  const dice = {
    id: slot.id,
    version: reference,
    remaining: 2,
    amount: 1,
    classId: "ranger",
    die: 10,
  };
  it.each([
    { amount: 0 },
    { amount: -1 },
    { amount: 1.2 },
    { die: 0 },
    { classId: "" },
    { rank: 1 },
    { activate: "resume" },
    { remaining: null },
    { id: "bad" },
  ])("rejects malformed dice %o", async (change) => {
    const api = characterApi(async () => ({ kind: "unauthorized" }));
    playApi(api, origin, async () => "confirmed");
    try {
      const res = await api.inject({
        method: "POST",
        url: "/api/play",
        headers: { ...headers, "x-mira-request": "spend-dice" },
        payload: { ...dice, ...change },
      });
      expect(res.statusCode).toBe(400);
    } finally {
      await api.close();
    }
  });
  it("checks a dice receipt without spending", async () => {
    const api = characterApi(async () => ({ kind: "unauthorized" }));
    let spend;
    playApi(api, origin, async (request) => {
      spend = request.spend;
      return "ready";
    });
    try {
      const res = await api.inject({
        method: "POST",
        url: "/api/play",
        headers: { ...headers, "x-mira-request": "check-dice" },
        payload: dice,
      });
      expect(res.statusCode).toBe(202);
      expect(spend).toEqual({ dice, check: true });
    } finally {
      await api.close();
    }
  });
  it.each(["start", "resume"])(
    "passes the exact %s proposal through a receipt check",
    async (activate) => {
      const api = characterApi(async () => ({ kind: "unauthorized" }));
      let spend;
      playApi(api, origin, async (request) => {
        spend = request.spend;
        return "ready";
      });
      try {
        const res = await api.inject({
          method: "POST",
          url: "/api/play",
          headers: { ...headers, "x-mira-request": "check-slot" },
          payload: { ...slot, activate },
        });
        expect(res.statusCode).toBe(202);
        expect(spend).toEqual({ slot: { ...slot, activate }, check: true });
      } finally {
        await api.close();
      }
    },
  );
  it.each([
    ["confirmed", 204],
    ["conflict", 409],
    ["denied", 404],
    ["unauthorized", 401],
    ["failed", 503],
  ] as const)(
    "maps %s without returning personal data",
    async (kind, status) => {
      const api = characterApi(async () => ({ kind: "unauthorized" }));
      playApi(api, origin, async () => {
        if (kind === "failed") throw Error("private");
        return kind;
      });
      try {
        const res = await api.inject({
          method: "POST",
          url: "/api/play",
          headers,
        });
        expect(res.statusCode).toBe(status);
        expect(res.body).not.toContain("private");
      } finally {
        await api.close();
      }
    },
  );
  it.each([
    { origin: "https://other.test" },
    { "x-mira-start": "bad" },
    { "x-mira-request": "activity" },
    { "x-mira-request": "pause-play" },
    { "x-mira-end": "2026-12-29T18:00:00.000Z" },
    { "x-mira-request": "finish-play", "x-mira-transition": reference },
    {
      "x-mira-request": "finish-play",
      "x-mira-transition": reference,
      "x-mira-end": "2026-02-31T12:00:00.000Z",
    },
    { "x-mira-request": "resume-play", "x-mira-transition": "bad" },
    { "x-mira-transition": reference },
    { cookie: "" },
  ])("rejects forged headers %o before storage", async (change) => {
    const api = characterApi(async () => ({ kind: "unauthorized" }));
    let sent = false;
    playApi(api, origin, async () => {
      sent = true;
      return "confirmed";
    });
    try {
      const res = await api.inject({
        method: "POST",
        url: "/api/play",
        headers: { ...headers, ...change },
      });
      expect([400, 401, 403]).toContain(res.statusCode);
      expect(sent).toBe(false);
    } finally {
      await api.close();
    }
  });
});
describe("openapi", () => {
  let published: unknown;
  beforeEach(() => {
    const file = new URL("../../../specs/openapi.json", import.meta.url);
    published = JSON.parse(readFileSync(file, "utf8"));
  });
  it.each([
    "/api/catalogue",
    "/api/catalogue/spell",
    "/api/catalogue/class",
    "/api/name-search",
    "/api/rules/{id}",
  ])("documents cross-site rejection for %s", (path) => {
    expect(published).toHaveProperty(
      ["paths", path, "get", "responses", "403"],
      openapi.paths["/api/session"].get.responses[403],
    );
  });
  it("matches the versioned OpenAPI document", () => {
    expect(published).toEqual(JSON.parse(JSON.stringify(openapi)));
  });
});

const level = { id: "01234567-1234-4234-8234-012345678901", classId: "ranger" };
const next = {
  ...level,
  id: "01234567-1234-4234-8234-012345678902",
  hitPointRoll: 5,
  hitPointRollAdjustment: 0,
};
const data = {
  name: "Probe",
  baseAbilities: {
    strength: 12,
    dexterity: 13,
    constitution: 14,
    intelligence: 10,
    wisdom: 13,
    charisma: 8,
  },
  origin: {
    creationRules: "2024",
    species: { speciesId: "elf" },
    background: {
      backgroundId: "guide",
      selections: { abilityScoreIncrease: { dexterity: 2, wisdom: 1 } },
    },
  },
  levels: [level, next],
};
describe("parseCharacter", () => {
  it("preserves explicit gaps, rest expiry and permanent contributions", () => {
    const row = {
      ...data,
      health: { temporary: 5, temporaryExpiry: "longRest" },
      hitPointBonus: { perLevel: 2, once: 8 },
      levels: [
        level,
        { ...next, hitPointRoll: "unknown", hitPointRollAdjustment: "unknown" },
      ],
    };
    expect(parseCharacter(row)).toEqual(row);
  });
  it.each([
    { current: -1 },
    { temporary: 0.1 },
    { current: null },
    { bloodied: true },
    { temporaryExpiry: "unknown" },
  ])("rejects malformed health %j", (health) => {
    expect(() => parseCharacter({ ...data, health })).toThrow();
  });
  const partial = {
    kind: "partial",
    name: "Nera",
    baseAbilities: { dexterity: 16 },
  };
  it("keeps explicit gaps in an ordered partial history and requires both historical fields", () => {
    const history = {
      ...partial,
      levels: [
        level,
        { ...next, hitPointRoll: "unknown", hitPointRollAdjustment: "unknown" },
      ],
    };
    expect(parseCharacter(history, 2)).toEqual(history);
    expect(() =>
      parseCharacter(
        { ...partial, levels: [level, { ...next, hitPointRoll: undefined }] },
        2,
      ),
    ).toThrow();
  });
  it("keeps a personal maximum separate from temporary hit points in a partial document", () => {
    const sheet = {
      ...partial,
      recordedMaximum: 97,
      health: { current: 97, temporary: 120 },
    };
    expect(parseCharacter(sheet, 2)).toEqual(sheet);
    for (const health of [{ current: 98 }, { current: -1 }, {}])
      expect(() => parseCharacter({ ...sheet, health }, 2)).toThrow();
    expect(() =>
      parseCharacter({ ...partial, recordedMaximum: 0 }, 2),
    ).toThrow();
    expect(() =>
      parseCharacter({ ...partial, health: { current: 97 } }, 2),
    ).toThrow();
  });
  it("accepts known scores without requiring an origin or level in format two", () => {
    expect(parseCharacter(partial, 2)).toEqual(partial);
  });
  it.each([
    [1, partial],
    [2, data],
    [2, { ...partial, levels: [] }],
    [2, { ...partial, name: " " }],
    [2, { ...partial, baseAbilities: { wisdom: 0 } }],
  ] as const)(
    "rejects a mismatched or invalid format %i document %j",
    (version, value) => {
      expect(() => parseCharacter(value, version)).toThrow();
    },
  );
  const grant = { grantKey: "light", spellId: "opaque", prepared: false };
  it("preserves preparation at its granting level", () => {
    const row = {
      ...data,
      levels: [{ ...level, selections: { spells: [grant] } }],
    };
    expect(parseCharacter(row)).toEqual(row);
  });
  it.each([
    {},
    { spells: [] },
    { spells: [{ ...grant, prepared: 1 }] },
    { spells: [{ ...grant, grantKey: "Light" }] },
    { spells: [{ ...grant, spellId: "" }] },
  ])("rejects malformed selections %j", (selections) => {
    expect(() =>
      parseCharacter({ ...data, levels: [{ ...level, selections }] }),
    ).toThrow("Ungültiges Charakterdokument");
  });
  describe("given an explicit zero adjustment after level one", () => {
    let result: ReturnType<typeof parseCharacter>;
    beforeEach(() => {
      result = parseCharacter(data);
    });
    it("preserves the level history", () => {
      expect(result).toEqual(data);
    });
  });
  describe.each([
    { levels: [] },
    { levels: [next] },
    { levels: [level, level] },
    { levels: [level, { ...next, hitPointRollAdjustment: null }] },
    { levels: [level, { ...level, hitPointRoll: 5 }] },
    { levels: [level, { ...level, hitPointRollAdjustment: 0 }] },
  ])("given malformed level history $levels", ({ levels }) => {
    let parse: () => void;
    beforeEach(() => {
      parse = () => parseCharacter({ ...data, levels });
    });
    it("rejects the character document", () => {
      expect(parse).toThrow("Ungültiges Charakterdokument");
    });
  });
});
describe("validateOverviewSchema", () => {
  describe.each([{}, { ability: 42 }, { ability: "unknown" }])(
    "given invalid initiative parameters %j",
    (params) => {
      let validate: () => void;
      beforeEach(() => {
        const row = {
          id: "initiative",
          origin: "compendium",
          type: "rule",
          data: { mechanic: "initiative", ...params },
        };
        validate = () =>
          validateOverviewSchema({
            character: data,
            items: [],
            definitions: [row],
          });
      });
      it("rejects the overview", () => {
        expect(validate).toThrow("Ungültige Berechnungsgrundlagen");
      });
    },
  );

  it.each([
    [{ en: { name: "Light" } }, true],
    [{}, false],
  ] as const)("checks the available spell names %j", (translations, valid) => {
    const check = () =>
      validateOverviewSchema({
        character: data,
        items: [],
        definitions: [
          {
            id: "opaque",
            type: "spell",
            origin: "compendium",
            edition: "2024",
            data: { rank: 1, translations },
          },
        ],
      });
    if (valid) expect(check).not.toThrow();
    else expect(check).toThrow();
  });
  describe("given character item definitions", () => {
    const own = { type: "item", id: level.id, origin: "homebrew" };
    const published = {
      type: "item",
      id: "boots",
      edition: "2024",
      origin: "compendium",
    };
    const armor = {
      spells: [],
      armorClass: { base: 12, modifiers: [] },
      armorClassBonus: 1,
    };
    const boots = { spells: [], speedBonusFeet: 5 };
    describe.each([
      ["homebrew armor", { ...own, data: armor }, true],
      [
        "an isolated spell on armor",
        {
          ...published,
          data: { ...armor, spells: [{ key: "glow", spellId: "light" }] },
        },
        true,
      ],
      [
        "an invalid grant key",
        {
          ...published,
          data: { ...armor, spells: [{ key: "!", spellId: "light" }] },
        },
        false,
      ],
      ["published boots", { ...published, data: boots }, true],
      [
        "fraction within floating-point tolerance",
        { ...own, data: { ...boots, speedBonusFeet: 1 + Number.EPSILON } },
        false,
      ],
      ["missing edition", { ...own, origin: "compendium", data: armor }, false],
      [
        "published metadata on homebrew",
        { ...published, origin: "homebrew", id: level.id, data: boots },
        false,
      ],
      [
        "lowest safe bonus",
        { ...own, data: { ...boots, speedBonusFeet: Number.MIN_SAFE_INTEGER } },
        true,
      ],
      [
        "highest safe bonus",
        { ...own, data: { ...boots, speedBonusFeet: Number.MAX_SAFE_INTEGER } },
        true,
      ],
      [
        "unsafe negative bonus",
        {
          ...own,
          data: { ...boots, speedBonusFeet: Number.MIN_SAFE_INTEGER - 1 },
        },
        false,
      ],
      [
        "unsafe positive bonus",
        {
          ...own,
          data: { ...boots, speedBonusFeet: Number.MAX_SAFE_INTEGER + 1 },
        },
        false,
      ],
    ] as const)("given %s", (_, definition, expected) => {
      let validate: () => void;
      beforeEach(() => {
        validate = () =>
          validateOverviewSchema({
            character: data,
            items: [],
            definitions: [definition],
          });
      });
      it("validates the effect independently of its origin within safe bounds", () => {
        if (expected) expect(validate).not.toThrow();
        else expect(validate).toThrow("Ungültige Berechnungsgrundlagen");
      });
    });
  });
});
