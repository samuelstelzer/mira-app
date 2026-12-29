import { mapCharacterSheet } from "@/features/character-sheet/overview/characterSheetMapper";
import { mapMovement } from "@/features/character-sheet/movementMapper";
import { beforeEach, describe, expect, it } from "vitest";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";
import { mira } from "@/features/character-sheet/__stories__/mira";

describe("buildCharacterSheet", () => {
  describe("given independent inputs and media", () => {
    let result: ReturnType<typeof mapCharacterSheet>;
    beforeEach(() => {
      result = createSheetBuilder()(mira);
    });
    it("maps calculated values and media", () => {
      expect(result).toEqual({
        name: "Mira Thalwind",
        spells: [],
        portraitUrl: mira.portraitUrl,
        illustrationUrl: mira.illustrationUrl,
        level: 5,
        maxHitPoints: 42,
        armorClass: 16,
        initiativeBonus: 3,
        speedFeet: 35,
        movement: {
          baseFeet: 30,
          sources: [{ itemId: "boots", boots: true, active: true, feet: 5 }],
        },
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
describe("walking speed sources", () => {
  describe("given an inactive pair first and another equipped pair", () => {
    it("keeps the active instance and the excluded contribution distinct", () => {
      const sheet = createSheetBuilder()({
        ...mira,
        input: {
          ...mira.input,
          items: [
            { id: "spare", definitionId: "moon-boots", equipped: false },
            ...mira.input.items,
          ],
        },
      });
      expect(sheet.movement.sources).toEqual([
        { itemId: "boots", boots: true, active: true, feet: 5 },
        { itemId: "spare", boots: true, active: false, feet: 5 },
      ]);
    });
  });
});
describe("mapMovement", () => {
  const steps = [
    { value: 0, source: { definitionId: "species" } },
    { value: -5, source: { definitionId: "other", itemId: "pack" } },
  ];
  describe.each([
    ["minimal", { steps, inactive: [] }],
    ["extended", { steps, inactive: [], value: 99, spells: ["ignored"] }],
  ] as const)("given a %s input", (_, input) => {
    it("keeps supplied distances and does not label unrelated sources as boots", () => {
      expect(
        mapMovement(input, { bootsDefinitionId: "moon-boots", flyingFeet: 0 }),
      ).toEqual({
        baseFeet: 0,
        flyingFeet: 0,
        sources: [{ itemId: "pack", boots: false, feet: -5, active: true }],
      });
    });
  });
});
describe("mapCharacterSheet", () => {
  const minimal = {
    level: { value: 5 },
    maxHitPoints: { value: 42 },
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
      result = mapCharacterSheet(input, { name: "Test" });
    });
    it("maps only the required fields", () => {
      expect(result).toEqual({
        name: "Test",
        level: 5,
        maxHitPoints: 42,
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
