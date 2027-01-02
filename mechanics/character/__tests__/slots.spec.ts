import { describe, it, expect } from "vitest";
import {
  initialSlotBalances,
  calculateCharacter,
  type CharacterInput,
} from "../index.ts";
import { reference } from "./reference.ts";

const shared = [
  { levelFrom: 3, value: { 1: 4, 2: 2 } },
  { levelFrom: 2, value: { 1: 3 } },
] as const;
const ranger = {
  classId: "ranger",
  sourceId: "ranger",
  levelFrom: 1,
  mechanic: "spellcasting",
  spellSlots: [{ levelFrom: 3, value: { 1: 3 } }],
  casterLevelContribution: { divisor: 2, rounding: "up" },
} as const;
const wizard = {
  ...ranger,
  classId: "wizard",
  sourceId: "wizard",
  casterLevelContribution: { divisor: 1, rounding: "down" },
} as const;
const pact = {
  classId: "warlock",
  sourceId: "warlock",
  levelFrom: 1,
  mechanic: "pactMagic",
  spellSlots: [{ levelFrom: 1, value: { 2: 1 } }],
} as const;
function example(): CharacterInput {
  const base = reference();
  const [first, second, third, fourth, fifth] = base.levels;
  if (!second || !third || !fourth || !fifth) throw Error();
  return {
    ...base,
    classes: [
      ...base.classes,
      { id: "wizard", hitDie: 6 },
      { id: "warlock", hitDie: 8 },
    ],
    levels: [
      { ...first, classId: "wizard" },
      second,
      third,
      fourth,
      { ...fifth, classId: "warlock" },
    ],
    casting: [wizard, ranger, pact],
    rules: { ...base.rules, multiclassSpellSlots: shared },
  };
}
describe("initialSlotBalances", () => {
  it("fills only known capacities on creation, including the independent pact", () => {
    const input = example();
    expect(initialSlotBalances(input)).toEqual([
      { rank: 1, remaining: 4 },
      { rank: 2, remaining: 2 },
      { rank: 2, remaining: 1, pactSourceId: "warlock" },
    ]);
    expect(initialSlotBalances({ ...input, rules: {} })).toEqual([
      { rank: 2, remaining: 1, pactSourceId: "warlock" },
    ]);
  });
});
describe("calculateCharacter spell slots", () => {
  it("uses the 2014 ranger contribution before summing and replaces the shared table", () => {
    const base = example();
    const old = {
      ...ranger,
      casterLevelContribution: { divisor: 2, rounding: "down" },
    } as const;
    const input = { ...base, casting: [wizard, old] };
    expect(calculateCharacter(input).spellSlots[0]?.ranks).toEqual([
      { rank: 1, maximum: 3 },
    ]);
    expect(
      calculateCharacter({
        ...input,
        rules: {
          ...base.rules,
          multiclassSpellSlots: [{ levelFrom: 2, value: { 3: 1 } }],
        },
      }).spellSlots[0]?.ranks,
    ).toEqual([{ rank: 3, maximum: 1 }]);
  });
  it("counts the parent once and keeps the subclass as source", () => {
    const input = {
      ...example(),
      casting: [wizard, ranger, { ...ranger, sourceId: "moon" }],
    };
    expect(calculateCharacter(input).spellSlots).toEqual([
      {
        pool: "shared",
        sources: ["wizard", "moon"],
        ranks: [
          { rank: 1, maximum: 4 },
          { rank: 2, maximum: 2 },
        ],
      },
    ]);
  });
  it("uses a single class at its actual level and replaces all earlier ranks", () => {
    const input = {
      ...example(),
      casting: [
        { ...wizard, levelFrom: 2 },
        {
          ...ranger,
          spellSlots: [
            { levelFrom: 1, value: { 1: 2 } },
            { levelFrom: 3, value: { 2: 1, 3: 0 } },
          ],
        },
      ],
    };
    expect(calculateCharacter(input).spellSlots).toEqual([
      { pool: "shared", sources: ["ranger"], ranks: [{ rank: 2, maximum: 1 }] },
    ]);
  });
  it("ignores an isolated spell without a casting grant", () => {
    const input = {
      ...reference(),
      items: [
        { id: "wand", definitionId: "wand", equipped: true, spells: ["light"] },
      ],
      itemDefinitions: [{ id: "wand" }],
    };
    expect(calculateCharacter(input).spellSlots).toEqual([]);
  });
  it("retains a pact when the selected shared table is missing", () => {
    expect(
      calculateCharacter({
        ...example(),
        rules: reference().rules,
      }).spellSlots.map((s) => s.ranks),
    ).toEqual([null, [{ rank: 2, maximum: 1 }]]);
  });
  describe("given wizard 1, ranger 3 and a pact", () => {
    it("rounds the 2024 contribution up and keeps equal pact ranks separate", () => {
      expect(calculateCharacter(example()).spellSlots).toEqual([
        {
          pool: "shared",
          sources: ["wizard", "ranger"],
          ranks: [
            { rank: 1, maximum: 4 },
            { rank: 2, maximum: 2 },
          ],
        },
        {
          pool: "pact",
          sources: ["warlock"],
          ranks: [{ rank: 2, maximum: 1 }],
        },
      ]);
    });
  });
});
