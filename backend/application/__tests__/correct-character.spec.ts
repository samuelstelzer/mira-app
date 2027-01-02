import { it, expect } from "vitest";
import { correctDocument } from "../correct-character.ts";
const first = { id: "a", classId: "ranger" };
const next = {
  id: "b",
  classId: "rogue",
  hitPointRoll: 4,
  hitPointRollAdjustment: 0,
};
const selections = { feat: { id: "stable" } };
const document = {
  name: "Nel",
  baseAbilities: {},
  levels: [first, { ...next, selections }],
};
it("keeps decisions on a surviving level", () => {
  expect(
    correctDocument(document, {
      kind: "levels",
      levels: [first, { ...next, hitPointRoll: 5 }],
    }),
  ).toEqual({
    baseAbilities: {},
    levels: [first, { ...next, hitPointRoll: 5, selections }],
  });
});
it.each([
  { levels: [first] },
  { levels: [first, { ...next, id: "other" }] },
  { levels: [first, { ...next, classId: "ranger" }] },
])("does not replace a level or redirect its selections %#", ({ levels }) => {
  expect(correctDocument(document, { kind: "levels", levels })).toBeUndefined();
});

it("rejects moving the source of a later class decision", () => {
  const levels = [
    first,
    ...["b", "c", "d"].map((id) => ({ ...next, id, classId: first.classId })),
  ];
  const saved = {
    ...document,
    levels: levels.map((row, i) => (i === 3 ? { ...row, selections } : row)),
  };
  expect(
    correctDocument(saved, {
      kind: "levels",
      levels: levels.map((row, i) => (i === 1 ? next : row)),
    }),
  ).toBeUndefined();
  expect(correctDocument(saved, { kind: "levels", levels })).toBeDefined();
});

it("keeps an untouched armor choice, clears only an explicit reset and requires a complete calculation", () => {
  const change = { kind: "scores" as const, baseAbilities: { dexterity: 11 } };
  const armorAdjustment = { kind: "total" as const, value: 21 };
  const saved = { ...document, armorAdjustment };
  expect(correctDocument(saved, change)).toMatchObject({ armorAdjustment });
  expect(
    correctDocument(saved, { ...change, armorAdjustment: null }),
  ).not.toHaveProperty("armorAdjustment");
  const partial = { ...document, kind: "partial" };
  expect(
    correctDocument(partial, { ...change, armorAdjustment }),
  ).toBeUndefined();
});
