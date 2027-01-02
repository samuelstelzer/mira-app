import {
  abilityModifier,
  type Ability,
  type AbilityScores,
} from "@mira/creature-mechanics";
import { calculateSpellSlots } from "./slots.ts";
import type { CharacterInput } from "./input.ts";
import { calculateAbilities, mapAbilities } from "./abilities.ts";
import { calculateHitPoints } from "./hit-points.ts";
import { calculateEquipment } from "./equipment.ts";
import { result } from "./results.ts";

export type {
  Ability,
  AbilityScores,
  ArmorClassParameters,
} from "@mira/creature-mechanics";
export { initialHitDice } from "./hit-points.ts";
export { initialSlotBalances } from "./slots.ts";
export type { CharacterInput, CastingGrant } from "./input.ts";
export type { Calculation, Step, Source } from "./results.ts";
export type CharacterResult = ReturnType<typeof calculateCharacter>;

export function calculatePartialCharacter(
  base: Partial<AbilityScores>,
  initiative: Ability,
) {
  const modifiers: Partial<Record<Ability, number>> = {};
  for (const key of Object.keys(mapAbilities(() => undefined)) as Ability[]) {
    const value = base[key];
    if (value === undefined) continue;
    if (!Number.isSafeInteger(value) || value < 1)
      throw new RangeError("Invalid base score");
    modifiers[key] = abilityModifier(value);
  }
  return { modifiers, initiativeBonus: modifiers[initiative] };
}

type HealthInput = Omit<CharacterInput, "rules"> & {
  rules: Pick<CharacterInput["rules"], "hitPoints" | "abilityScoreMaximum">;
};
export function calculateHealth(input: HealthInput) {
  const { levels, classes, rules, health } = input;
  const abilities = calculateAbilities(input);
  const points = calculateHitPoints(
    levels,
    classes,
    rules.hitPoints,
    abilities[rules.hitPoints.ability].modifier,
    input.hitPointBonus,
  );
  const maximum = points.maxHitPoints?.value;
  const { current, temporary } = health ?? {};
  for (const value of [maximum, current, temporary]) {
    if (value !== undefined && (!Number.isSafeInteger(value) || value < 0))
      throw new RangeError("Invalid hit points");
  }
  if (current !== undefined && maximum !== undefined && current > maximum)
    throw new RangeError("Current hit points exceed maximum");
  return {
    abilities,
    ...points,
    bloodied:
      current !== undefined && maximum !== undefined && current < maximum / 2,
  };
}

export function calculateCharacter(input: CharacterInput) {
  const { levels, rules } = input;
  const health = calculateHealth(input);
  const { abilities } = health;
  const modifiers = mapAbilities(
    (ability) => abilities[ability].modifier.value,
  );
  const initiative = abilities[rules.initiative.ability].modifier;
  return {
    level: result(
      "level",
      levels.length,
      levels.map(({ id, classId }) => ({
        operation: "add",
        value: 1,
        source: { levelId: id, definitionId: classId },
      })),
    ),
    ...health,
    spellSlots: calculateSpellSlots(input),
    ...calculateEquipment(input, modifiers),
    initiativeBonus: result("initiativeBonus", initiative.value, [
      {
        operation: "base",
        value: initiative.value,
        source: { resultId: initiative.id, definitionId: rules.initiative.id },
      },
    ]),
  };
}

export {
  assessLevelIncrease,
  assessOrigin,
  checkIncrease,
  partialTotals,
  type OriginChoice,
  type OriginOption,
} from "./origin.ts";

export {
  editTraining,
  checkTraining,
  trainingBonus,
  type Training,
  type TrainingEdit,
  type TrainingValue,
} from "./training.ts";

export {
  rangerSpecialization,
  type Specialization,
  availableClasses,
  standardClasses,
  gainLevel,
  summarizeLevels,
  type LevelEntry,
  type ClassDie,
} from "./levels.ts";

export { partialHitPoints } from "./hit-points.ts";
