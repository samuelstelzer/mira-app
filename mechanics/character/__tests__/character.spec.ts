import { beforeEach, describe, it, expect } from "vitest";
import {
  calculateCharacter,
  type CharacterInput,
  type CharacterResult,
} from "../index.ts";
import { reference } from "./reference.ts";

const expected = {
  level: 5,
  maxHitPoints: 42,
  armorClass: 16,
  initiativeBonus: 3,
  speedFeet: 35,
  strength: [12, 1],
  dexterity: [16, 3],
  constitution: [14, 2],
  intelligence: [10, 0],
  wisdom: [15, 2],
  charisma: [8, -1],
};
function overview(result: CharacterResult) {
  return {
    level: result.level.value,
    maxHitPoints: result.maxHitPoints.value,
    armorClass: result.armorClass.value,
    initiativeBonus: result.initiativeBonus.value,
    speedFeet: result.speedFeet.value,
    ...Object.fromEntries(
      Object.entries(result.abilities).map(([key, { score, modifier }]) => [
        key,
        [score.value, modifier.value],
      ]),
    ),
  };
}
function lastRoll(hitPointRoll: number): CharacterInput {
  const input = reference();
  const [first, ...rest] = input.levels;
  return {
    ...input,
    levels: [
      first,
      ...rest.map((l) => (l.id === "l5" ? { ...l, hitPointRoll } : l)),
    ],
  };
}
function unequip(id: string): CharacterInput {
  const input = reference();
  return {
    ...input,
    items: input.items.map((i) =>
      i.id === id ? { ...i, equipped: false } : i,
    ),
  };
}
describe("calculateCharacter", () => {
  describe("given the reference inputs", () => {
    let result: CharacterResult;
    beforeEach(() => {
      result = calculateCharacter(reference());
    });
    it("calculates MA1–MA6 and W1–W4 together", () =>
      expect(overview(result)).toEqual(expected));
    it("retains the level totals for ML1–ML5", () =>
      expect(result.hitPointsByLevel.map((v) => v.value)).toEqual([
        12, 20, 27, 36, 42,
      ]));
    it("traces ML1–ML5 back to the class, rolls, adjustments and GR04", () => {
      const bonus = {
        operation: "add",
        value: 2,
        source: {
          definitionId: "GR04",
          resultId: result.abilities.constitution.modifier.id,
        },
      };
      const [first, ...rest] = result.hitPointsByLevel;
      expect(first?.steps).toEqual([
        {
          operation: "hitDieMaximum",
          value: 10,
          source: { levelId: "l1", definitionId: "ranger" },
        },
        bonus,
      ]);
      expect(rest.map((level) => level.steps)).toEqual(
        [6, 5, 7, 4].map((roll, index) => {
          const source = { levelId: "l" + (index + 2) };
          return [
            {
              operation: "previous",
              value: [12, 20, 27, 36][index],
              source: { resultId: result.hitPointsByLevel[index]?.id },
            },
            { operation: "roll", value: roll, source },
            { operation: "adjustment", value: 0, source },
            bonus,
          ];
        }),
      );
    });
    it("distinguishes both increases from the base score", () => {
      expect(result.abilities.dexterity.score.steps).toMatchObject([
        { value: 13 },
        { value: 2, source: { definitionId: "guide" } },
        {
          value: 1,
          source: {
            definitionId: "improvement",
            levelId: "l4",
            choiceId: "choice",
          },
        },
      ]);
    });
    it("counts the armor bonus once alongside the dexterity contribution", () => {
      expect(result.armorClass.steps).toMatchObject([
        { value: 12, source: { itemId: "armor" } },
        {
          value: 3,
          source: { resultId: result.abilities.dexterity.modifier.id },
        },
        { value: 1, source: { itemId: "armor", definitionId: "leather" } },
      ]);
    });
    it("attributes W4 to the species and equipped instance", () => {
      expect(result.speedFeet.steps).toMatchObject([
        { value: 30, source: { definitionId: "half-elf" } },
        { value: 5, source: { definitionId: "moon-boots", itemId: "boots" } },
      ]);
    });
  });
  describe.each([
    ["E1", unequip("boots"), { speedFeet: 30 }],
    ["E2", lastRoll(5), { maxHitPoints: 43 }],
    [
      "E3",
      {
        ...reference(),
        baseAbilities: { ...reference().baseAbilities, dexterity: 15 },
      },
      { dexterity: [18, 4], initiativeBonus: 4, armorClass: 17 },
    ],
    [
      "STR9",
      {
        ...reference(),
        baseAbilities: { ...reference().baseAbilities, strength: 9 },
      },
      { strength: [9, -1] },
    ],
    ["T04", lastRoll(9), { maxHitPoints: 47 }],
    ["GR05", unequip("armor"), { armorClass: 13 }],
    [
      "GR06",
      {
        ...reference(),
        rules: {
          ...reference().rules,
          initiative: { id: "other", ability: "wisdom" },
        },
      },
      { initiativeBonus: 2 },
    ],
    [
      "T03",
      {
        ...unequip("boots"),
        species: { id: "swiftling", speedFeet: 25 },
        baseAbilities: {
          ...reference().baseAbilities,
          strength: 9,
          dexterity: 3,
        },
        itemDefinitions: [
          { id: "plate", armorClass: { base: 18, modifiers: [] } },
          { id: "moon-boots", speedBonusFeet: 5 },
        ],
        items: [
          { id: "armor", definitionId: "plate", equipped: true },
          { id: "boots", definitionId: "moon-boots", equipped: false },
        ],
      },
      {
        strength: [9, -1],
        dexterity: [6, -2],
        armorClass: 18,
        initiativeBonus: -2,
        speedFeet: 25,
      },
    ],
  ] as const)("given %s", (_, input, changes) => {
    it("changes only affected values", () =>
      expect(overview(calculateCharacter(input))).toEqual({
        ...expected,
        ...changes,
      }));
  });
  it("keeps the unequipped bonus separate in E1", () => {
    const movement = calculateCharacter(unequip("boots")).speedFeet;
    expect(movement.steps).toHaveLength(1);
    expect(movement.inactive).toMatchObject([
      { value: 5, source: { itemId: "boots", definitionId: "moon-boots" } },
    ]);
  });
  it("repeats a calculation without changing the inputs", () => {
    const input = reference();
    const original = structuredClone(input);
    const result = calculateCharacter(input);
    const snapshot = structuredClone(result);
    calculateCharacter(unequip("boots"));
    expect(calculateCharacter(input)).toEqual(snapshot);
    expect(result).toEqual(snapshot);
    expect(input).toEqual(original);
  });
  describe.each([
    [1, 1],
    [2, 0],
  ])(
    "given a second roll of %i and historical adjustment %i",
    (hitPointRoll, hitPointRollAdjustment) => {
      let totals: number[];
      let input: CharacterInput;
      let original: CharacterInput;
      beforeEach(() => {
        const base = reference();
        input = {
          ...base,
          baseAbilities: { ...base.baseAbilities, constitution: 8 },
          levels: [
            base.levels[0],
            {
              id: "l2",
              classId: "ranger",
              hitPointRoll,
              hitPointRollAdjustment,
            },
          ],
        };
        original = structuredClone(input);
        const raised = {
          ...input,
          baseAbilities: { ...input.baseAbilities, constitution: 10 },
        };
        totals = [input, raised, raised].map(
          (data) => calculateCharacter(data).maxHitPoints.value,
        );
      });
      it("keeps the original adjustment through repeated calculations", () => {
        expect(totals).toEqual([10, 12, 12]);
        expect(input).toEqual(original);
      });
    },
  );
  describe.each([
    ["GR06", "dexterity", 3],
    ["other", "wisdom", 2],
  ] as const)("given initiative rule %s using %s", (id, ability, value) => {
    let result: CharacterResult;
    beforeEach(() => {
      const input = reference();
      result = calculateCharacter({
        ...input,
        rules: { ...input.rules, initiative: { id, ability } },
      });
    });
    it("identifies the rule and selected modifier", () => {
      expect(result.initiativeBonus.steps).toEqual([
        {
          operation: "base",
          value,
          source: {
            definitionId: id,
            resultId: result.abilities[ability].modifier.id,
          },
        },
      ]);
    });
  });
});
describe("ability score limits", () => {
  it("preserves earned increases when a general limit is lower (Q172)", () => {
    const input = reference();
    const result = calculateCharacter({
      ...input,
      rules: {
        ...input.rules,
        abilityScoreMaximum: {
          id: "lower",
          default: 22,
          abilities: { dexterity: 15 },
        },
      },
    });
    expect(result.abilities.dexterity.score.value).toBe(16);
    expect(result.abilities.dexterity.maximum.value).toBe(15);
    expect(result.abilities.dexterity.effectiveMaximum.value).toBe(16);
    expect(result.abilities.wisdom.effectiveMaximum.value).toBe(22);
  });
  it("applies species increases instead of background increases under 2014 creation rules", () => {
    const result = calculateCharacter({
      ...reference(),
      creationRules: "2014",
    });
    expect(result.abilities.charisma.score.value).toBe(10);
    expect(result.abilities.dexterity.score.value).toBe(14);
  });
});
describe("resolved definitions", () => {
  it("selects the equipped formula even if GR05 would yield more", () => {
    const input = reference();
    const result = calculateCharacter({
      ...input,
      rules: {
        ...input.rules,
        armorClass: {
          id: "alternate",
          unarmored: {
            base: 12,
            modifiers: [{ ability: "dexterity" }, { ability: "wisdom" }],
          },
        },
      },
    });
    expect(result.armorClass.value).toBe(16);
  });
  it("rejects a missing class rather than guessing a hit die", () => {
    expect(() => calculateCharacter({ ...reference(), classes: [] })).toThrow(
      "Missing starting class",
    );
  });
  it("rejects an item without its definition", () => {
    expect(() =>
      calculateCharacter({ ...reference(), itemDefinitions: [] }),
    ).toThrow("Missing item definition");
  });
});
