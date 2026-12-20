export type Ability =
  | "strength"
  | "dexterity"
  | "constitution"
  | "intelligence"
  | "wisdom"
  | "charisma";
export type AbilityScores = Readonly<Record<Ability, number>>;

export function abilityModifier(score: number) {
  return Math.floor((score - 10) / 2);
}
