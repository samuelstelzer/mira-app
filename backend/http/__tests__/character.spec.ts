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
import { characterApi } from "../character.ts";

describe("characterApi", () => {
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
        return undefined;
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
describe("grant contract", () => {
  const feat = {
    type: "feat",
    origin: "compendium",
    edition: "2024",
    id: "feat",
    data: {
      translations: { de: { name: "Morgen" } },
      abilityScoreIncrease: [1],
      spellGrant: {
        key: "dawn",
        spellId: "light",
        levelFrom: 4,
        ability: "charisma",
        usesPerLongRest: 1,
        slotAlternative: true,
        rankMaximum: 4,
      },
    },
  };
  const favorite = {
    spellId: "light",
    source: { type: "feat", acquisitionId: next.id, grantKey: "dawn" },
  };
  const sample = {
    character: { ...data, favoriteSpells: [favorite] },
    items: [],
    definitions: [
      feat,
      {
        ...feat,
        id: "class",
        type: "class",
        data: {
          hitDie: 10,
          spellcasting: {
            ability: "wisdom",
            spellSlots: [{ levelFrom: 1, value: { 1: 2 } }],
          },
        },
      },
      {
        id: "p",
        type: "rule",
        origin: "compendium",
        data: {
          mechanic: "proficiency",
          progression: [{ levelFrom: 1, value: 2 }],
        },
      },
    ],
  };
  it("accepts casting inputs without computed stats", () =>
    expect(() => validateOverview(sample)).not.toThrow());
  it.each([
    { classId: "class" },
    { acquisitionId: "bad" },
    { type: "class" },
    { grantKey: "Dawn" },
  ])("rejects mixed or broken source identity %j", (change) => {
    expect(() =>
      parseCharacter({
        ...data,
        favoriteSpells: [
          { ...favorite, source: { ...favorite.source, ...change } },
        ],
      }),
    ).toThrow();
  });
  it.each([
    { attackBonus: 4 },
    { rankMaximum: 10 },
    { usesPerLongRest: 0 },
    { slotAlternative: 0 },
    { levelFrom: 0 },
  ])("rejects invalid or calculated grant inputs %j", (change) => {
    expect(() =>
      validateOverview({
        ...sample,
        definitions: [
          {
            ...feat,
            data: {
              ...feat.data,
              spellGrant: { ...feat.data.spellGrant, ...change },
            },
          },
        ],
      }),
    ).toThrow();
  });
});
describe("casting integrity", () => {
  it.each([
    [{}, true],
    [{ base: 0 }, false],
    [{ base: 1 + Number.EPSILON }, false],
    [{ perRank: 2.0000000000000004 }, false],
    [{ sides: 2.0000000000000004 }, false],
    [{ bonus: -1.0000000000000002 }, false],
    [{ bonus: 0 }, true],
    [{ perRank: 0 }, false],
    [{ sides: 1 }, false],
    [{ costPaid: true }, false],
  ] as const)("checks the spell preview fields %j", (change, valid) => {
    const sample = {
      character: data,
      items: [],
      definitions: [
        {
          type: "spell",
          origin: "compendium",
          id: "light",
          edition: "2024",
          data: {
            rank: 1,
            translations: { de: { name: "Licht" } },
            rankDice: {
              ...{ base: 2, perRank: 2, sides: 8, bonus: 2 },
              ...change,
            },
          },
        },
      ],
    };
    if (valid) expect(() => validateOverview(sample)).not.toThrow();
    else expect(() => validateOverview(sample)).toThrow();
  });
  const base = { id: "source", origin: "compendium", edition: "2024" };
  it.each([
    {
      type: "rule",
      data: {
        mechanic: "proficiency",
        progression: [{ levelFrom: 2, value: 2 }],
      },
    },
    {
      type: "rule",
      data: {
        mechanic: "proficiency",
        progression: [
          { levelFrom: 1, value: 2 },
          { levelFrom: 1, value: 3 },
        ],
      },
    },
    {
      type: "class",
      edition: base.edition,
      data: {
        hitDie: 10,
        spellcasting: {
          ability: "wisdom",
          spellSlots: [
            { levelFrom: 2, value: { 1: 1 } },
            { levelFrom: 2, value: { 1: 2 } },
          ],
        },
      },
    },
    {
      type: "feat",
      edition: base.edition,
      data: {
        abilityScoreIncrease: [1],
        translations: { de: { name: "   " } },
      },
    },
  ])("rejects malformed casting data before serving %j", (row) => {
    expect(() =>
      validateOverview({
        character: data,
        items: [],
        definitions: [{ id: base.id, origin: base.origin, ...row }],
      }),
    ).toThrow();
  });
});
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
  const citedSpell = {
    id: "light",
    type: "spell",
    origin: "compendium",
    edition: "2014",
    data: {
      translations: { de: { name: "Licht" } },
      sources: [{ publicationId: "atlas", translations: { de: { page: 17 } } }],
    },
  };
  it.each([
    [{ status: "unknown" }, true],
    [{ status: "restricted" }, true],
    [{ goldPieces: 5 }, true],
    [{ status: "restricted", goldPieces: 5 }, false],
    [{ goldPieces: 0 }, false],
  ] as const)("validates the component minimum %j", (minimumValue, valid) => {
    const components = {
      verbal: "required",
      somatic: "notRequired",
      material: {
        status: "required",
        name: { de: "Salz" },
        minimumValue,
        consumption: "unknown",
      },
    };
    const validate = () =>
      validateOverview({
        character: data,
        items: [],
        definitions: [
          { ...citedSpell, data: { ...citedSpell.data, components } },
        ],
      });
    if (valid) expect(validate).not.toThrow();
    else expect(validate).toThrow();
  });
  const table = {
    caption: { de: "Schaden", en: "Damage" },
    labelHeading: { de: "Rang", en: "Rank" },
    valueHeading: { de: "Würfel", en: "Dice" },
    rows: [{ label: { de: "1", en: "1" }, value: { de: "2W6", en: "2d6" } }],
  };
  it.each([
    [{ concentration: false }, true],
    [{ concentration: "unknown" }, true],
    [{ concentration: "no" }, false],
    [{ description: { status: "restricted", de: "Hidden" } }, false],
    [{ table }, true],
    [{ range: { de: "   " } }, false],
    [{ table: { ...table, caption: { de: "Rang", en: "\t" } } }, false],
    [
      {
        table: {
          ...table,
          rows: [{ label: { de: "1" }, value: { de: "   " } }],
        },
      },
      false,
    ],
    [{ table: { ...table, rows: [] } }, false],
    [
      {
        table: {
          ...table,
          rows: [...table.rows, { ...table.rows[0], internal: "Secret" }],
        },
      },
      false,
    ],
    [{ table: { ...table, rows: [{ label: { de: "1" } }] } }, false],
  ] as const)("checks spell properties %j", (change, valid) => {
    const properties = {
      castingTime: { de: "1 Aktion" },
      range: { de: "12 m" },
      area: "none",
      duration: { de: "Sofort" },
      concentration: true,
      ritual: "unknown",
      restrictions: "disputed",
      description: "restricted",
      conditions: "none",
      attackType: { de: "Fernkampf" },
      damageTypes: { de: "Licht" },
      healing: "none",
      formula: { de: "2W6", en: "2d6" },
      scaling: "unknown",
      ...change,
    };
    const validate = () =>
      validateOverview({
        character: data,
        items: [],
        definitions: [
          { ...citedSpell, data: { ...citedSpell.data, properties } },
        ],
      });
    if (valid) expect(validate).not.toThrow();
    else expect(validate).toThrow();
  });
  it.each([
    [
      {
        kind: "correction",
        wordingEn: "Spend the sand.",
        clarificationEn: "A pinch is enough.",
        editorialTranslationDe: "Verbrauche den Sand.",
        summary: { de: "Eine Prise.", en: "One pinch." },
        conclusion: {
          de: "Eine Prise je Anwendung.",
          en: "One pinch per use.",
        },
      },
      true,
    ],
    [
      {
        kind: "original",
        wordingEn: "Keep it.",
        publishedTranslationDe: "Behalte ihn.",
      },
      true,
    ],
    [{ kind: "clarification", wordingEn: "Keep it." }, false],
    [{ conclusion: { de: "Kein Verbrauch." } }, false],
  ] as const)("checks a published material statement %j", (material, valid) => {
    const validate = () =>
      validateOverview({
        character: data,
        items: [],
        definitions: [
          {
            ...citedSpell,
            data: {
              ...citedSpell.data,
              sources: [{ publicationId: "atlas", material }],
            },
          },
          {
            id: "atlas",
            type: "publication",
            origin: "compendium",
            data: {
              year: 2017,
              translations: {
                en: { name: "Atlas", abbreviation: "A", revision: "B" },
                de: { name: "Atlas", abbreviation: "A", revision: "A" },
              },
            },
          },
        ],
      });
    if (valid) expect(validate).not.toThrow();
    else expect(validate).toThrow();
  });
  it("accepts a citation without a spell rank", () => {
    expect(() =>
      validateOverview({
        character: data,
        items: [],
        definitions: [citedSpell],
      }),
    ).not.toThrow();
  });
  it.each([null, -1, 10, 0.1])(
    "rejects an invalid supplied rank %s",
    (rank) => {
      expect(() =>
        validateOverview({
          character: data,
          items: [],
          definitions: [{ ...citedSpell, data: { ...citedSpell.data, rank } }],
        }),
      ).toThrow();
    },
  );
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
