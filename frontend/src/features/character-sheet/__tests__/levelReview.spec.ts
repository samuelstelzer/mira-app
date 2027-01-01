import { it, expect } from "vitest";
import {
  compareLevels,
  normalizeChoices,
  changedIncrease,
  changedSpecialization,
} from "@/features/character-sheet/application/levels";
import { restoreCorrection } from "@/features/character-sheet/application/correction";

const first = { id: "a", classId: "one", roll: "", adjustment: "" };
const next = { id: "b", classId: "two", roll: "3", adjustment: "0" };
const extra = { id: "c", classId: "two", roll: "5", adjustment: "0" };
const original = [first, next];
it("keeps explicit removals of already saved choices", () => {
  const prior = [
    { ...first, specialization: { levelId: "a", subclass: "warden" } },
    { ...next, increaseId: "x", increases: { wisdom: 2 } },
  ];
  const rows = normalizeChoices(
    [
      { ...first, specialization: { levelId: "a" } },
      { ...next, increaseId: "x", increases: {} },
    ],
    prior,
  );
  expect(changedIncrease(rows, prior)).toEqual({ levelId: "b", values: {} });
  expect(changedSpecialization(rows, prior)).toEqual({ levelId: "a" });
});
const edited = [first, { ...next, roll: "4" }];
it("compares changed levels and retains an independent adjustment and a later level", () => {
  const current = [first, { ...next, roll: "2", adjustment: "1" }, extra];
  const result = compareLevels(original, current, edited);
  expect(result.rows).toEqual([
    first,
    { ...next, roll: "4", adjustment: "1" },
    extra,
  ]);
  expect(result.changes).toEqual([
    { number: 2, original: next, current: current[1], input: edited[1] },
    { number: 3, current: extra },
  ]);
});
it("refuses to relocate an existing choice or a new level after a concurrent addition", () => {
  expect(compareLevels(original, [next, first], edited).rows).toBeUndefined();
  expect(
    compareLevels(
      original,
      [...original, extra],
      [...original, { ...extra, id: "d" }],
    ).rows,
  ).toBeUndefined();
  expect(compareLevels(original, original, [...original, extra]).rows).toEqual([
    ...original,
    extra,
  ]);
});
it("restores the original levels separately from the changed roll", () => {
  const draft = {
    kind: "levels",
    originalLevels: original,
    levels: edited,
    original: {},
    fields: {},
    basis: "a".repeat(64),
  };
  expect(restoreCorrection(JSON.stringify(draft))).toMatchObject(draft);
  expect(() =>
    restoreCorrection(JSON.stringify({ ...draft, originalLevels: [null] })),
  ).toThrow();
});

it.each([true, false])(
  "retains the input method and amount together (fixed %s)",
  (fixed) => {
    const before = [first, { ...next, fixed }];
    const saved = [
      first,
      { ...next, fixed: !fixed, roll: "5", adjustment: "1" },
    ];
    const input = [first, { ...next, fixed, roll: "6" }];
    expect(compareLevels(before, saved, input).rows?.[1]).toEqual({
      ...next,
      fixed,
      roll: "6",
      adjustment: "1",
    });
  },
);

it("does not retarget a removal to a replacement acquisition with the same amounts", () => {
  const feat = { ...next, increaseId: "x", increases: { constitution: 2 } };
  const replacement = { ...feat, increaseId: "y" };
  expect(
    compareLevels(
      [first, feat],
      [first, replacement],
      [first, { ...feat, increases: {} }],
    ).rows,
  ).toBeUndefined();
  expect(
    compareLevels(
      [first, feat],
      [first, replacement],
      [first, { ...feat, roll: "6" }],
    ).rows?.[1],
  ).toEqual({ ...replacement, roll: "6" });
});
