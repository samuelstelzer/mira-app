import type { Ability, AbilityScores } from "./abilities.ts";
export interface ArmorClassModifierParameters {
  readonly ability: Ability;
  readonly maximum?: number;
}
export interface ArmorClassParameters {
  readonly base: number;
  readonly modifiers: readonly ArmorClassModifierParameters[];
}

export function calculateArmorClass(
  formula: ArmorClassParameters,
  modifiers: AbilityScores,
) {
  const contributions = formula.modifiers.map(({ ability, maximum }) => {
    const modifier = modifiers[ability];
    return {
      ability,
      maximum,
      value: maximum === undefined ? modifier : Math.min(modifier, maximum),
    };
  });
  return {
    value: contributions.reduce((sum, c) => sum + c.value, formula.base),
    contributions,
  };
}
