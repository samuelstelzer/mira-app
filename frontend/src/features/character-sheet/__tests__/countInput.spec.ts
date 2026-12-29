import { describe, it, expect } from "vitest";
import { parseTotal } from "@/features/character-sheet/application/countInput";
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
