import {
  calculateArmorClass,
  type AbilityScores,
} from "@mira/creature-mechanics";
import type { CharacterInput } from "./input.ts";
import { result, type Step } from "./results.ts";

function totalSpeedFeet(steps: readonly Step[]) {
  // Opposing bonuses may cancel after the intermediate sum exceeds the safe range.
  const total = steps.reduce((sum, step) => sum + BigInt(step.value), 0n);
  if (
    total < BigInt(Number.MIN_SAFE_INTEGER) ||
    total > BigInt(Number.MAX_SAFE_INTEGER)
  )
    throw new RangeError("Walking speed exceeds the safe integer range");
  return Number(total);
}

export function calculateEquipment(
  {
    items,
    itemDefinitions,
    species,
    armorAdjustment,
    rules,
  }: Pick<
    CharacterInput,
    "items" | "itemDefinitions" | "species" | "rules" | "armorAdjustment"
  >,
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
      if (source.itemId !== undefined)
        throw new RangeError("Multiple equipped armors");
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
  const calculated = armor.reduce((sum, s) => sum + s.value, value);
  const effective =
    armorAdjustment?.kind === "total"
      ? armorAdjustment.value
      : calculated + (armorAdjustment?.value ?? 0);
  if (
    !Number.isSafeInteger(calculated) ||
    !Number.isSafeInteger(effective) ||
    (armorAdjustment && !Number.isSafeInteger(armorAdjustment.value))
  )
    throw new RangeError("Invalid armor class");
  return {
    speedFeet: result("speedFeet", totalSpeedFeet(speed), speed, inactiveSpeed),
    armorClass: {
      ...result(
        "armorClass",
        effective,
        [...armorSteps, ...armor],
        inactiveArmor,
      ),
      calculated,
      adjustment: armorAdjustment,
    },
  };
}
