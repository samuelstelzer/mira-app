import { expect, it } from "vitest";
import { trainingBonus, editTraining, type Training } from "../index.ts";
const skill = {
  id: "skill",
  category: "skill" as const,
  target: "stealth",
  rank: "trained" as const,
  acquired: false,
};
const save = {
  ...skill,
  id: "save",
  category: "save" as const,
  target: "dexterity",
};
const language = {
  category: "language" as const,
  target: "Elvish",
  rank: "trained" as const,
};
const book: Training = {
  entries: [skill, save],
  grants: [{ ...language, source: "Guide" }],
};
it("does not apply skill expertise to a trained save", () => {
  const value = editTraining(
    book,
    { action: "correct", id: "skill", value: { ...skill, rank: "expertise" } },
    "op",
  );
  expect(trainingBonus(value, "skill", "stealth", { dexterity: 3 }, 5)).toBe(9);
  expect(trainingBonus(value, "save", "dexterity", { dexterity: 3 }, 5)).toBe(
    6,
  );
  expect(trainingBonus(book, "skill", "stealth", { dexterity: 3 }, 5)).toBe(6);
  expect(trainingBonus(book, "skill", "stealth", {}, 5)).toBeUndefined();
  expect(
    trainingBonus(book, "skill", "stealth", { dexterity: 3 }),
  ).toBeUndefined();
});
it("keeps gains distinct and an independent grant on removal", () => {
  const gain = editTraining(book, { action: "gain", value: language }, "op");
  expect(gain.entries.at(-1)).toMatchObject({ acquired: true, id: "op" });
  expect(editTraining(gain, { action: "remove", id: "op" }, "next")).toEqual(
    book,
  );
  expect(() =>
    editTraining(
      gain,
      { action: "record", value: { ...language, target: " elvish " } },
      "again",
    ),
  ).toThrow();
  expect(() =>
    editTraining(book, { action: "remove", id: "foreign" }, "next"),
  ).toThrow();
  expect(() =>
    editTraining(
      book,
      { action: "correct", id: "save", value: { ...save, rank: "expertise" } },
      "next",
    ),
  ).toThrow();
});

it.each([20, 21])("retains the last proficiency step at level %i", (level) =>
  expect(
    trainingBonus(book, "save", "dexterity", { dexterity: 3 }, level),
  ).toBe(9),
);
