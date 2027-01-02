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
  const boots = { id: "boots", speedBonusFeet: 5 };
  const leather = {
    id: "leather",
    armorClass: { base: 12, modifiers: [{ ability: "dexterity" }] },
    armorClassBonus: 1,
  } as const;
  const plate = { id: "plate", armorClass: { base: 18, modifiers: [] } };
  const worn = {
    ...pair,
    id: "other",
    definitionId: "leather",
    equipped: true,
  };
  function inputs(
    ...itemDefinitions: Parameters<typeof decide>[2]["itemDefinitions"]
  ) {
    return {
      baseAbilities: {
        dexterity: 16,
        strength: 10,
        constitution: 10,
        wisdom: 10,
        intelligence: 10,
        charisma: 10,
      },
      creationRules: "2024" as const,
      levels: [],
      species: { id: "folk", speedFeet: 30 },
      background: { id: "guide", abilityScoreIncrease: {} },
      rules: {
        abilityScoreMaximum: { id: "maximum", default: 20 },
        armorClass: {
          id: "ac",
          unarmored: {
            base: 10,
            modifiers: [{ ability: "dexterity" as const }],
          },
        },
      },
      itemDefinitions,
    };
  }
  it("requires only the basis for the selected effect on a partial character", () => {
    const shield = { id: "shield", armorClassBonus: 2 };
    const { rules, species, itemDefinitions } = inputs(boots, shield);
    const partial = {
      kind: "partial" as const,
      rules,
      itemDefinitions,
      totals: {},
    };
    const other = { ...pair, definitionId: "shield" };
    expect(decide([pair], request, partial)).toBe("invalid");
    expect(decide([pair], request, { ...partial, species })).toEqual({
      equipped: true,
    });
    expect(decide([other], request, { ...partial, species })).toBe("invalid");
    expect(
      decide([other], request, { ...partial, totals: { dexterity: 16 } }),
    ).toEqual({ equipped: true });
  });
  it.each([
    [leather, plate],
    [plate, leather],
  ])("rejects a second formula regardless of order", (first, second) => {
    expect(
      decide(
        [
          { ...worn, definitionId: first.id },
          { ...pair, definitionId: second.id },
        ],
        request,
        inputs(first, second),
      ),
    ).toBe("invalid");
  });
  it("allows an additive shield alongside a formula", () => {
    const shield = { id: "shield", armorClassBonus: 2 };
    expect(
      decide(
        [worn, { ...pair, definitionId: shield.id }],
        request,
        inputs(leather, shield),
      ),
    ).toEqual({ equipped: true });
  });
  const equipmentDecision = (
    items: Parameters<typeof decide>[0],
    change: Parameters<typeof decide>[1],
  ) => decide(items, change, inputs(boots));
  it("rejects an unsafe final speed even with a valid basis", () => {
    expect(
      decide(
        [pair],
        request,
        inputs({ ...boots, speedBonusFeet: Number.MAX_SAFE_INTEGER }),
      ),
    ).toBe("invalid");
  });
  it("accepts opposing contributions with a safe final speed", () => {
    expect(
      decide(
        [pair, { ...pair, id: "other", definitionId: "other", equipped: true }],
        request,
        inputs(
          { ...boots, speedBonusFeet: Number.MAX_SAFE_INTEGER },
          { id: "other", speedBonusFeet: -Number.MAX_SAFE_INTEGER },
        ),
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
  it("refuses an unsafe total before applying an additive bonus", () => {
    expect(
      decide(
        [worn, { ...pair, definitionId: "shield" }],
        request,
        inputs(leather, {
          id: "shield",
          armorClassBonus: Number.MAX_SAFE_INTEGER,
        }),
      ),
    ).toBe("invalid");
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
