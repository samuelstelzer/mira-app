import type { CharacterInput } from "./input.ts";
import { calculateAbilities, mapAbilities } from "./abilities.ts";
import { calculateHitPoints } from "./hit-points.ts";
import { calculateEquipment } from "./equipment.ts";
import { calculateSpellGrants } from "./spell-grants.ts";
import { result } from "./results.ts";

export type {
  Ability,
  AbilityScores,
  ArmorClassParameters,
} from "@mira/creature-mechanics";
export type { CharacterInput, Casting, SpellSource } from "./input.ts";
export { previewSpell } from "./preview-spell.ts";
export type { Calculation, Step, Source } from "./results.ts";
export type CharacterResult = ReturnType<typeof calculateCharacter>;

export function calculateCharacter(input: CharacterInput) {
  const { levels, classes, rules } = input;
  const abilities = calculateAbilities(input);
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
    abilities,
    spellGrants: calculateSpellGrants(input, abilities),
    ...calculateHitPoints(
      levels,
      classes,
      rules.hitPoints,
      abilities[rules.hitPoints.ability].modifier,
    ),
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
