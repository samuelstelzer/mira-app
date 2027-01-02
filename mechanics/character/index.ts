import {
  abilityModifier,
  type Ability,
  type AbilityScores,
} from "@mira/creature-mechanics";
import type { CharacterInput } from "./input.ts";
import { calculateAbilities, mapAbilities } from "./abilities.ts";
import { calculateHitPoints } from "./hit-points.ts";
import {
  calculateArmor,
  calculateWalkingSpeed,
  calculateEquipment,
} from "./equipment.ts";
import { result } from "./results.ts";

export type {
  Ability,
  AbilityScores,
  ArmorClassParameters,
} from "@mira/creature-mechanics";
export type { CharacterInput } from "./input.ts";
export { calculateWalkingSpeed } from "./equipment.ts";
export type { Calculation, Step, Source } from "./results.ts";
export type CharacterResult = ReturnType<typeof calculateCharacter>;

export function calculateCharacterEquipment(
  input: Parameters<typeof calculateAbilities>[0] &
    Parameters<typeof calculateEquipment>[0],
) {
  const abilities = calculateAbilities(input);
  return calculateEquipment(
    input,
    mapAbilities((ability) => abilities[ability].modifier.value),
  );
}

function knownModifiers(base: Partial<AbilityScores>) {
  const modifiers: Partial<Record<Ability, number>> = {};
  for (const key of Object.keys(mapAbilities(() => undefined)) as Ability[]) {
    const value = base[key];
    if (value === undefined) continue;
    if (!Number.isSafeInteger(value) || value < 1)
      throw new RangeError("Invalid base score");
    modifiers[key] = abilityModifier(value);
  }
  return modifiers;
}
export function calculatePartialCharacter(
  base: Partial<AbilityScores>,
  initiative: Ability,
) {
  const modifiers = knownModifiers(base);
  return { modifiers, initiativeBonus: modifiers[initiative] };
}

export interface PartialEquipmentInput extends Pick<
  CharacterInput,
  "items" | "itemDefinitions"
> {
  kind: "partial";
  totals: Partial<AbilityScores>;
  species?: CharacterInput["species"];
  rules: Pick<CharacterInput["rules"], "armorClass" | "abilityScoreMaximum">;
}
export function calculatePartialEquipment(input: PartialEquipmentInput) {
  const { species, items, itemDefinitions } = input;
  const modifiers = knownModifiers(input.totals);
  const permanent = input.totals.constitution;
  if (permanent !== undefined) {
    let effective = permanent;
    for (const item of items)
      if (item.equipped)
        effective +=
          itemDefinitions.find((d) => d.id === item.definitionId)
            ?.constitutionBonus ?? 0;
    const maximum = input.rules.abilityScoreMaximum;
    const limit = Math.max(
      permanent,
      maximum.abilities?.constitution ?? maximum.default,
    );
    modifiers.constitution = abilityModifier(Math.min(effective, limit));
  }
  return {
    armorClass: calculateArmor(input, modifiers),
    speedFeet:
      species && calculateWalkingSpeed({ species, items, itemDefinitions }),
  };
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
