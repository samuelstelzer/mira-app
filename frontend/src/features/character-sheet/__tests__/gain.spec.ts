import { it, expect } from "vitest";
import { ranger, rogue } from "@/features/character-sheet/__stories__/ranger";
import { levelView } from "@/features/character-sheet/application/levels";
it("previews the first rogue level from the last four ranger levels", () => {
  const view = levelView(undefined, ranger, rogue);
  expect(view.summary?.hp).toBe(36);
  expect(view.preview).toMatchObject({ total: 5, hp: 42, proficiency: 3 });
  expect(view.adjustment).toBe(0);
  expect(
    levelView(undefined, ranger, { ...rogue, roll: "47" }).preview,
  ).toBeUndefined();
});
it("corrects a roll in place and preserves the level identity", () => {
  const sheet = {
    ...ranger,
    input: {
      ...ranger.input,
      levels: [
        ranger.input.levels[0],
        ...ranger.input.levels.slice(1).map((l) => ({
          id: l.id,
          classId: l.classId,
          hitPointRoll: l.hitPointRoll ?? ("unknown" as const),
          hitPointRollAdjustment: 0,
        })),
        {
          id: rogue.id,
          classId: rogue.classId,
          hitPointRoll: 4,
          hitPointRollAdjustment: 0,
        },
      ] as const,
    },
  };
  const { saved } = levelView(undefined, sheet);
  const view = levelView(
    saved.map((row) => (row.id === rogue.id ? { ...row, roll: "5" } : row)),
    sheet,
  );
  expect(view.preview).toMatchObject({ total: 5, hp: 43 });
});

it("also calculates known maximum HP when the same character was entered as a partial sheet", () => {
  const sheet = {
    kind: "partial" as const,
    initiative: "dexterity" as const,
    name: "Nel",
    edition: "2024",
    baseAbilities: { constitution: 14 },
    gainRule: {
      id: "hp",
      ability: "constitution" as const,
      gainMinimum: 1,
      firstLevel: "hitDieMaximum" as const,
    },
    classOptions: ranger.classOptions,
    levels: [...ranger.input.levels],
  };
  const view = levelView(undefined, sheet, rogue);
  expect(view.summary?.hp).toBe(36);
  expect(view.preview?.hp).toBe(42);
  const after = {
    ...sheet,
    levels: [
      ...sheet.levels,
      {
        id: rogue.id,
        classId: rogue.classId,
        hitPointRoll: 4,
        hitPointRollAdjustment: 0,
      },
    ],
  };
  const { saved } = levelView(undefined, after);
  expect(
    levelView(
      saved.map((row) => (row.id === rogue.id ? { ...row, roll: "5" } : row)),
      after,
    ).preview?.hp,
  ).toBe(43);
  expect(
    levelView(undefined, { ...sheet, baseAbilities: {} }, rogue).summary?.hp,
  ).toBeUndefined();
});

it("keeps a fixed amount distinct from a roll and rejects a missing fixed amount", () => {
  const fixed = { ...rogue, fixed: true, roll: "5" };
  expect(levelView(undefined, ranger, fixed).preview).toMatchObject({
    hp: 43,
    fixed: [{ level: 5, amount: 5 }],
  });
  const first = levelView(undefined, ranger).saved[0];
  if (!first) throw Error("missing starting level");
  expect(levelView([first, { ...fixed, roll: "" }]).preview).toBeUndefined();
});
