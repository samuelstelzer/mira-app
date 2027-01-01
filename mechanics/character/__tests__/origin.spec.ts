import { it, expect } from "vitest";
import { assessLevelIncrease, assessOrigin, checkIncrease } from "../index.ts";
const ids = [
  "core:species:half-elf:2014",
  "core:species:swiftling:2024",
  "core:background:guide:2024",
  "origin:background:scout:2014",
  "origin:feat:watchful:2024",
] as const;
const options = [
  {
    id: "core:species:half-elf:2014",
    type: "species",
    edition: "2014",
    speedFeet: 30,
    darkvision: true,
  },
  {
    id: "core:species:swiftling:2024",
    type: "species",
    edition: "2024",
    speedFeet: 25,
    darkvision: false,
  },
  { id: "core:background:guide:2024", type: "background", edition: "2024" },
  { id: "origin:background:scout:2014", type: "background", edition: "2014" },
  { id: "origin:feat:watchful:2024", type: "feat", edition: "2024" },
] as const;
const guide = {
  creationRules: "2024" as const,
  speciesId: ids[0],
  backgroundId: ids[2],
  increases: { dexterity: 2, wisdom: 1 },
};
const base = { dexterity: 13, wisdom: 13 };
it("retains darkvision but uses only Guide for modern creation", () => {
  expect(assessOrigin(options, guide, base)).toMatchObject({
    darkvision: true,
    source: "background",
    issue: undefined,
    offerFeat: false,
  });
  expect(
    assessOrigin(options, { ...guide, creationRules: "2014" }, base).issue,
  ).toBe("backgroundEdition");
  expect(assessOrigin(options.slice(1), guide, base).issue).toBe("missing");
  expect(
    assessOrigin(
      options,
      { ...guide, speciesId: ids[1], creationRules: "2014" },
      base,
    ).issue,
  ).toBe("speciesEdition");
});
it("supplements an older background exactly once and leaves unanswered choices open", () => {
  const old = { ...guide, backgroundId: ids[3] };
  expect(assessOrigin(options, old, base)).toMatchObject({
    offerFeat: true,
    issue: undefined,
  });
  expect(assessOrigin(options, { ...old, increases: {} }, base).issue).toBe(
    "open",
  );
  expect(
    assessOrigin(options, { ...old, featId: ids[4] }, base).issue,
  ).toBeUndefined();
  expect(assessOrigin(options, { ...guide, featId: ids[4] }, base).issue).toBe(
    "feat",
  );
  expect(
    assessOrigin(
      options,
      {
        ...old,
        creationRules: "2014",
        increases: { charisma: 2, wisdom: 1, dexterity: 1 },
      },
      { ...base, charisma: 8 },
    ),
  ).toMatchObject({ offerFeat: false, source: "species", issue: undefined });
});
it("checks distributions and permanent values before equipment", () => {
  const rule = {
    abilities: ["dexterity", "wisdom"] as const,
    allowedDistributions: [[2], [1, 1]],
    maximum: 20,
  };
  expect(
    checkIncrease(rule, { dexterity: 2 }, { dexterity: 18 }),
  ).toBeUndefined();
  expect(checkIncrease(rule, { dexterity: 2 }, { dexterity: 20 })).toBe(
    "limit",
  );
  expect(checkIncrease(rule, { dexterity: 2, wisdom: 1 }, base)).toBe(
    "distribution",
  );
  expect(checkIncrease(rule, { dexterity: 2 }, {})).toBe("unverified");
  expect(checkIncrease(rule, { strength: 2 }, base)).toBe("ability");
});

it("checks a ranger increase against permanent earlier contributions only", () => {
  const levels = Array.from({ length: 4 }, (_, i) => ({
    id: String(i),
    classId: "core:class:ranger:2024",
  }));
  const check = (
    before: number | undefined,
    increase: Partial<
      Record<"constitution" | "dexterity" | "strength", number>
    >,
  ) => assessLevelIncrease(levels, { constitution: before }, increase);
  expect(check(18, {}).issue).toBe("open");
  expect(check(18, { constitution: 2 }).issue).toBeUndefined();
  expect(check(20, { constitution: 2 })).toMatchObject({
    issue: "limit",
    limitKey: "constitution",
  });
  expect(check(undefined, { constitution: 2 }).issue).toBe("unverified");
  expect(check(18, { constitution: 2, dexterity: 1 }).issue).toBe(
    "distribution",
  );
  expect(check(18, { strength: 2 }).issue).toBe("ability");
  expect(
    assessLevelIncrease(
      levels.slice(1),
      { constitution: 18 },
      { constitution: 2 },
    ).issue,
  ).toBe("source");
});
