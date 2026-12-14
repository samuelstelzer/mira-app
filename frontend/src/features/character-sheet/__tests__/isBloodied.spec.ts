import { beforeEach, describe, expect, it } from "vitest";
import { isBloodied } from "../isBloodied";

describe("isBloodied", () => {
  describe.each([
    { current: null, maximum: 42, expected: false },
    { current: 0, maximum: 42, expected: true },
    { current: 21, maximum: 42, expected: false },
    { current: 20, maximum: 42, expected: true },
    { current: 21, maximum: 43, expected: true },
    { current: 42, maximum: 42, expected: false },
  ])(
    "given $current of $maximum hit points",
    ({ current, maximum, expected }) => {
      let result: boolean;
      beforeEach(() => {
        result = isBloodied(current, maximum);
      });

      it("applies the threshold without rounding", () => {
        expect(result).toBe(expected);
      });
    },
  );
});
