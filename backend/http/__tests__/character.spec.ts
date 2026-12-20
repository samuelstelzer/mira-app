import {
  parseCharacter,
  validateOverview,
} from "../../infrastructure/character-contract.ts";
import { readFileSync } from "node:fs";
import { openapi } from "../openapi.ts";
import { it, expect } from "vitest";
import {
  SourceUnavailable,
  type CharacterRead,
} from "../../application/character.ts";
import { characterApi } from "../character.ts";

const cases: [CharacterRead, number, string][] = [
  [async () => undefined, 404, "character_missing"],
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
it.each(cases)(
  "maps %s to %i without leaking details",
  async (read, status, code) => {
    const api = characterApi(read);
    try {
      const response = await api.inject({
        method: "GET",
        url: "/api/character",
      });
      expect(response.statusCode).toBe(status);
      expect(response.json()).toEqual({ code });
    } finally {
      await api.close();
    }
  },
);
it("offers no writes or character selection", async () => {
  let calls = 0;
  const api = characterApi(async () => {
    calls++;
    return undefined;
  });
  try {
    for (const method of ["POST", "PATCH", "PUT", "DELETE"] as const) {
      expect(
        (await api.inject({ method, url: "/api/character" })).statusCode,
      ).toBe(404);
    }
    expect(
      (await api.inject({ method: "GET", url: "/api/character/other" }))
        .statusCode,
    ).toBe(404);
    expect(calls).toBe(0);
  } finally {
    await api.close();
  }
});

it("matches the versioned OpenAPI document", () => {
  const file = new URL("../../../specs/openapi.json", import.meta.url);
  expect(JSON.parse(readFileSync(file, "utf8"))).toEqual(
    JSON.parse(JSON.stringify(openapi)),
  );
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
it("accepts explicit zero adjustment after level one", () => {
  expect(parseCharacter(data)).toEqual(data);
});
it.each([
  { levels: [] },
  { levels: [next] },
  { levels: [level, level] },
  { levels: [level, { ...next, hitPointRollAdjustment: null }] },
  { levels: [level, { ...level, hitPointRoll: 5 }] },
  { levels: [level, { ...level, hitPointRollAdjustment: 0 }] },
])("rejects malformed level history $levels", ({ levels }) => {
  expect(() => parseCharacter({ ...data, levels })).toThrow();
});

it.each([{}, { ability: 42 }, { ability: "unknown" }])(
  "rejects missing and malformed initiative parameters %j",
  (params) => {
    const row = {
      id: "initiative",
      origin: "compendium",
      type: "rule",
      data: { mechanic: "initiative", ...params },
    };
    expect(() =>
      validateOverview({ character: data, items: [], definitions: [row] }),
    ).toThrow();
  },
);
