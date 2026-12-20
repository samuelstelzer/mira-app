import {
  calculateArmorClass,
  type AbilityScores,
} from "@mira/creature-mechanics";
import type { CharacterInput } from "./input.ts";
import { result, type Step } from "./results.ts";

export function calculateEquipment(
  {
    items,
    itemDefinitions,
    species,
    rules,
  }: Pick<CharacterInput, "items" | "itemDefinitions" | "species" | "rules">,
  modifiers: AbilityScores,
) {
  const speed: Step[] = [
    {
      operation: "base",
      value: species.speedFeet,
      source: { definitionId: species.id },
    },
  ];
  const armor: Step[] = [];
  const inactiveSpeed: Step[] = [];
  const inactiveArmor: Step[] = [];
  let formula = rules.armorClass.unarmored;
  let source: Step["source"] = { definitionId: rules.armorClass.id };
  for (const item of items) {
    const definition = itemDefinitions.find((d) => d.id === item.definitionId);
    if (!definition) throw new Error("Missing item definition");
    const itemSource = { definitionId: definition.id, itemId: item.id };
    if (item.equipped && definition.armorClass) {
      formula = definition.armorClass;
      source = itemSource;
    }
    if (definition.speedBonusFeet !== undefined)
      (item.equipped ? speed : inactiveSpeed).push({
        operation: "add",
        value: definition.speedBonusFeet,
        source: itemSource,
      });
    if (definition.armorClassBonus !== undefined)
      (item.equipped ? armor : inactiveArmor).push({
        operation: "add",
        value: definition.armorClassBonus,
        source: itemSource,
      });
  }
  const { value, contributions } = calculateArmorClass(formula, modifiers);
  const armorSteps: Step[] = [
    { operation: "base", value: formula.base, source },
  ];
  for (const c of contributions)
    armorSteps.push({
      operation: "add",
      value: c.value,
      maximum: c.maximum,
      source: { ...source, resultId: c.ability + "Modifier" },
    });
  return {
    speedFeet: result(
      "speedFeet",
      speed.reduce((sum, s) => sum + s.value, 0),
      speed,
      inactiveSpeed,
    ),
    armorClass: result(
      "armorClass",
      armor.reduce((sum, s) => sum + s.value, value),
      [...armorSteps, ...armor],
      inactiveArmor,
    ),
  };
}
