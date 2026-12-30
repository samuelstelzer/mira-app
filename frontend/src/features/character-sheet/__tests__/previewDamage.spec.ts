import { describe, it, expect } from "vitest";
import { previewDamage } from "@/features/character-sheet/previewDamage";

describe("previewDamage", () => {
  const basis = { current: 35, maximum: 60, temporary: 5 };
  it.each([
    ["8", 5, 3, 0, 32, 0],
    ["04", 4, 0, 0, 35, 1],
    ["40", 5, 35, 0, 0, 0],
    ["45", 5, 35, 5, 0, 0],
  ] as const)(
    "accounts for %s damage exactly once",
    (raw, absorbed, lost, excess, current, temporary) => {
      expect(previewDamage(raw, basis)).toEqual({
        absorbed,
        lost,
        excess,
        current,
        temporary,
      });
    },
  );
  it.each([
    "",
    "0",
    "-1",
    "3.5",
    "1,5",
    "fish",
    "1e2",
    "0x12",
    "9007199254740992",
  ])("rejects '%s' without coercion", (raw) => {
    expect(previewDamage(raw, basis)).toBe("invalid");
  });
  it("allows further damage at zero without a known maximum", () => {
    expect(previewDamage("8", { current: 0, temporary: 2 })).toEqual({
      absorbed: 2,
      lost: 0,
      excess: 6,
      current: 0,
      temporary: 0,
    });
  });
  it.each([
    [{ current: 1 }, "missingTemporary"],
    [{ temporary: 0 }, "missingCurrent"],
    [{}, "missingBoth"],
    [{ ...basis, current: 61 }, "inconsistent"],
    [{ ...basis, temporary: -1 }, "inconsistent"],
  ] as const)(
    "reports missing or inconsistent balances %#",
    (values, issue) => {
      expect(previewDamage("8", values)).toBe(issue);
    },
  );
});
