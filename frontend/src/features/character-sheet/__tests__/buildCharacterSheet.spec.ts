import { mapCharacterSheet } from "@/features/character-sheet/overview/characterSheetMapper";
import { beforeEach, describe, expect, it } from "vitest";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";
import { mira } from "@/features/character-sheet/__stories__/mira";

describe("buildCharacterSheet", () => {
  it("explains the armor formula and the independent shield contribution", () => {
    const build = createSheetBuilder();
    const items = [
      { id: "leather", definitionId: "leather", equipped: true },
      { id: "plate", definitionId: "plate", equipped: false },
      { id: "shield", definitionId: "shield", equipped: false },
    ];
    const data = {
      ...mira,
      inventory: items.map(({ id }) => ({
        id,
        quantity: 1,
        equipmentBasis: id,
      })),
      input: {
        ...mira.input,
        items,
        itemDefinitions: [
          ...mira.input.itemDefinitions,
          { id: "plate", armorClass: { base: 18, modifiers: [] } },
          { id: "shield", armorClassBonus: 2 },
        ],
      },
    };
    expect(build(data).armorClass).toBe(16);
    expect(build(data).inventory[0]?.armor).toMatchObject({
      active: true,
      base: 12,
      bonus: 1,
      modifiers: [{ ability: "dexterity", value: 3 }],
    });
    expect(() => build(data, { item: "plate", equipped: true })).toThrow(
      RangeError,
    );
    expect(build(data, { item: "leather", equipped: false }).armorClass).toBe(
      13,
    );
    for (const item of items) item.equipped = item.id === "plate";
    expect(build(data).armorClass).toBe(18);
    expect(build(data, { item: "shield", equipped: true }).armorClass).toBe(20);
    expect(
      build(data, { item: "shield", equipped: true }).inventory[2]?.armor,
    ).toEqual({ active: true, bonus: 2 });
    expect(() => build(data, { item: "leather", equipped: true })).toThrow(
      RangeError,
    );
  });
  it("attributes the preview to the selected pair without changing the saved sheet", () => {
    const build = createSheetBuilder();
    const pairs = ["first", "second"].map((id) => ({
      id,
      definitionId: "moon-boots",
      equipped: false,
    }));
    const data = {
      ...mira,
      inventory: pairs.map(({ id }) => ({ id, quantity: 1 })),
      input: { ...mira.input, items: pairs },
    };
    const confirmed = build(data);
    const preview = build(data, { item: "second", equipped: true });
    expect(confirmed.speedFeet).toBe(30);
    expect(preview.speedFeet).toBe(35);
    expect(preview.inventory).toMatchObject([
      { id: "first", speed: { active: false, value: 5 } },
      { id: "second", speed: { active: true, value: 5 } },
    ]);
    expect(build(data).speedFeet).toBe(30);
  });
  describe("given independent inputs and media", () => {
    let result: ReturnType<typeof mapCharacterSheet>;
    beforeEach(() => {
      result = createSheetBuilder()(mira);
    });
    it("maps calculated values and media", () => {
      expect(result).toEqual({
        name: "Mira Thalwind",
        inventory: [
          { id: "armor", quantity: 1, code: "armor" },
          {
            id: "boots",
            quantity: 1,
            code: "boots",
            speed: { active: true, value: 5 },
          },
        ],
        spells: [],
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
