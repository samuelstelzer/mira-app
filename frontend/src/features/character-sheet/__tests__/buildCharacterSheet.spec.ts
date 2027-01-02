import { mapCharacterSheet } from "@/features/character-sheet/overview/characterSheetMapper";
import { beforeEach, describe, expect, it } from "vitest";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";
import { mira } from "@/features/character-sheet/__stories__/mira";

describe("buildCharacterSheet", () => {
  it("keeps a shared zero apart from a missing pact balance at the same rank", () => {
    const data = {
      ...mira,
      input: {
        ...mira.input,
        casting: [
          {
            mechanic: "spellcasting",
            classId: "ranger",
            sourceId: "ranger",
            levelFrom: 1,
            spellSlots: [{ levelFrom: 1, value: { 2: 2 } }],
            casterLevelContribution: { divisor: 2, rounding: "up" },
          },
          {
            mechanic: "pactMagic",
            classId: "ranger",
            sourceId: "moon",
            levelFrom: 1,
            spellSlots: [{ levelFrom: 1, value: { 2: 1 } }],
          },
        ] as const,
      },
      slotSources: [
        {
          id: "ranger",
          edition: "2024",
          name: { de: "Wache" },
          recovery: "long" as const,
        },
        {
          id: "moon",
          edition: "2014",
          name: { de: "Mond" },
          recovery: "shortOrLong" as const,
        },
      ],
    };
    const build = createSheetBuilder();
    expect(
      build({ ...data, slotBalances: [{ rank: 2, remaining: 0 }] }).spellSlots,
    ).toMatchObject([
      { pool: "shared", ranks: [{ rank: 2, maximum: 2, remaining: 0 }] },
      { pool: "pact", ranks: [{ rank: 2, maximum: 1, remaining: null }] },
    ]);
    expect(
      build({
        ...data,
        slotBalances: [{ rank: 2, remaining: 1, pactSourceId: "moon" }],
      }).spellSlots[1]?.ranks?.[0]?.remaining,
    ).toBe(1);
  });
  describe("given independent inputs and media", () => {
    let result: ReturnType<typeof mapCharacterSheet>;
    beforeEach(() => {
      result = createSheetBuilder()(mira);
    });
    it("maps calculated values and media", () => {
      expect(result).toEqual({
        name: "Mira Thalwind",
        spells: [],
        spellSlots: [],
        hitDice: [{ classId: "ranger", die: 10, maximum: 5, remaining: null }],
        portraitUrl: mira.portraitUrl,
        illustrationUrl: mira.illustrationUrl,
        level: 5,
        maxHitPoints: 42,
        bloodied: false,
        armorClass: 16,
        initiativeBonus: 3,
        speedFeet: 35,
        abilities: {
          strength: { score: 12, modifier: 1 },
          dexterity: { score: 16, modifier: 3 },
          constitution: { score: 14, modifier: 2 },
          intelligence: { score: 10, modifier: 0 },
          wisdom: { score: 15, modifier: 2 },
          charisma: { score: 8, modifier: -1 },
        },
      });
    });
  });
});
describe("mapCharacterSheet", () => {
  const minimal = {
    level: { value: 5 },
    maxHitPoints: { value: 42 },
    bloodied: false,
    armorClass: { value: 16 },
    initiativeBonus: { value: 3 },
    speedFeet: { value: 35 },
    abilities: {
      strength: { score: { value: 12 }, modifier: { value: 1 } },
      dexterity: { score: { value: 16 }, modifier: { value: 3 } },
      constitution: { score: { value: 14 }, modifier: { value: 2 } },
      intelligence: { score: { value: 10 }, modifier: { value: 0 } },
      wisdom: { score: { value: 15 }, modifier: { value: 2 } },
      charisma: { score: { value: 8 }, modifier: { value: -1 } },
    },
  };
  describe.each([
    ["minimal", minimal],
    [
      "extended",
      {
        ...minimal,
        baseAbilities: { strength: 9 },
        speedBonusFeet: 100,
        level: { value: 5, id: "other" },
      },
    ],
  ] as const)("given a %s input", (_, input) => {
    let result: ReturnType<typeof mapCharacterSheet>;
    beforeEach(() => {
      result = mapCharacterSheet(input, { name: "Test", input: {} });
    });
    it("maps only the required fields", () => {
      expect(result).toEqual({
        name: "Test",
        level: 5,
        maxHitPoints: 42,
        bloodied: false,
        armorClass: 16,
        initiativeBonus: 3,
        speedFeet: 35,
        abilities: {
          strength: { score: 12, modifier: 1 },
          dexterity: { score: 16, modifier: 3 },
          constitution: { score: 14, modifier: 2 },
          intelligence: { score: 10, modifier: 0 },
          wisdom: { score: 15, modifier: 2 },
          charisma: { score: 8, modifier: -1 },
        },
      });
    });
  });
});
