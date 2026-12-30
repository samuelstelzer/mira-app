import { describe, it, expect } from "vitest";
import { countDecision, receiveItem } from "../correct-count.ts";

describe("receiveItem", () => {
  const stacks = [
    { id: "hunt", definitionId: "arrow", quantity: 5, basis: "original" },
    { id: "practice", definitionId: "arrow", quantity: 20, basis: "second" },
  ];
  const options = [
    { id: "arrow", basis: "allowed", stackable: true },
    { id: "namesake", basis: "other", stackable: true },
  ];
  const command = {
    item: "hunt",
    definitionId: "arrow",
    basis: "original",
    amount: 3,
  };
  it("receives an individual only as a distinct copy of quantity one", () => {
    const sword = [{ id: "sword", basis: "allowed", stackable: false }];
    const add = {
      item: "new",
      definitionId: "sword",
      basis: "allowed",
      amount: 1,
    };
    expect(receiveItem([], sword, add)).toEqual({ total: 1 });
    expect(receiveItem([], sword, { ...add, amount: 2 })).toBe("invalid");
    expect(receiveItem(stacks, sword, { ...add, item: "hunt" })).toBe(
      "invalid",
    );
  });
  it("adds only to the selected stack", () =>
    expect(receiveItem(stacks, options, command)).toEqual({ total: 8 }));
  it("allows a distinct stack of an owned type", () =>
    expect(
      receiveItem(stacks, options, {
        ...command,
        item: "new",
        basis: "allowed",
      }),
    ).toEqual({ total: 3 }));
  it.each([0, -1, 1.5, NaN, 2147483643])("rejects amount %s", (amount) =>
    expect(receiveItem(stacks, options, { ...command, amount })).toBe(
      "invalid",
    ),
  );
  it("rejects a namesake", () =>
    expect(
      receiveItem(stacks, options, { ...command, definitionId: "namesake" }),
    ).toBe("invalid"));
  it("checks the original basis on creation", () =>
    expect(receiveItem([], options, { ...command, item: "new" })).toBe(
      "conflict",
    ));
  it("rejects changed stock", () =>
    expect(receiveItem(stacks, options, { ...command, basis: "old" })).toBe(
      "conflict",
    ));
  it("rejects withdrawn definitions", () =>
    expect(receiveItem(stacks, [], command)).toBe("unavailable"));
  it("conceals missing and foreign entries", () =>
    expect(receiveItem([], options, command)).toBe("unavailable"));
});
describe("countDecision", () => {
  const current = { id: "potion", basis: "original", quantity: 3 };
  const command = { item: "potion", basis: "original", total: 2 };
  it.each([2, 0, 2147483647])("accepts a new total of %i", (total) => {
    expect(countDecision(current, { ...command, total })).toEqual({ total });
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
