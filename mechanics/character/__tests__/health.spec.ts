import { describe, it, expect } from "vitest";
import { calculateCharacter } from "../index.ts";
import { reference } from "./reference.ts";

describe("calculateCharacter health", () => {
  const input = reference();
  it.each([
    [30, 60, false],
    [29, 60, true],
    [30, 61, true],
    [31, 61, false],
    [0, 60, true],
    [60, 60, false],
    [undefined, 60, false],
  ] as const)(
    "compares %s with half of %i independently of temporary HP",
    (current, maximum, bloodied) => {
      const result = calculateCharacter({
        ...input,
        health: { current, temporary: 90 },
        hitPointBonus: { once: maximum - 52, perLevel: 2 },
      });
      expect(result.maxHitPoints?.value).toBe(maximum);
      expect(result.bloodied).toBe(bloodied);
    },
  );
  it("includes each permanent contribution at its own frequency", () => {
    const result = calculateCharacter({
      ...input,
      hitPointBonus: { once: 8, perLevel: 2 },
    });
    expect(result.hitPointsByLevel.map((level) => level.value)).toEqual([
      22, 32, 41, 52, 60,
    ]);
    expect(
      result.hitPointsByLevel.flatMap((level) =>
        level.steps.filter((step) => step.source.hitPointBonus === "once"),
      ),
    ).toHaveLength(1);
  });
  it("keeps initiative and known balances with an explicitly unknown gain", () => {
    const result = calculateCharacter({
      ...input,
      health: { current: 1, temporary: 0 },
      levels: [
        input.levels[0],
        {
          id: "l2",
          classId: "ranger",
          hitPointRoll: "unknown",
          hitPointRollAdjustment: "unknown",
        },
      ],
    });
    expect(result.maxHitPoints).toBeUndefined();
    expect(result.initiativeBonus.value).toBe(2);
    expect(result.bloodied).toBe(false);
  });
  it.each([
    ["unknown", 0],
    [6, "unknown"],
  ] as const)(
    "rejects a d6 roll of seven after a d10 roll of %s and with a d6 adjustment of %s",
    (hitPointRoll, hitPointRollAdjustment) => {
      expect(() =>
        calculateCharacter({
          ...input,
          classes: [...input.classes, { id: "mage", hitDie: 6 }],
          levels: [
            input.levels[0],
            {
              id: "l2",
              classId: "ranger",
              hitPointRoll,
              hitPointRollAdjustment: 0,
            },
            {
              id: "l3",
              classId: "mage",
              hitPointRoll: 7,
              hitPointRollAdjustment,
            },
          ],
        }),
      ).toThrow("Invalid hit point roll");
    },
  );
  it("keeps a full balance when adding the roll before a negative modifier would round", () => {
    const result = calculateCharacter({
      ...input,
      baseAbilities: { ...input.baseAbilities, constitution: 6 },
      levels: [
        input.levels[0],
        {
          id: "l2",
          classId: "ranger",
          hitPointRoll: 3,
          hitPointRollAdjustment: 0,
        },
      ],
      hitPointBonus: { once: Number.MAX_SAFE_INTEGER - 9 },
      health: { current: Number.MAX_SAFE_INTEGER },
    });
    expect(result.maxHitPoints?.value).toBe(Number.MAX_SAFE_INTEGER);
  });
  it("rejects a maximum beyond the safe range even if current HP are unknown", () => {
    expect(() =>
      calculateCharacter({
        ...input,
        hitPointBonus: { once: Number.MAX_SAFE_INTEGER },
      }),
    ).toThrow(RangeError);
  });
  it.each([
    [19, 20],
    [21, 21],
  ])(
    "traces the equipment cap from permanent Constitution %i",
    (constitution, cap) => {
      const result = calculateCharacter({
        ...input,
        baseAbilities: { ...input.baseAbilities, constitution },
        items: [{ id: "shield", definitionId: "ward", equipped: true }],
        itemDefinitions: [{ id: "ward", constitutionBonus: 2 }],
      });
      const { score, permanentScore, effectiveMaximum } =
        result.abilities.constitution;
      expect(score.value).toBe(cap);
      expect(permanentScore.value).toBe(constitution);
      expect(permanentScore.steps).toHaveLength(1);
      expect(effectiveMaximum.steps.at(-1)).toEqual({
        operation: "minimum",
        value: constitution,
        source: { resultId: permanentScore.id },
      });
      expect(score.steps.slice(-2)).toEqual([
        {
          operation: "add",
          value: 2,
          source: { itemId: "shield", definitionId: "ward" },
        },
        {
          operation: "maximum",
          value: cap,
          source: { resultId: effectiveMaximum.id },
        },
      ]);
    },
  );
  it.each([true, false])(
    "preserves the historical minimum with shield equipped %s",
    (equipped) => {
      const result = calculateCharacter({
        ...input,
        baseAbilities: { ...input.baseAbilities, constitution: 8 },
        levels: [
          input.levels[0],
          {
            id: "l2",
            classId: "ranger",
            hitPointRoll: 1,
            hitPointRollAdjustment: 1,
          },
        ],
        items: [{ id: "shield", definitionId: "ward", equipped }],
        itemDefinitions: [{ id: "ward", constitutionBonus: 2 }],
      });
      expect(result.maxHitPoints?.value).toBe(equipped ? 12 : 10);
      expect(result.abilities.constitution.score.value).toBe(equipped ? 10 : 8);
    },
  );
  it.each([
    { current: 43 },
    { current: -1 },
    { temporary: -1 },
    { temporary: 0.5 },
  ])("rejects inconsistent balances %j", (health) => {
    expect(() => calculateCharacter({ ...input, health })).toThrow(RangeError);
  });
});
