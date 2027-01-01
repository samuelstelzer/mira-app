import { it, expect } from "vitest";
import { ranger, rogue } from "@/features/character-sheet/__stories__/ranger";
import {
  previewScores,
  scoreDraft,
} from "@/features/character-sheet/application/correction";
import {
  levelView,
  validLevelChoices,
} from "@/features/character-sheet/application/levels";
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

it("leaves an unknown earlier score unverified and keeps partial contributions separate", () => {
  const sheet = {
    kind: "partial" as const,
    initiative: "dexterity" as const,
    name: "Nel",
    edition: "2024",
    baseAbilities: {},
    classOptions: ranger.classOptions,
    levels: [...ranger.input.levels],
  };
  const rows = levelView(undefined, sheet).saved.map((row, i) =>
    i === 3 ? { ...row, increases: { constitution: 2 } } : row,
  );
  expect(levelView(rows, sheet).increase?.issue).toBe("unverified");
  expect(
    levelView(rows, { ...sheet, baseAbilities: { constitution: 20 } }).preview,
  ).toBeUndefined();
});

it("checks existing increases again before previewing a base correction", () => {
  const sheet = {
    kind: "partial" as const,
    initiative: "dexterity" as const,
    name: "Nel",
    edition: "2024",
    baseAbilities: { constitution: 18 },
    classOptions: ranger.classOptions,
    levels: ranger.input.levels.map((row, i) => ({
      ...row,
      feat:
        i === 3
          ? {
              id: "feat",
              featId: "core:feat:ability-score-improvement:2024",
              abilityScoreIncrease: { constitution: 2 },
            }
          : undefined,
    })),
  };
  expect(previewScores(sheet, scoreDraft(sheet))?.totals.constitution).toBe(20);
  expect(previewScores(sheet, { constitution: "19" })).toBeUndefined();
});
it("blocks the draft when an unsaved increase would move to another source", () => {
  const rows = levelView(undefined, ranger).saved.map((row, i) =>
    i === 3
      ? { ...row, classId: rogue.classId, increases: { constitution: 2 } }
      : row,
  );
  expect(levelView(rows, ranger).displaced).toBe(true);
  expect(levelView(rows, ranger).preview).toBeUndefined();
});

it("retains a partial increase with an unknown starting score but rejects a known excess", () => {
  const sheet = {
    kind: "partial" as const,
    initiative: "dexterity" as const,
    edition: "2024",
    name: "Nia",
    baseAbilities: {},
    levels: ranger.input.levels.map((row, i) =>
      i === 3
        ? {
            ...row,
            feat: {
              id: "choice",
              featId: "core:feat:ability-score-improvement:2024",
              abilityScoreIncrease: { constitution: 2 },
            },
          }
        : row,
    ),
  };
  expect(validLevelChoices(sheet)).toBe(true);
  expect(
    validLevelChoices({ ...sheet, baseAbilities: { constitution: 20 } }),
  ).toBe(false);
});

it.each(["2014", "2024"] as const)(
  "uses the saved %s origin without editable options in the read, choice and score checks",
  (creationRules) => {
    const [first, ...rest] = ranger.input.levels;
    const bonus = { dexterity: 2 };
    const sheet = {
      ...ranger,
      input: {
        ...ranger.input,
        creationRules,
        species: {
          ...ranger.input.species,
          abilityScoreIncrease: creationRules === "2014" ? bonus : undefined,
        },
        background: {
          ...ranger.input.background,
          abilityScoreIncrease: creationRules === "2024" ? bonus : {},
        },
        baseAbilities: { ...ranger.input.baseAbilities, dexterity: 16 },
        levels: [
          first,
          ...rest.map((row, i) =>
            i === 2
              ? {
                  ...row,
                  feat: {
                    id: "choice",
                    featId: "core:feat:ability-score-improvement:2024",
                    abilityScoreIncrease: bonus,
                  },
                }
              : row,
          ),
        ] as const,
      },
    };
    expect(validLevelChoices(sheet)).toBe(true);
    const over = {
      ...sheet,
      input: {
        ...sheet.input,
        baseAbilities: { ...sheet.input.baseAbilities, dexterity: 18 },
      },
    };
    expect(validLevelChoices(over)).toBe(false);
    expect(levelView(undefined, over).increase?.issue).toBe("limit");
    expect(levelView(undefined, sheet).increase?.before.dexterity).toBe(18);
    expect(
      previewScores(sheet, { ...scoreDraft(sheet), dexterity: "18" }),
    ).toBeUndefined();
  },
);
