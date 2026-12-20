export function characterResponse() {
  const classId = "ranger";
  const origin = "compendium";
  const edition = "2024";
  const increase = { abilityScoreIncrease: { dexterity: 1, wisdom: 1 } };
  const ability = "dexterity";
  const rules = {
    abilityScoreMaximum: "max",
    hitPoints: "hp",
    armorClass: "ac",
    initiative: "init",
  };
  const bootsId = "00000000-0000-4000-8000-000000000103";
  return {
    character: {
      name: "Mira Thalwind",
      portraitId: "00000000-0000-4000-8000-000000000101",
      illustrationId: "00000000-0000-4000-8000-000000000102",
      baseAbilities: {
        strength: 12,
        dexterity: 13,
        constitution: 14,
        intelligence: 10,
        wisdom: 13,
        charisma: 8,
      },
      origin: {
        creationRules: "2024",
        species: { speciesId: "half-elf" },
        background: {
          backgroundId: "guide",
          selections: { abilityScoreIncrease: { dexterity: 2, wisdom: 1 } },
        },
      },
      levels: [
        { id: "00000000-0000-4000-8000-000000000111", classId },
        {
          id: "00000000-0000-4000-8000-000000000112",
          classId,
          hitPointRoll: 6,
          hitPointRollAdjustment: 0,
        },
        {
          id: "00000000-0000-4000-8000-000000000113",
          classId,
          hitPointRoll: 5,
          hitPointRollAdjustment: 0,
        },
        {
          id: "00000000-0000-4000-8000-000000000114",
          classId,
          hitPointRoll: 7,
          hitPointRollAdjustment: 0,
          selections: {
            feat: {
              id: "00000000-0000-4000-8000-000000000106",
              featId: "improvement",
              selections: increase,
            },
          },
        },
        {
          id: "00000000-0000-4000-8000-000000000115",
          classId,
          hitPointRoll: 4,
          hitPointRollAdjustment: 0,
        },
      ],
    },
    items: [
      {
        id: "00000000-0000-4000-8000-000000000104",
        definitionId: "leather",
        origin,
        equipped: true,
        attuned: false,
        quantity: 1,
      },
      {
        id: "00000000-0000-4000-8000-000000000105",
        definitionId: bootsId,
        origin: "homebrew",
        equipped: true,
        attuned: false,
        quantity: 1,
      },
    ],
    definitions: [
      { id: "standard", type: "rule-set", origin, edition, data: { rules } },
      {
        id: "max",
        type: "rule",
        origin,
        data: { mechanic: "abilityScoreMaximum", default: 20 },
      },
      {
        id: "hp",
        type: "rule",
        origin,
        data: {
          mechanic: "hitPoints",
          firstLevel: "hitDieMaximum",
          ability: "constitution",
          gainMinimum: 1,
        },
      },
      {
        id: "ac",
        type: "rule",
        origin,
        data: {
          mechanic: "armorClass",
          unarmored: { base: 10, modifiers: [{ ability }] },
        },
      },
      {
        id: "init",
        type: "rule",
        origin,
        data: { mechanic: "initiative", ability: "wisdom" },
      },
      {
        id: "half-elf",
        type: "species",
        origin,
        edition: "2014",
        data: { speedFeet: 30 },
      },
      {
        id: "guide",
        type: "background",
        origin,
        edition,
        data: { abilityScoreIncrease: [2, 1] },
      },
      { id: classId, type: "class", origin, edition, data: { hitDie: 10 } },
      {
        id: "improvement",
        type: "feat",
        origin,
        edition,
        data: { abilityScoreIncrease: [1, 1] },
      },
      {
        id: "leather",
        type: "item",
        origin,
        edition,
        data: {
          spells: [],
          armorClass: { base: 12, modifiers: [{ ability }] },
          armorClassBonus: 1,
        },
      },
      {
        id: bootsId,
        type: "item",
        origin: "homebrew",
        data: { spells: [], speedBonusFeet: 5 },
      },
    ],
  };
}
