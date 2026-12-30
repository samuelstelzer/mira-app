import { abilityModifier, type Ability } from "@mira/creature-mechanics";
import type { CharacterInput } from "./input.ts";
import { result, type Step } from "./results.ts";

export function mapAbilities<T>(map: (ability: Ability) => T) {
  return {
    strength: map("strength"),
    dexterity: map("dexterity"),
    constitution: map("constitution"),
    intelligence: map("intelligence"),
    wisdom: map("wisdom"),
    charisma: map("charisma"),
  };
}

export function calculateAbilities({
  baseAbilities,
  species,
  background,
  creationRules,
  levels,
  rules: { abilityScoreMaximum: rule },
}: Pick<
  CharacterInput,
  "baseAbilities" | "species" | "background" | "creationRules"
> & {
  levels: readonly Pick<CharacterInput["levels"][number], "id" | "feat">[];
  rules: Pick<CharacterInput["rules"], "abilityScoreMaximum">;
}) {
  return mapAbilities((ability) => {
    const steps: Step[] = [
      {
        operation: "base",
        value: baseAbilities[ability],
        source: { baseAbility: ability },
      },
    ];
    const origin = creationRules === "2014" ? species : background;
    const increase = origin.abilityScoreIncrease?.[ability];
    if (increase !== undefined)
      steps.push({
        operation: "add",
        value: increase,
        source: { definitionId: origin.id },
      });
    for (const level of levels) {
      const feat = level.feat;
      const value = feat?.abilityScoreIncrease[ability];
      if (feat && value !== undefined)
        steps.push({
          operation: "add",
          value,
          source: {
            levelId: level.id,
            choiceId: feat.id,
            definitionId: feat.featId,
          },
        });
    }
    const maximum = rule.abilities?.[ability] ?? rule.default;
    const total = steps.reduce((sum, s) => sum + s.value, 0);
    // Preserve permanent increases even when the general limit is lower.
    const score = result(ability, total, steps);
    const modifier = result(
      ability + "Modifier",
      abilityModifier(score.value),
      [
        {
          operation: "modifier",
          value: score.value,
          source: { resultId: score.id },
        },
      ],
    );
    const limit = result(ability + "Maximum", maximum, [
      { operation: "base", value: maximum, source: { definitionId: rule.id } },
    ]);
    const effectiveMaximum = result(
      ability + "EffectiveMaximum",
      Math.max(total, maximum),
      [
        { operation: "base", value: maximum, source: { resultId: limit.id } },
        { operation: "minimum", value: total, source: { resultId: score.id } },
      ],
    );
    return { score, modifier, maximum: limit, effectiveMaximum };
  });
}
