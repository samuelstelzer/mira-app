import { beforeEach, describe, it, expect } from "vitest";
import { abilityModifier, calculateArmorClass } from "../index.ts";

describe("abilityModifier", () => {
  describe.each([
    [3, -4],
    [8, -1],
    [9, -1],
    [10, 0],
    [11, 0],
    [12, 1],
    [16, 3],
    [20, 5],
  ])("given %i", (score, value) => {
    it("rounds down to the expected modifier", () =>
      expect(abilityModifier(score)).toBe(value));
  });
});

describe("calculateArmorClass", () => {
  const defaults = {
    strength: 1,
    constitution: 2,
    wisdom: 2,
    intelligence: 0,
    charisma: -1,
  };
  describe.each([
    [10, 3, undefined, 13],
    [12, 3, undefined, 15],
    [14, 3, 2, 16],
    [14, -1, 2, 13],
  ] as const)(
    "given base %i and dexterity modifier %i",
    (base, dexterity, maximum, expected) => {
      it("caps only the modifier above its maximum", () => {
        expect(
          calculateArmorClass(
            { base, modifiers: [{ ability: "dexterity", maximum }] },
            { ...defaults, dexterity },
          ).value,
        ).toBe(expected);
      });
    },
  );
  describe("given multiple contributions", () => {
    const formula = {
      base: 12,
      modifiers: [{ ability: "dexterity" }, { ability: "wisdom" }],
    } as const;
    const values = { ...defaults, dexterity: 3 };
    let original: typeof formula;
    beforeEach(() => {
      original = structuredClone(formula);
    });
    it("repeats the calculation without changing its inputs", () => {
      const first = calculateArmorClass(formula, values);
      expect(first.value).toBe(17);
      expect(
        calculateArmorClass({ base: 18, modifiers: [] }, values).value,
      ).toBe(18);
      expect(calculateArmorClass(formula, values)).toEqual(first);
      expect(formula).toEqual(original);
      expect(values).toEqual({ ...defaults, dexterity: 3 });
    });
  });
});
