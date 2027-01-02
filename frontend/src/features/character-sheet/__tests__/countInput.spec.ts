import { describe, it, expect } from "vitest";
import {
  parseTotal,
  resultingTotal,
} from "@/features/character-sheet/application/countInput";
describe("resultingTotal", () => {
  it("distinguishes a delivery from a correction", () => {
    expect(
      resultingTotal({ input: "2", before: 3, definitionId: "potion" }),
    ).toBe(5);
    expect(resultingTotal({ input: "2", before: 3 })).toBe(2);
  });
  it.each(["0", "-1", "1.5", "2147483645"])(
    "rejects an invalid addition %s",
    (input) => {
      expect(
        resultingTotal({ input, before: 3, definitionId: "potion" }),
      ).toBeUndefined();
    },
  );
});
describe("parseTotal", () => {
  it.each([
    ["0", 0],
    ["2", 2],
    ["2147483647", 2147483647],
    ["2147483648", undefined],
    ["", undefined],
    ["2.1", undefined],
    ["-1", undefined],
    ["1e2", undefined],
    ["1,2", undefined],
  ] as const)("parses %s without rounding", (input, total) =>
    expect(parseTotal(input)).toBe(total),
  );
});
