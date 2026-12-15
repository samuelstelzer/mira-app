import { beforeEach, describe, it, expect } from "vitest";
import { abilityModifier } from "@/features/character-sheet/abilityModifier";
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
  ] as const)("given %i", (value, expected) => {
    let result: number;
    beforeEach(() => {
      result = abilityModifier(value);
    });
    it("returns the expected bonus", () => {
      expect(result).toBe(expected);
    });
  });
});
