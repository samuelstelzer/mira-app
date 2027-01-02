describe("calculatePartialCharacter", () => {
  it("derives only independent results for known base scores", () => {
    expect(
      calculatePartialCharacter({ dexterity: 16, strength: 9 }, "dexterity"),
    ).toEqual({
      modifiers: { dexterity: 3, strength: -1 },
      initiativeBonus: 3,
    });
  });
  it("leaves initiative unknown without its selected ability", () => {
    expect(
      calculatePartialCharacter({ dexterity: 16 }, "wisdom").initiativeBonus,
    ).toBeUndefined();
  });
});
import { beforeEach, describe, it, expect } from "vitest";
import {
  calculatePartialCharacter,
  calculatePartialEquipment,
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
    maxHitPoints: result.maxHitPoints?.value,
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
it.each([false, true])(
  "keeps permanent partial scores above the limit with a shield (equipped %s)",
  (equipped) => {
    const result = calculatePartialEquipment({
      kind: "partial",
      rules: reference().rules,
      totals: { dexterity: 22 },
      items: [{ id: "gift", definitionId: "shield", equipped }],
      itemDefinitions: [{ id: "shield", armorClassBonus: 2 }],
    });
    expect(result.armorClass?.value).toBe(equipped ? 18 : 16);
  },
);
describe("calculateCharacter", () => {
  it("counts a shield once beneath a personal total or signed bonus", () => {
    const sheet = reference();
    const withShield = {
      ...sheet,
      items: [
        ...sheet.items,
        { id: "gift", definitionId: "shield", equipped: true },
      ],
      itemDefinitions: [
        ...sheet.itemDefinitions,
        { id: "shield", armorClassBonus: 2 },
      ],
    };
    for (const [kind, value, expected] of [
      ["total", 21, 21],
      ["modifier", 2, 20],
    ] as const) {
      const armor = calculateCharacter({
        ...withShield,
        armorAdjustment: { kind, value },
      }).armorClass;
      expect(armor).toMatchObject({ calculated: 18, value: expected });
      expect(
        armor.steps.filter((s) => s.source.itemId === "gift"),
      ).toHaveLength(1);
    }
  });
  it("keeps a personal total distinct from a signed change to calculated armor", () => {
    const base = reference();
    const input = {
      ...base,
      itemDefinitions: base.itemDefinitions.map((d) =>
        d.id === "leather" ? { ...d, armorClassBonus: 4 } : d,
      ),
    };
    const lower = {
      ...input,
      baseAbilities: { ...base.baseAbilities, dexterity: 11 },
    };
    for (const [sheet, calculated] of [
      [input, 19],
      [lower, 18],
    ] as const) {
      const original = calculateCharacter(sheet).armorClass;
      expect(original.value).toBe(calculated);
      for (const [armorAdjustment, value] of [
        [{ kind: "total", value: 21 }, 21],
        [{ kind: "modifier", value: 2 }, calculated + 2],
        [{ kind: "modifier", value: -1, source: "Oath" }, calculated - 1],
      ] as const) {
        expect(
          calculateCharacter({ ...sheet, armorAdjustment }).armorClass,
        ).toMatchObject({
          value,
          calculated,
          adjustment: armorAdjustment,
          steps: original.steps,
        });
      }
    }
    const armorAdjustment = { kind: "total", value: 21 } as const;
    expect(() =>
      calculateCharacter({ ...input, armorAdjustment, itemDefinitions: [] }),
    ).toThrow();
    for (const value of [1.5, NaN, Number.MAX_SAFE_INTEGER])
      expect(() =>
        calculateCharacter({
          ...input,
          armorAdjustment: { kind: "modifier", value },
        }),
      ).toThrow();
  });
  it.each([0, 2.5, 11, 47])("rejects a final d10 roll of %s", (roll) => {
    expect(() => calculateCharacter(lastRoll(roll))).toThrow(
      "Invalid hit point roll",
    );
  });
  describe("given a change from d10 to d6 and back", () => {
    function multiclass(hitPointRoll: number): CharacterInput {
      const base = reference();
      return {
        ...base,
        classes: [...base.classes, { id: "mage", hitDie: 6 }],
        levels: [
          base.levels[0],
          {
            id: "l2",
            classId: "mage",
            hitPointRoll,
            hitPointRollAdjustment: 0,
          },
          {
            id: "l3",
            classId: "ranger",
            hitPointRoll: 10,
            hitPointRollAdjustment: 0,
          },
        ],
      };
    }
    it("accepts each class maximum", () => {
      expect(calculateCharacter(multiclass(6)).maxHitPoints?.value).toBe(32);
    });
    it("rejects a seven on the d6 level", () => {
      expect(() => calculateCharacter(multiclass(7))).toThrow(
        "Invalid hit point roll",
      );
    });
    it("rejects a missing later class instead of using the starting die", () => {
      expect(() =>
        calculateCharacter({ ...multiclass(6), classes: reference().classes }),
      ).toThrow("Missing level class");
    });
  });
  describe("given the reference inputs", () => {
    let result: CharacterResult;
    beforeEach(() => {
      result = calculateCharacter(reference());
    });
    it("calculates all six abilities and overview statistics together", () =>
      expect(overview(result)).toEqual(expected));
    it("retains cumulative hit points for every ranger level", () =>
      expect(result.hitPointsByLevel.map((v) => v.value)).toEqual([
        12, 20, 27, 36, 42,
      ]));
    it("traces hit points to class, rolls, adjustments and the hit point rule", () => {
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
    it("attributes walking speed to the species and equipped instance", () => {
      expect(result.speedFeet.steps).toMatchObject([
        { value: 30, source: { definitionId: "half-elf" } },
        { value: 5, source: { definitionId: "moon-boots", itemId: "boots" } },
      ]);
    });
  });
  describe.each([
    ["unequipped boots", unequip("boots"), { speedFeet: 30 }],
    ["a higher final roll", lastRoll(5), { maxHitPoints: 43 }],
    [
      "higher base Dexterity",
      {
        ...reference(),
        baseAbilities: { ...reference().baseAbilities, dexterity: 15 },
      },
      { dexterity: [18, 4], initiativeBonus: 4, armorClass: 17 },
    ],
    [
      "Strength nine",
      {
        ...reference(),
        baseAbilities: { ...reference().baseAbilities, strength: 9 },
      },
      { strength: [9, -1] },
    ],
    ["a final roll of nine", lastRoll(9), { maxHitPoints: 47 }],
    ["no equipped armor", unequip("armor"), { armorClass: 13 }],
    [
      "Wisdom for initiative",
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
      "plate armor and reduced speed and abilities",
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
  it("keeps the unequipped speed bonus separate", () => {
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
      let totals: (number | undefined)[];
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
          (data) => calculateCharacter(data).maxHitPoints?.value,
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
  it("preserves earned increases when a general limit is lower", () => {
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
describe("walking speed", () => {
  function withBonuses(bonuses: readonly number[]): CharacterInput {
    return {
      ...reference(),
      items: bonuses.map((_, i) => ({
        id: "item" + i,
        definitionId: "bonus" + i,
        equipped: true,
      })),
      itemDefinitions: bonuses.map((speedBonusFeet, i) => ({
        id: "bonus" + i,
        speedBonusFeet,
      })),
    };
  }
  const max = Number.MAX_SAFE_INTEGER;
  describe.each([
    [[max, -max], 30],
    [[-max, max], 30],
    [[max, -30], max],
    [[-max, -30], -max],
  ] as const)("given bonuses %j", (bonuses, expectedFeet) => {
    let feet: number;
    beforeEach(() => {
      feet = calculateCharacter(withBonuses(bonuses)).speedFeet.value;
    });
    it("preserves the exact total even after an unsafe intermediate sum", () =>
      expect(feet).toBe(expectedFeet));
  });
  describe.each([{ bonuses: [max] }, { bonuses: [-max, -31] }])(
    "given bonuses $bonuses",
    ({ bonuses }) => {
      it("rejects a total outside the safe integer range", () => {
        expect(() => calculateCharacter(withBonuses(bonuses))).toThrow(
          RangeError,
        );
      });
    },
  );
});
describe("resolved definitions", () => {
  describe.each([
    ["leather", "plate"],
    ["plate", "leather"],
  ] as const)("given equipped %s and %s", (first, second) => {
    let input: CharacterInput;
    beforeEach(() => {
      const base = reference();
      input = {
        ...base,
        itemDefinitions: [
          ...base.itemDefinitions,
          { id: "plate", armorClass: { base: 18, modifiers: [] } },
        ],
        items: [first, second].map((definitionId) => ({
          id: definitionId + "-item",
          definitionId,
          equipped: true,
        })),
      };
    });
    it("rejects competing armor formulas", () => {
      expect(() => calculateCharacter(input)).toThrow(
        "Multiple equipped armors",
      );
    });
    describe("when the plate is unequipped", () => {
      let result: CharacterResult;
      beforeEach(() => {
        result = calculateCharacter({
          ...input,
          items: input.items.map((item) => ({
            ...item,
            equipped: item.definitionId !== "plate",
          })),
        });
      });
      it("uses only the equipped leather", () =>
        expect(result.armorClass.value).toBe(16));
    });
  });
  it("selects the equipped formula even if the unarmored formula would yield more", () => {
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
