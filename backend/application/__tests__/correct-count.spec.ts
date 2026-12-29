import { describe, it, expect } from "vitest";
import { countDecision } from "../correct-count.ts";
describe("countDecision", () => {
  const current = { id: "potion", basis: "original", quantity: 3 };
  const command = { item: "potion", basis: "original", total: 2 };
  it.each([2, 0, 2147483647])("accepts a new total of %i", (total) => {
    expect(countDecision(current, { ...command, total })).toBe("apply");
  });
  it.each([-1, 1.5, 2147483648, NaN])(
    "rejects an invalid total %s",
    (total) => {
      expect(countDecision(current, { ...command, total })).toBe("invalid");
    },
  );
  it("refuses an individual", () =>
    expect(countDecision({ ...current, basis: undefined }, command)).toBe(
      "invalid",
    ));
  it("refuses a missing target", () =>
    expect(countDecision(undefined, command)).toBe("unavailable"));
  it("checks the basis even for matching totals", () =>
    expect(
      countDecision({ ...current, basis: "later", quantity: 2 }, command),
    ).toBe("conflict"));
});
