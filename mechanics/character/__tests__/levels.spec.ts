import { rangerSpecialization } from "../index.ts";
import { it, expect } from "vitest";
import {
  partialHitPoints,
  gainLevel,
  summarizeLevels,
  standardClasses,
} from "../index.ts";
const paladin = "paths:class:paladin:2024";
const warlock = "paths:class:warlock:2024";
const row = (i: number) => ({
  id: String(i),
  classId: i < 8 ? paladin : warlock,
  ...(i
    ? {
        hitPointRoll: "unknown" as const,
        hitPointRollAdjustment: "unknown" as const,
      }
    : {}),
});
const rows = Array.from({ length: 12 }, (_, i) => row(i));
it("counts each reached class grant once without guessing unknown gains", () => {
  const summary = summarizeLevels(rows, standardClasses);
  expect(summary).toMatchObject({
    total: 12,
    proficiency: 4,
    classes: [
      { id: paladin, count: 8, die: 10 },
      { id: warlock, count: 4, die: 8 },
    ],
    unknown: 11,
  });
  expect(
    summary.grants.filter((g) => g.classId === paladin && g.level === 5),
  ).toHaveLength(1);
  expect(
    summary.grants.filter((g) => g.classId === warlock && g.level === 5),
  ).toHaveLength(0);
});
it.each([1, 4, 5, 8, 9, 12, 13, 16, 17, 20, 21])(
  "uses total level %i for proficiency",
  (n) => {
    const history = Array.from({ length: n }, (_, i) => ({
      ...row(i),
      id: String(i),
    }));
    expect(summarizeLevels(history, standardClasses).proficiency).toBe(
      n < 5 ? 2 : n < 9 ? 3 : n < 13 ? 4 : n < 17 ? 5 : 6,
    );
  },
);
it("checks each class and every known die even after a gap", () => {
  expect(() => summarizeLevels(rows, [])).toThrow();
  expect(() =>
    summarizeLevels(
      [...rows, { ...row(10), id: "bad", hitPointRoll: 9 }],
      standardClasses,
    ),
  ).toThrow();
  expect(() =>
    summarizeLevels([row(0), { id: "bad", classId: warlock }], standardClasses),
  ).toThrow();
  expect(() => summarizeLevels([...rows, row(1)], standardClasses)).toThrow();
});

it("rolls the first level of a second class normally", () => {
  const gain = {
    id: "new",
    classId: "paths:class:rogue:2024",
    hitPointRoll: 4,
  };
  expect(gainLevel(gain, standardClasses, 14, 1)).toEqual({
    ...gain,
    hitPointRollAdjustment: 0,
  });
  expect(
    gainLevel({ ...gain, hitPointRoll: 1 }, standardClasses, 8, 1)
      ?.hitPointRollAdjustment,
  ).toBe(1);
});
it.each([0, 47, 1.5, NaN])(
  "rejects a gain with a roll of %s",
  (hitPointRoll) => {
    expect(
      gainLevel(
        { id: "next", classId: paladin, hitPointRoll },
        standardClasses,
        14,
        1,
      ),
    ).toBeUndefined();
  },
);

it("retains a historical minimum after a permanent Constitution change", () => {
  const first = { id: "start", classId: paladin };
  const next = gainLevel(
    { id: "next", classId: paladin, hitPointRoll: 1 },
    standardClasses,
    8,
    1,
  );
  if (!next) throw Error("missing gain");
  const rule = {
    id: "hp",
    ability: "constitution" as const,
    firstLevel: "hitDieMaximum" as const,
    gainMinimum: 1,
  };
  expect(next.hitPointRollAdjustment).toBe(1);
  expect(
    [8, 10].map((score) =>
      partialHitPoints([first, next], standardClasses, rule, score),
    ),
  ).toEqual([10, 12]);
  expect(() =>
    summarizeLevels([{ ...first, hitPointMethod: "fixed" }], standardClasses),
  ).toThrow();
  expect(() =>
    summarizeLevels(
      [first, { ...next, hitPointMethod: "fixed", hitPointRoll: "unknown" }],
      standardClasses,
    ),
  ).toThrow();
});

it("keeps the ranger and subclass techniques separate, even for an identically named reaction", () => {
  const levels = Array.from({ length: 3 }, (_, i) => ({
    id: String(i),
    classId: "core:class:ranger:2024",
  }));
  const grant = {
    levelId: "2",
    subclass: "warden",
    classTechnique: "trail",
    technique: "ward",
  };
  expect(rangerSpecialization(levels, grant)).toMatchObject({
    reaction: "ward",
    language: "Sylvan",
  });
  expect(
    rangerSpecialization(levels, { ...grant, subclass: "mirror" }),
  ).toBeUndefined();
  expect(
    rangerSpecialization(levels, {
      ...grant,
      subclass: "mirror",
      technique: undefined,
    }),
  ).toMatchObject({ pending: true });
  const scout = rangerSpecialization(levels, {
    ...grant,
    subclass: "scout",
    technique: undefined,
  });
  expect(scout?.classTechnique).toBe("trail");
  expect(scout?.reaction).toBeUndefined();
  expect(scout?.language).toBeUndefined();
  expect(
    rangerSpecialization(levels, { ...grant, levelId: "1" }),
  ).toBeUndefined();
});
