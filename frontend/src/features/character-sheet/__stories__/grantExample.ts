import type { CharacterData } from "@/features/character-sheet/ports/characterSource";
import { mira } from "./mira";

const spell = {
  spellId: "arrow",
  grantKey: "dusk",
  name: { de: "Dämmerpfeil", en: "Dusk Arrow" },
  prepared: true,
  rank: 1,
  edition: "2024",
  sources: [],
  properties: {
    castingTime: { de: "1 Aktion", en: "1 action" },
    range: { de: "12 m", en: "40 ft" },
    area: { de: "Ein Ziel", en: "One target" },
    duration: { de: "Sofort", en: "Instantaneous" },
    concentration: false,
    ritual: false,
    restrictions: "none",
    description: {
      de: "Ein Pfeil aus Abendlicht fliegt auf dein Ziel zu. Bei einem Treffer zerfällt er in glühende Splitter.",
      en: "An arrow of evening light flies towards your target. On a hit it bursts into glowing shards.",
    },
    conditions: { de: "Bei einem Treffer", en: "On a hit" },
    attackType: { de: "Zauberfernangriff", en: "Ranged spell attack" },
    damageTypes: { de: "Feuer", en: "Fire" },
    healing: "none",
    formula: { de: "2W8 + 2", en: "2d8 + 2" },
    scaling: {
      de: "2W8 zusätzlich je Rang über 1",
      en: "Add 2d8 per rank above 1",
    },
  },
} as const;
const [first, ...rest] = mira.input.levels;
const shared = {
  rankDice: { base: 2, perRank: 2, sides: 8, bonus: 2 },
  spellId: "arrow",
  prepared: true,
  rank: 1,
  statistic: "attack",
} as const;
const gift = { ...shared, ability: "charisma", rankMaximum: 4 } as const;
export const grantExample: CharacterData = {
  ...mira,
  name: "Nera",
  spells: [
    {
      ...spell,
      sources: [],
      classId: "ranger",
      sourceName: { de: "Pfadfinderin", en: "Pathfinder" },
      favorite: false,
    },
    {
      ...spell,
      sources: [],
      acquisitionId: "choice",
      sourceName: { de: "Glutfunke", en: "Ember" },
      favorite: true,
    },
    {
      ...spell,
      sources: [],
      acquisitionId: "second",
      sourceName: { de: "Nachhall", en: "Echo" },
      favorite: true,
    },
  ],
  input: {
    ...mira.input,
    baseAbilities: { ...mira.input.baseAbilities, charisma: 15 },
    levels: [
      first,
      ...rest.map((level, i) =>
        i === 3
          ? {
              ...level,
              feat: {
                id: "second",
                featId: "echo",
                abilityScoreIncrease: { charisma: 1 },
              },
            }
          : level,
      ),
    ],
    casting: {
      proficiency: {
        id: "training",
        progression: [
          { levelFrom: 1, value: 2 },
          { levelFrom: 5, value: 3 },
        ],
      },
      slots: {
        classId: "ranger",
        spellSlots: [
          { levelFrom: 2, value: { 1: 2 } },
          { levelFrom: 5, value: { 1: 4, 2: 2 } },
        ],
      },
      grants: [
        {
          ...shared,
          source: { type: "class", classId: "ranger", grantKey: "dusk" },
          ability: "wisdom",
          levelFrom: 2,
          rankMaximum: 9,
        },
        {
          ...gift,
          source: { type: "feat", acquisitionId: "choice", grantKey: "dusk" },
          levelFrom: 4,
          slotAlternative: true,
        },
        {
          ...gift,
          source: { type: "feat", acquisitionId: "second", grantKey: "dusk" },
          levelFrom: 7,
        },
      ],
    },
  },
};
