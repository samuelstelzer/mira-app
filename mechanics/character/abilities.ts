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
  items,
  itemDefinitions,
  baseAbilities,
  species,
  background,
  creationRules,
  levels,
  rules: { abilityScoreMaximum: rule },
}: Pick<
  CharacterInput,
  | "items"
  | "itemDefinitions"
  | "baseAbilities"
  | "species"
  | "background"
  | "creationRules"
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
    if (!Number.isSafeInteger(total))
      throw new RangeError("Ability score exceeds the safe integer range");
    const permanentScore = result(ability + "Permanent", total, [...steps]);
    // Preserve permanent increases even when the general limit is lower.
    const limit = result(ability + "Maximum", maximum, [
      { operation: "base", value: maximum, source: { definitionId: rule.id } },
    ]);
    const effectiveMaximum = result(
      ability + "EffectiveMaximum",
      Math.max(total, maximum),
      [
        { operation: "base", value: maximum, source: { resultId: limit.id } },
        {
          operation: "minimum",
          value: total,
          source: { resultId: permanentScore.id },
        },
      ],
    );
    const inactive: Step[] = [];
    let effective = total;
    if (ability === "constitution") {
      for (const item of items) {
        const value = itemDefinitions.find(
          (d) => d.id === item.definitionId,
        )?.constitutionBonus;
        if (value === undefined) continue;
        const step: Step = {
          operation: "add",
          value,
          source: { itemId: item.id, definitionId: item.definitionId },
        };
        if (item.equipped) {
          steps.push(step);
          effective += value;
        } else inactive.push(step);
      }
    }
    if (effective > effectiveMaximum.value) {
      steps.push({
        operation: "maximum",
        value: effectiveMaximum.value,
        source: { resultId: effectiveMaximum.id },
      });
      effective = effectiveMaximum.value;
    }
    const score = result(ability, effective, steps, inactive);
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
    return {
      permanentScore,
      score,
      modifier,
      maximum: limit,
      effectiveMaximum,
    };
  });
}
