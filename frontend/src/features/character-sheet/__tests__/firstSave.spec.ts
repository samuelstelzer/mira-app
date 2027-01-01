import { it, expect, describe } from "vitest";
import { firstSave } from "@/features/character-sheet/application/firstSave";
describe("firstSave", () => {
  const draft = { name: "Nera", rules: true, dexterity: "16", strength: "" };
  it("keeps the explicit selection and omits blanks", () => {
    expect(firstSave(draft)).toEqual({
      name: "Nera",
      baseAbilities: { dexterity: 16 },
      ruleSet: "core:rule-set:standard:2024",
      version: "C",
    });
  });
  it.each([
    { name: " " },
    { rules: false },
    { dexterity: "-1" },
    { dexterity: "0" },
    { dexterity: "1.2" },
    { dexterity: "1e2" },
    { dexterity: "9007199254740992" },
  ])("blocks invalid input %j", (fields) => {
    expect(firstSave({ ...draft, ...fields })).toBeUndefined();
  });
});

it("keeps the original level identities and both unanswered gain inputs", () => {
  const levels = [
    { id: "1", classId: "paths:class:paladin:2024", roll: "", adjustment: "" },
    { id: "2", classId: "paths:class:warlock:2024", roll: "", adjustment: "" },
  ];
  const input = { name: "Nel", rules: true, dexterity: "16", levels };
  expect(firstSave(input)?.levels).toEqual([
    { id: "1", classId: levels[0]?.classId },
    {
      id: "2",
      classId: levels[1]?.classId,
      hitPointRoll: "unknown",
      hitPointRollAdjustment: "unknown",
    },
  ]);
  expect(
    firstSave({
      ...input,
      levels: levels.map((row, i) => (i ? { ...row, roll: "9" } : row)),
    }),
  ).toBeUndefined();
});
