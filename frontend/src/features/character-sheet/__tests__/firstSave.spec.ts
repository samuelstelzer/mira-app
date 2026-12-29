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
