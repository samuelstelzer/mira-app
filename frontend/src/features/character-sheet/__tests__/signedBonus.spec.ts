import { beforeEach, describe, it, expect } from "vitest";
import { signedBonus } from "@/features/character-sheet/signedBonus";
describe("signedBonus", () => {
  describe.each([
    [-2, "−2"],
    [0, "+0"],
    [3, "+3"],
  ] as const)("given %i", (value, expected) => {
    let result: string;
    beforeEach(() => {
      result = signedBonus(value);
    });
    it("returns the expected bonus", () => {
      expect(result).toBe(expected);
    });
  });
});
