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

it("submits a known maximum and an extra language without inventing their origins", () => {
  const draft = {
    name: "Nera",
    rules: true,
    recordedMaximum: "97",
    language: " Gnomisch ",
  };
  expect(firstSave(draft)).toEqual({
    name: "Nera",
    baseAbilities: {},
    ruleSet: "core:rule-set:standard:2024",
    version: "C",
    recordedMaximum: 97,
    language: "Gnomisch",
  });
  for (const recordedMaximum of ["0", "-1", "1.5", "9e1", "9007199254740992"])
    expect(firstSave({ ...draft, recordedMaximum })).toBeUndefined();
  expect(firstSave({ ...draft, language: "x".repeat(121) })).toBeUndefined();
});

import { buildPartialSheet } from "@/features/character-sheet/application/buildPartialSheet";
it("keeps a granted language visible when its individual entry is removed", () => {
  const language = {
    category: "language" as const,
    rank: "trained" as const,
    target: "Gnomisch",
  };
  const sheet = {
    kind: "partial" as const,
    name: "Nera",
    edition: "2024",
    baseAbilities: {},
    initiative: "dexterity" as const,
  };
  const grants = [{ ...language, source: "Guide" }];
  const own = { ...language, id: "individual", acquired: false };
  expect(
    buildPartialSheet({ ...sheet, training: { entries: [own], grants } })
      .languages,
  ).toEqual([
    { target: language.target },
    { target: language.target, source: "Guide" },
  ]);
  expect(
    buildPartialSheet({ ...sheet, training: { entries: [], grants } })
      .languages,
  ).toEqual([{ target: language.target, source: "Guide" }]);
});
it.each(["A\u0000B", "\ud800", "\udfff"])(
  "blocks invalid paper text %#",
  (language) => {
    expect(firstSave({ name: "Nel", rules: true, language })).toBeUndefined();
  },
);

it("explains the missing score for the next armor formula only", () => {
  const view = buildPartialSheet({
    kind: "partial",
    name: "Fen",
    baseAbilities: { dexterity: 12 },
    edition: "2024",
    initiative: "dexterity",
    inventory: ["cloak", "shield"].map((id) => ({
      id,
      quantity: 1,
      equipmentBasis: "basis",
      definitionId: id,
    })),
    equipment: {
      items: ["cloak", "shield"].map((id) => ({
        id,
        definitionId: id,
        equipped: false,
      })),
      itemDefinitions: [
        {
          id: "cloak",
          armorClass: { base: 14, modifiers: [{ ability: "wisdom" }] },
        },
        { id: "shield", armorClassBonus: 2 },
      ],
      rules: {
        abilityScoreMaximum: { id: "max", default: 20 },
        armorClass: {
          id: "ac",
          unarmored: { base: 10, modifiers: [{ ability: "dexterity" }] },
        },
      },
    },
  });
  expect(view.armorClass).toBe(11);
  expect(view.inventory.map((row) => row.missing)).toEqual([
    "armor",
    undefined,
  ]);
});
