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
): ArmorResult;
export function calculateArmorClass(
  formula: ArmorClassParameters,
  modifiers: Partial<AbilityScores>,
): ArmorResult | undefined;
export function calculateArmorClass(
  formula: ArmorClassParameters,
  modifiers: Partial<AbilityScores>,
) {
  const contributions: ArmorResult["contributions"] = [];
  for (const { ability, maximum } of formula.modifiers) {
    const modifier = modifiers[ability];
    if (modifier === undefined) return;
    contributions.push({
      ability,
      maximum,
      value: maximum === undefined ? modifier : Math.min(modifier, maximum),
    });
  }
  return {
    value: contributions.reduce((sum, c) => sum + c.value, formula.base),
    contributions,
  };
}
interface ArmorResult {
  value: number;
  contributions: { ability: Ability; maximum?: number; value: number }[];
}
