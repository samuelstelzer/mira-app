import { describe, it, expect } from "vitest";
import { equipmentDecision as decide } from "../equipment.ts";

describe("equipmentDecision", () => {
  const pair = {
    id: "pair",
    definitionId: "boots",
    equipped: false,
    quantity: 1,
    equipmentBasis: "current",
  };
  const request = { item: "pair", equipped: true, basis: "current" };
  const species = { type: "species", id: "folk", data: { speedFeet: 30 } };
  const boots = { type: "item", id: "boots", data: { speedBonusFeet: 5 } };
  const equipmentDecision = (
    items: Parameters<typeof decide>[0],
    change: Parameters<typeof decide>[1],
  ) => decide(items, change, [species, boots]);
  it("rejects an unsafe final speed even with a valid basis", () => {
    expect(
      decide([pair], request, [
        species,
        { ...boots, data: { speedBonusFeet: Number.MAX_SAFE_INTEGER } },
      ]),
    ).toBe("invalid");
  });
  it("accepts opposing contributions with a safe final speed", () => {
    expect(
      decide(
        [pair, { ...pair, id: "other", definitionId: "other", equipped: true }],
        request,
        [
          species,
          { ...boots, data: { speedBonusFeet: Number.MAX_SAFE_INTEGER } },
          {
            ...boots,
            id: "other",
            data: { speedBonusFeet: -Number.MAX_SAFE_INTEGER },
          },
        ],
      ),
    ).toEqual({ equipped: true });
  });
  it.each([true, false])("sets the requested state to %s", (equipped) => {
    expect(
      equipmentDecision([{ ...pair, equipped: !equipped }], {
        ...request,
        equipped,
      }),
    ).toEqual({ equipped });
  });
  it("does not substitute an identical pair", () => {
    expect(equipmentDecision([{ ...pair, id: "other" }], request)).toBe(
      "unavailable",
    );
  });
  it("requires a fresh decision after the basis changed even for a matching value", () => {
    expect(
      equipmentDecision([{ ...pair, equipped: true }], {
        ...request,
        basis: "old",
      }),
    ).toBe("conflict");
  });
  it.each([{ quantity: 2 }, { equipmentBasis: undefined }, { equipped: true }])(
    "refuses an ineligible change %o",
    (overrides) => {
      expect(equipmentDecision([{ ...pair, ...overrides }], request)).toBe(
        "invalid",
      );
    },
  );
});
