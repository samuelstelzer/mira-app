import type { CharacterData } from "@/features/character-sheet/ports/characterSource";
import portraitUrl from "@mondwacht/mira.png";
import illustrationUrl from "@mondwacht/reise.png";

export const mira: CharacterData = {
  name: "Mira Thalwind",
  inventory: [
    { id: "armor", quantity: 1 },
    { id: "boots", quantity: 1 },
  ],
  portraitUrl,
  illustrationUrl,
  input: {
    baseAbilities: {
      strength: 12,
      dexterity: 13,
      constitution: 14,
      intelligence: 10,
      wisdom: 13,
      charisma: 8,
    },
    creationRules: "2024",
    species: {
      id: "half-elf",
      speedFeet: 30,
      abilityScoreIncrease: { charisma: 2 },
    },
    background: {
      id: "guide",
      abilityScoreIncrease: { dexterity: 2, wisdom: 1 },
    },
    classes: [{ id: "ranger", hitDie: 10 }],
    levels: [
      { id: "l1", classId: "ranger" },
      {
        id: "l2",
        classId: "ranger",
        hitPointRoll: 6,
        hitPointRollAdjustment: 0,
      },
      {
        id: "l3",
        classId: "ranger",
        hitPointRoll: 5,
        hitPointRollAdjustment: 0,
      },
      {
        id: "l4",
        classId: "ranger",
        hitPointRoll: 7,
        hitPointRollAdjustment: 0,
        feat: {
          id: "choice",
          featId: "improvement",
          abilityScoreIncrease: { dexterity: 1, wisdom: 1 },
        },
      },
      {
        id: "l5",
        classId: "ranger",
        hitPointRoll: 4,
        hitPointRollAdjustment: 0,
      },
    ],
    rules: {
      abilityScoreMaximum: { id: "GR01", default: 20 },
      hitPoints: {
        id: "GR04",
        ability: "constitution",
        firstLevel: "hitDieMaximum",
        gainMinimum: 1,
      },
      armorClass: {
        id: "GR05",
        unarmored: { base: 10, modifiers: [{ ability: "dexterity" }] },
      },
      initiative: { id: "GR06", ability: "dexterity" },
    },
    itemDefinitions: [
      {
        id: "leather",
        armorClass: { base: 12, modifiers: [{ ability: "dexterity" }] },
        armorClassBonus: 1,
      },
      { id: "moon-boots", speedBonusFeet: 5 },
    ],
    items: [
      { id: "armor", definitionId: "leather", equipped: true },
      { id: "boots", definitionId: "moon-boots", equipped: true },
    ],
  },
};
