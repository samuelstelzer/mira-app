import {
  parseCharacter,
  validateOverview,
} from "../../infrastructure/character-contract.ts";
import { readFileSync } from "node:fs";
import { openapi } from "../openapi.ts";
import { beforeEach, describe, it, expect } from "vitest";
import {
  SourceUnavailable,
  type CharacterRead,
} from "../../application/character.ts";
import { characterApi, playApi } from "../character.ts";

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
      let response: { statusCode: number; json(): unknown };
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
describe("validateOverview", () => {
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
          validateOverview({ character: data, items: [], definitions: [row] });
      });
      it("rejects the overview", () => {
        expect(validate).toThrow("Ungültige Berechnungsgrundlagen");
      });
    },
  );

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
          validateOverview({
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
