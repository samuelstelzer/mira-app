import { describe, it, expect, expectTypeOf, beforeEach } from "vitest";
import { Value } from "typebox/value";
import {
  ItemDataSchema,
  extractReferences,
  isCollectionManifest,
  isEntry,
  type Entry,
  type EntryReference,
} from "@mira/compendium-schema";

const rule = {
  id: "core:rule:ability-score-maximum",
  type: "rule",
  data: { mechanic: "abilityScoreMaximum", default: 20 },
};
const manifest = { namespace: "core", version: "A", schemaVersion: 1 };
describe("isCollectionManifest", () => {
  describe.each([
    [manifest, true],
    [{ ...manifest, schemaVersion: 2_147_483_647 }, true],
    [{ ...manifest, schemaVersion: 2_147_483_648 }, false],
    [{ ...manifest, version: "  " }, false],
    [{ ...manifest, schemaVersion: 1.5 }, false],
    [{ ...manifest, schemaVersion: "1" }, false],
    [{ ...manifest, checksum: "extra" }, false],
  ] as const)("given manifest %#", (value, expected) => {
    let valid: boolean;
    beforeEach(() => {
      valid = isCollectionManifest(value);
    });
    it("checks the closed manifest and its explicit versions", () => {
      expect(valid).toBe(expected);
    });
  });
});

const standard = {
  id: "core:rule-set:standard:2024",
  edition: "2024",
  type: "rule-set",
  data: { rules: { abilityScoreMaximum: rule.id } },
};
const spell = {
  id: "core:spell:moonbeam:2024",
  edition: "2024",
  type: "spell",
  data: { translations: { de: { name: "Silberlicht" } } },
};
describe("ranked dice", () => {
  it("requires an exact base rank", () =>
    expect(
      isEntry({ ...spell, data: { ...spell.data, rank: 1 + Number.EPSILON } }),
    ).toBe(false));
  it.each([
    [{}, true],
    [{ base: 0 }, false],
    [{ base: 1 + Number.EPSILON }, false],
    [{ perRank: 2.0000000000000004 }, false],
    [{ sides: 2.0000000000000004 }, false],
    [{ bonus: -1.0000000000000002 }, false],
    [{ perRank: -1 }, false],
    [{ sides: 1 }, false],
    [{ bonus: 1.2 }, false],
    [{ execute: true }, false],
    [{ perRank: Number.MAX_SAFE_INTEGER }, false],
  ] as const)("checks the display formula %j", (change, valid) => {
    expect(
      isEntry({
        ...spell,
        data: {
          ...spell.data,
          rank: 1,
          rankDice: {
            ...{ base: 2, perRank: 2, sides: 8, bonus: 2 },
            ...change,
          },
        },
      }),
    ).toBe(valid);
  });
});
describe("casting inputs", () => {
  const grant = {
    key: "dawn",
    spellId: spell.id,
    ability: "charisma",
    levelFrom: 4,
    rankMaximum: 4,
    usesPerLongRest: 1,
    slotAlternative: true,
  };
  const talent = {
    ...spell,
    id: "dawn",
    type: "feat",
    data: {
      abilityScoreIncrease: [1],
      translations: spell.data.translations,
      spellGrant: grant,
    },
  };
  it("extracts a fixed feat spell and the selected proficiency rule", () => {
    if (!isEntry(talent)) throw Error("feat grant");
    expect(extractReferences(talent)).toEqual([
      { targetId: spell.id, expectedType: "spell", relationship: "grantSpell" },
    ]);
    const set = {
      ...standard,
      data: {
        rules: {
          ...standard.data.rules,
          hitPoints: "hp",
          initiative: "init",
          armorClass: "ac",
          proficiency: "prof",
        },
      },
    };
    if (!isEntry(set)) throw Error("rules");
    expect(extractReferences(set)).toContainEqual({
      targetId: "prof",
      expectedType: "rule",
      relationship: "proficiency",
    });
    expect(
      isEntry({
        ...spell,
        data: { ...spell.data, statistic: "attack", rank: 1 },
      }),
    ).toBe(true);
  });
  it.each([
    { key: "Bad" },
    { spellId: "" },
    { ability: "other" },
    { levelFrom: 0 },
    { rankMaximum: 10 },
    { rankMaximum: 1 + Number.EPSILON },
    { levelFrom: 1 + Number.EPSILON },
    { usesPerLongRest: 0 },
    { slotAlternative: "true" },
    { attackBonus: 5 },
  ])("rejects malformed grant %j", (change) => {
    expect(
      isEntry({
        ...talent,
        data: { ...talent.data, spellGrant: { ...grant, ...change } },
      }),
    ).toBe(false);
  });
  it.each([
    [
      [1, 2],
      [5, 3],
    ],
    [
      [1, 2],
      [5, 2],
    ],
  ])("accepts a threshold table beginning at one %j", (first, next) => {
    expect(
      isEntry({
        ...rule,
        data: {
          mechanic: "proficiency",
          progression: [first, next].map(([levelFrom, value]) => ({
            levelFrom,
            value,
          })),
        },
      }),
    ).toBe(true);
  });
  it.each([[], [2], [1, 1], [1, 5, 4]].map((levels) => ({ levels })))(
    "rejects invalid bonus thresholds %j",
    ({ levels }) => {
      expect(
        isEntry({
          ...rule,
          data: {
            mechanic: "proficiency",
            progression: levels.map((levelFrom) => ({ levelFrom, value: 2 })),
          },
        }),
      ).toBe(false);
    },
  );
  it.each([
    [{ 1: 2, 2: 0 }, true],
    [{ 0: 2 }, false],
    [{ 1: -1 }, false],
    [{ 1: 1 + Number.EPSILON }, false],
    [{ 10: 1 }, false],
  ])("validates the single class slot table %j", (value, expected) => {
    expect(
      isEntry({
        ...talent,
        type: "class",
        data: {
          hitDie: 10,
          translations: spell.data.translations,
          spellcasting: {
            ability: "wisdom",
            spellSlots: [{ levelFrom: 2, value }],
          },
        },
      }),
    ).toBe(expected);
  });
});
const shield = {
  id: "core:item:moon-shield",
  type: "item",
  data: { spells: [{ key: "moonbeam", spellId: spell.id }] },
};
const publication = {
  id: "volume",
  type: "publication",
  data: {
    year: 2017,
    translations: {
      de: { name: "Atlas", abbreviation: "AT" },
      en: { name: "Maps", abbreviation: "MP" },
    },
  },
};
const citation = {
  publicationId: publication.id,
  translations: {
    de: { page: 17, section: "Insel", url: "https://example.org/de" },
    en: { page: 32, section: "Island", url: "https://example.org/en" },
  },
};
function citedSpell(source: unknown) {
  return { ...spell, data: { ...spell.data, sources: [source] } };
}

describe("ItemDataSchema", () => {
  describe.each([
    [["moonbeam", "moonbeam"], false],
    [["moonbeam", "moonbeam2"], true],
    [["moonBeam"], true],
    [[" "], false],
    [["moon-beam"], false],
    [["MoonBeam"], false],
    [["2moon"], false],
  ] as const)("given spell grant keys %j", (keys, expected) => {
    let valid: boolean;
    beforeEach(() => {
      const spells = keys.map((key) => ({ key, spellId: spell.id }));
      valid = Value.Check(ItemDataSchema, { spells });
    });
    it("requires distinct camelCase keys within the item", () => {
      expect(valid).toBe(expected);
    });
  });
});

describe("spell properties", () => {
  const table = {
    caption: { de: "Schaden", en: "Damage" },
    labelHeading: { de: "Rang", en: "Rank" },
    valueHeading: { de: "Würfel", en: "Dice" },
    rows: [{ label: { de: "1", en: "1" }, value: { de: "2W6", en: "2d6" } }],
  };
  const properties = {
    castingTime: { de: "1 Aktion" },
    range: { de: "12 m" },
    area: "none",
    duration: { de: "Sofort" },
    concentration: false,
    ritual: "unknown",
    restrictions: "disputed",
    description: "restricted",
    conditions: "none",
    attackType: { de: "Fernkampf" },
    damageTypes: { de: "Licht" },
    healing: "none",
    formula: { de: "2W6", en: "2d6" },
    scaling: "unknown",
  };
  it.each([
    [{}, true],
    [{ concentration: "disputed", ritual: true }, true],
    [{ concentration: "false" }, false],
    [{ ritual: "none" }, false],
    [{ damageTypes: "fire" }, false],
    [{ range: { de: "" } }, false],
    [{ description: { status: "restricted", de: "Secret" } }, false],
    [{ formula: { de: "2W6", execute: "roll" } }, false],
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
  ] as const)("checks display-only properties %j", (change, expected) => {
    expect(
      isEntry({
        ...spell,
        data: { ...spell.data, properties: { ...properties, ...change } },
      }),
    ).toBe(expected);
  });
});

describe("spell components", () => {
  const material = {
    status: "required",
    name: { de: "Sternensand", en: "Star sand" },
    minimumValue: { status: "unknown" },
    consumption: "consumed",
  };
  const components = {
    verbal: "required",
    somatic: "notRequired",
    material,
    displayWording: { de: "Der Sand verglüht." },
  };
  function valid(value: unknown) {
    return isEntry({ ...spell, data: { ...spell.data, components: value } });
  }
  it.each(["unknown", "disputed", "restricted", "notRequired"])(
    "allows a distinct minimum value status %s without a price",
    (status) => {
      expect(
        valid({
          ...components,
          material: { ...material, minimumValue: { status } },
        }),
      ).toBe(true);
    },
  );
  it.each([
    [{ goldPieces: 5 }, true],
    [{ goldPieces: 0 }, false],
    [{ goldPieces: -1 }, false],
    [{ goldPieces: 1.5 }, false],
    [{ goldPieces: Number.MAX_SAFE_INTEGER + 1 }, false],
    [{ status: "restricted", goldPieces: 5 }, false],
    [{ status: "free" }, false],
  ] as const)("validates a minimum value %j", (minimumValue, expected) => {
    expect(
      valid({ ...components, material: { ...material, minimumValue } }),
    ).toBe(expected);
  });
  it.each([
    [{ material: { status: "notRequired" } }, true],
    [{ material: { status: "restricted", name: material.name } }, false],
    [{ material: { ...material, consumption: "unknown" } }, true],
    [{ material: { ...material, consumption: false } }, false],
    [{ verbal: "disputed", somatic: "restricted" }, true],
    [{ verbal: "optional" }, false],
    [{ displayWording: { de: "" } }, false],
    [{ privateNotes: "hidden" }, false],
  ] as const)("checks closed claims %j", (change, expected) => {
    expect(valid({ ...components, ...change })).toBe(expected);
  });
});

describe("material evidence", () => {
  const material = {
    kind: "correction",
    wordingEn: "Spend the sand.",
    clarificationEn: "A pinch is enough.",
    editorialTranslationDe: "Verbrauche den Sand.",
    summary: { de: "Eine Prise.", en: "One pinch." },
    conclusion: { de: "Eine Prise je Anwendung.", en: "One pinch per use." },
  };
  it.each([
    [material, true],
    [
      {
        kind: "original",
        wordingEn: "Keep it.",
        publishedTranslationDe: "Behalte ihn.",
      },
      true,
    ],
    [{ ...material, kind: "clarification" }, false],
    [{ ...material, wordingEn: "" }, false],
    [{ conclusion: material.conclusion }, false],
    [{ ...material, summary: { de: "", en: "None" } }, false],
    [{ ...material, internal: "private" }, false],
  ] as const)("checks the published basis %j", (claim, expected) => {
    expect(isEntry(citedSpell({ ...citation, material: claim }))).toBe(
      expected,
    );
  });
  it("extracts a single publication reference for several statements", () => {
    const entry = citedSpell({ ...citation, material });
    if (!isEntry(entry)) throw Error("Rejected evidence");
    expect(extractReferences(entry)).toEqual([
      {
        targetId: publication.id,
        expectedType: "publication",
        relationship: "citation",
      },
    ]);
  });
  it.each([
    ["First", true],
    ["", false],
  ])("checks the language edition revision %s", (revision, expected) => {
    expect(
      isEntry({
        ...publication,
        data: {
          year: 2017,
          translations: {
            en: { ...publication.data.translations.en, revision },
          },
        },
      }),
    ).toBe(expected);
  });
});
describe("isEntry", () => {
  it.each([
    [{ de: "Illusion", en: "Illusion" }, true],
    [{ de: "" }, false],
    [{ de: "Illusion", en: 2 }, false],
  ] as const)("checks localized school %j", (school, expected) => {
    expect(isEntry({ ...spell, data: { ...spell.data, school } })).toBe(
      expected,
    );
  });
  it.each([
    [0, true],
    [1, true],
    [9, true],
    [-1, false],
    [1.5, false],
    [10, false],
  ] as const)("checks spell rank %s", (rank, expected) => {
    expect(isEntry({ ...spell, data: { ...spell.data, rank } })).toBe(expected);
  });
  it("accepts a localized class name", () => {
    expect(
      isEntry({
        id: "path",
        type: "class",
        edition: "2024",
        data: {
          hitDie: 10,
          translations: {
            de: { name: "Pfadfinderin" },
            en: { name: "Pathfinder" },
          },
        },
      }),
    ).toBe(true);
  });
  describe.each([
    rule,
    standard,
    spell,
    shield,
    publication,
    {
      ...publication,
      data: {
        year: 2017,
        translations: { en: publication.data.translations.en },
      },
    },
    citedSpell({ publicationId: "volume" }),
    citedSpell({
      publicationId: "volume",
      translations: { en: { section: "Island" } },
    }),
  ])("given $type", (entry) => {
    let valid: boolean;
    beforeEach(() => {
      valid = isEntry(entry);
    });
    it("accepts the complete entry", () => {
      expect(valid).toBe(true);
    });
  });
  describe.each([
    ["text default", { ...rule, data: { ...rule.data, default: "20" } }],
    ["missing default", { ...rule, data: { mechanic: rule.data.mechanic } }],
    ["missing id", { type: rule.type, data: rule.data }],
    ["package hash", { ...rule, contentHash: "a".repeat(64) }],
    ["package schema version", { ...rule, schemaVersion: 1 }],
    ["wrong type", { ...rule, type: "spell" }],
    ["unknown type", { ...rule, type: "class" }],
    [
      "missing edition",
      { id: standard.id, type: standard.type, data: standard.data },
    ],
    ["missing rule", { ...standard, data: { rules: {} } }],
    [
      "missing spell target",
      { ...shield, data: { spells: [{ key: "moonbeam" }] } },
    ],
    ["nested data", { ...shield, data: { data: shield.data } }],
    ["missing translation", { ...spell, data: {} }],
    [
      "fractional year",
      { ...publication, data: { ...publication.data, year: 2017.5 } },
    ],
    [
      "no localized title",
      { ...publication, data: { year: 2017, translations: {} } },
    ],
    [
      "missing publication title",
      {
        ...publication,
        data: { year: 2017, translations: { de: { abbreviation: "AT" } } },
      },
    ],
    [
      "missing publication ID",
      citedSpell({ translations: citation.translations }),
    ],
    ["empty publication ID", citedSpell({ publicationId: "" })],
    [
      "invalid page",
      citedSpell({
        publicationId: "volume",
        translations: { de: { page: 0 } },
      }),
    ],
    [
      "misplaced section",
      citedSpell({ publicationId: "volume", section: "Island" }),
    ],
    [
      "non-text link",
      citedSpell({
        publicationId: "volume",
        translations: { en: { url: 42 } },
      }),
    ],
  ])("given %s", (_, entry) => {
    let valid: boolean;
    beforeEach(() => {
      valid = isEntry(entry);
    });
    it("rejects the entry", () => {
      expect(valid).toBe(false);
    });
  });
});

const moonbeam = {
  targetId: "core:spell:moonbeam:2024",
  expectedType: "spell",
  relationship: "grantSpell",
};

describe("character entries", () => {
  describe.each([
    ["rule", { mechanic: "initiative", ability: "wisdom" }, true],
    ["rule", { mechanic: "initiative", ability: "luck" }, false],
    [
      "rule",
      {
        mechanic: "hitPoints",
        ability: "constitution",
        firstLevel: "hitDieMaximum",
      },
      false,
    ],
    [
      "rule",
      {
        mechanic: "armorClass",
        unarmored: {
          base: 10,
          modifiers: [{ ability: "dexterity", maximum: "2" }],
        },
      },
      false,
    ],
    [
      "rule-set",
      { rules: { abilityScoreMaximum: "a", initiative: "b" } },
      false,
    ],
    ["item", { spells: [], speedBonusFeet: 5 }, true],
    ["item", { spells: [], speedBonusFeet: 1.5 }, false],
    ["class", { hitDie: 0 }, false],
    ["species", { speedFeet: -1 }, false],
    ["feat", { abilityScoreIncrease: [] }, false],
  ] as const)("given %s parameters %#", (type, data, expected) => {
    let valid: boolean;
    beforeEach(() => {
      valid = isEntry({ id: "opaque", type, edition: "2024", data });
    });
    it("checks the parameters for the declared kind", () => {
      expect(valid).toBe(expected);
    });
  });
  describe("given a complete rule set", () => {
    let refs: EntryReference[];
    beforeEach(() => {
      const entry = {
        ...standard,
        data: {
          rules: {
            abilityScoreMaximum: "a",
            hitPoints: "b",
            armorClass: "c",
            initiative: "d",
          },
        },
      };
      if (!isEntry(entry)) throw new Error("invalid rule set");
      refs = extractReferences(entry);
    });
    it("retains the role and target of each rule", () => {
      expect(refs).toEqual(
        ["abilityScoreMaximum", "hitPoints", "armorClass", "initiative"].map(
          (relationship, i) => ({
            relationship,
            expectedType: "rule",
            targetId: "abcd"[i],
          }),
        ),
      );
    });
  });
});

describe("extractReferences", () => {
  describe("given an entry with package metadata", () => {
    it("requires callers to strip both package fields", () => {
      type Input = Parameters<typeof extractReferences>[0];
      expectTypeOf<Entry>().toExtend<Input>();
      expectTypeOf<Entry & { contentHash: string }>().not.toExtend<Input>();
      expectTypeOf<Entry & { schemaVersion: number }>().not.toExtend<Input>();
    });
  });
  describe.each([
    {
      entry: standard,
      expected: [
        {
          targetId: "core:rule:ability-score-maximum",
          expectedType: "rule",
          relationship: "abilityScoreMaximum",
        },
      ],
    },
    { entry: shield, expected: [moonbeam] },
    { entry: publication, expected: [] },
    {
      entry: citedSpell(citation),
      expected: [
        {
          targetId: "volume",
          expectedType: "publication",
          relationship: "citation",
        },
      ],
    },
    { entry: spell, expected: [] },
    { entry: rule, expected: [] },
  ])("given $entry.type", ({ entry, expected }) => {
    let references: EntryReference[];
    beforeEach(() => {
      if (!isEntry(entry)) throw new Error("Invalid entry");
      references = extractReferences(entry);
    });
    it("returns only declared references without resolving targets", () => {
      expect(references).toEqual(expected);
    });
  });
  describe("given a copy with separate sourceDefinitionId", () => {
    let references: EntryReference[];
    beforeEach(() => {
      const copy = {
        sourceDefinitionId: "core:item:template",
        data: {
          spells: [...shield.data.spells, { key: "other", spellId: "missing" }],
        },
      };
      if (!Value.Check(ItemDataSchema, copy.data))
        throw new Error("Invalid item data");
      references = extractReferences(copy.data);
    });
    it("keeps every grant and omits the template", () => {
      expect(references).toEqual([
        moonbeam,
        { ...moonbeam, targetId: "missing" },
      ]);
    });
  });
  describe.each([
    shield,
    { data: shield.data },
    { ...shield.data, id: shield.id },
  ])("given metadata or a wrapper ($#)", (value) => {
    let valid: boolean;
    beforeEach(() => {
      valid = Value.Check(ItemDataSchema, value);
    });
    it("rejects it as standalone item data", () => {
      expect(valid).toBe(false);
    });
  });
});

describe("isEntry with localized spell descriptions", () => {
  describe.each([
    [
      {
        de: { name: "Licht", description: "## Licht" },
        en: { name: "Light", description: "Text" },
      },
      true,
    ],
    [{ de: { name: "Licht", description: 42 } }, false],
    [{ de: { description: "Licht" } }, false],
    [{ de: { name: "Licht" }, en: { name: 42 } }, false],
  ] as const)("given translation set %#", (translations, expected) => {
    let valid: boolean;
    beforeEach(() => {
      valid = isEntry({ ...spell, data: { translations } });
    });
    it("checks the language fields and still requires a German name", () => {
      expect(valid).toBe(expected);
    });
  });
});
