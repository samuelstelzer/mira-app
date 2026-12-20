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
const shield = {
  id: "core:item:moon-shield",
  type: "item",
  data: { spells: [{ key: "moonbeam", spellId: spell.id }] },
};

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

describe("isEntry", () => {
  describe.each([rule, standard, spell, shield])("given $type", (entry) => {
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
