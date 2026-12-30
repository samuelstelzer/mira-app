import { describe, expect, it } from "vitest";
import { calculateCharacter, previewSpell } from "../index.ts";
import { reference } from "./reference.ts";

const progression = [1, 5, 9, 13, 17].map((levelFrom, index) => ({
  levelFrom,
  value: index + 2,
}));
const spell = {
  spellId: "light",
  rank: 1,
  prepared: true,
  statistic: "attack",
  levelFrom: 1,
  rankMaximum: 9,
} as const;
const learned = {
  ...spell,
  source: { type: "class", classId: "ranger", grantKey: "dawn" },
  ability: "wisdom",
} as const;
const gift = {
  ...spell,
  source: { type: "feat", acquisitionId: "choice", grantKey: "dawn" },
  ability: "charisma",
  levelFrom: 4,
  rankMaximum: 4,
} as const;
const casting = {
  proficiency: { id: "prof", progression },
  slots: {
    classId: "ranger",
    spellSlots: [
      { levelFrom: 2, value: { 1: 2 } },
      { levelFrom: 5, value: { 2: 1 } },
    ],
  },
  grants: [learned, gift],
};
const input = { ...reference(), casting };
describe("previewSpell", () => {
  const grants = [
    {
      ...gift,
      slotAlternative: true,
      rankDice: { base: 2, perRank: 2, sides: 8, bonus: 2 },
    },
    { ...learned, rankDice: { base: 2, perRank: 2, sides: 8, bonus: 2 } },
  ];
  const [talent, school] = calculateCharacter({
    ...input,
    casting: { ...casting, grants },
  }).spellGrants;
  if (!talent || !school) throw Error();
  it.each([
    [1, 2],
    [2, 4],
    [3, 6],
    [4, 8],
  ])("scales rank %i without changing the grant", (rank, dice) => {
    const frozen = structuredClone(talent);
    expect(previewSpell(talent, rank, "free")).toEqual({
      rank,
      cost: "free",
      dice,
      sides: 8,
      bonus: 2,
    });
    expect(talent).toEqual(frozen);
  });
  it("distinguishes a missing slot, a legal alternative and a source restriction", () => {
    expect(previewSpell(talent, 2, "slot")).toMatchObject({
      rank: 2,
      cost: "slot",
      dice: 4,
    });
    expect(previewSpell(talent, 3, "slot")).toMatchObject({
      rank: 3,
      reason: "noCapacity",
      dice: 6,
    });
    expect(previewSpell(talent, 5, "slot")).toMatchObject({
      rank: 5,
      reason: "rankForbidden",
      dice: 10,
    });
    expect(previewSpell(talent, 5, "free")).toMatchObject({
      reason: "rankForbidden",
    });
    expect(previewSpell(school, 5, "slot")).toMatchObject({
      reason: "noCapacity",
    });
    expect(() => previewSpell(school, 2, "free")).toThrow();
    expect(talent.available).toBe(true);
  });
  it.each([0, 1.5, 10])("rejects illegal rank %s", (rank) =>
    expect(() => previewSpell(talent, rank, "free")).toThrow(),
  );
  it("keeps the minimum rank, selected cost and source conditions separate", () => {
    const [restricted] = calculateCharacter({
      ...input,
      casting: {
        ...casting,
        grants: [
          {
            ...gift,
            levelFrom: 8,
            rank: 2,
            rankDice: { base: 2, perRank: 2, sides: 8, bonus: 2 },
          },
        ],
      },
    }).spellGrants;
    if (!restricted) throw Error();
    expect(() => previewSpell(restricted, 1, "free")).toThrow();
    expect(() => previewSpell(restricted, 2, "slot")).toThrow();
    expect(previewSpell(restricted, 3, "free")).toMatchObject({
      dice: 4,
      reason: "levelRequired",
    });
  });
});
describe("spell grants", () => {
  it.each(["attack", "save"] as const)(
    "checks the ability total before using the %s modifier",
    (statistic) => {
      function score(wisdom: number) {
        return calculateCharacter({
          ...input,
          baseAbilities: { ...input.baseAbilities, wisdom },
          background: {
            ...input.background,
            abilityScoreIncrease: { wisdom: 2 },
          },
          casting: { ...casting, grants: [{ ...learned, statistic }] },
        }).spellGrants[0]?.score?.value;
      }
      expect(score(Number.MAX_SAFE_INTEGER - 3)).toBe(
        statistic === "attack" ? 4503599627370493 : 4503599627370501,
      );
      expect(() => score(Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
    },
  );
  it.each(["attack", "save"] as const)(
    "rejects an unsafe %s result but preserves the safe boundary",
    (statistic) => {
      function score(value: number) {
        return calculateCharacter({
          ...input,
          casting: {
            ...casting,
            grants: [{ ...learned, statistic }],
            proficiency: { id: "prof", progression: [{ levelFrom: 1, value }] },
          },
        }).spellGrants[0]?.score?.value;
      }
      expect(() => score(Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
      expect(
        score(Number.MAX_SAFE_INTEGER - (statistic === "save" ? 10 : 2)),
      ).toBe(Number.MAX_SAFE_INTEGER);
    },
  );
  it("never borrows slots from an unrelated class", () => {
    expect(() =>
      calculateCharacter({
        ...input,
        casting: {
          ...casting,
          grants: [
            { ...learned, source: { ...learned.source, classId: "other" } },
          ],
        },
      }),
    ).toThrow();
  });
  it.each([0, undefined])(
    "does not infer slot or free availability for rank %s",
    (rank) => {
      const result = calculateCharacter({
        ...input,
        casting: { ...casting, grants: [{ ...gift, rank }] },
      }).spellGrants[0];
      expect(result?.available).toBeUndefined();
      expect(result?.score?.value).toBe(2);
    },
  );
  it("uses each source and the actual modifier with proficiency, without mutating the inputs", () => {
    const before = structuredClone(input);
    const result = calculateCharacter(input).spellGrants;
    expect(result).toMatchObject([
      {
        source: learned.source,
        available: true,
        statistic: "attack",
        score: { value: 5 },
        slots: { 2: 1 },
      },
      {
        source: gift.source,
        available: true,
        statistic: "attack",
        score: { value: 2 },
        usesPerLongRest: 1,
      },
    ]);
    expect(result[0]?.slots).not.toHaveProperty("1");
    expect(
      calculateCharacter({
        ...input,
        casting: { ...casting, grants: [{ ...learned, statistic: "save" }] },
      }).spellGrants[0]?.score?.value,
    ).toBe(13);
    expect(calculateCharacter(input).spellGrants).toEqual(result);
    expect(input).toEqual(before);
  });
  it.each([
    [1, 4],
    [4, 4],
    [5, 5],
    [8, 5],
    [9, 6],
    [12, 6],
    [13, 7],
    [16, 7],
    [17, 8],
    [21, 8],
  ])("uses the last reached proficiency row at level %i", (count, expected) => {
    const [first] = input.levels;
    const levels = [
      first,
      ...Array.from({ length: count - 1 }, (_, i) => ({
        id: String(i),
        classId: "ranger",
        hitPointRoll: 5,
        hitPointRollAdjustment: 0,
      })),
    ] as const;
    const r = calculateCharacter({
      ...input,
      levels,
      baseAbilities: { ...input.baseAbilities, wisdom: 14 },
      casting: { ...casting, grants: [learned] },
    });
    expect(r.spellGrants[0]?.score?.value).toBe(expected);
  });
  it.each([
    [{ ...learned, prepared: false }, "notPrepared"],
    [{ ...learned, rank: 3 }, "noCapacity"],
    [{ ...gift, levelFrom: 6 }, "levelRequired"],
    [{ ...gift, rank: 5 }, "rankForbidden"],
  ] as const)("explains blocked source %j", (grant, reason) => {
    expect(
      calculateCharacter({ ...input, casting: { ...casting, grants: [grant] } })
        .spellGrants[0],
    ).toMatchObject({ available: false, reason });
  });
  it.each([[], [2], [1, 1], [1, 5, 4]].map((levels) => ({ levels })))(
    "rejects malformed progression %j",
    ({ levels }) => {
      expect(() =>
        calculateCharacter({
          ...input,
          casting: {
            ...casting,
            proficiency: {
              id: "bad",
              progression: levels.map((levelFrom) => ({ levelFrom, value: 3 })),
            },
          },
        }),
      ).toThrow();
    },
  );
});
