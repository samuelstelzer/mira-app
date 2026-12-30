import {
  calculateArmorClass,
  type AbilityScores,
} from "@mira/creature-mechanics";
import type { CharacterInput } from "./input.ts";
import { result, type Step } from "./results.ts";

function total(steps: readonly Step[], label: string) {
  // Opposing bonuses may cancel after the intermediate sum exceeds the safe range.
  const total = steps.reduce((sum, step) => sum + BigInt(step.value), 0n);
  if (
    total < BigInt(Number.MIN_SAFE_INTEGER) ||
    total > BigInt(Number.MAX_SAFE_INTEGER)
  )
    throw new RangeError(label + " exceeds the safe integer range");
  return Number(total);
}

export function calculateWalkingSpeed({
  species,
  items,
  itemDefinitions,
}: Pick<CharacterInput, "items" | "itemDefinitions" | "species">) {
  const speed: Step[] = [
    {
      operation: "base",
      value: species.speedFeet,
      source: { definitionId: species.id },
    },
  ];
  const inactiveSpeed: Step[] = [];
  for (const item of items) {
    const definition = itemDefinitions.find((d) => d.id === item.definitionId);
    if (!definition) throw new Error("Missing item definition");
    if (definition.speedBonusFeet !== undefined)
      (item.equipped ? speed : inactiveSpeed).push({
        operation: "add",
        value: definition.speedBonusFeet,
        source: { definitionId: definition.id, itemId: item.id },
      });
  }
  return result(
    "speedFeet",
    total(speed, "Walking speed"),
    speed,
    inactiveSpeed,
  );
}

export function calculateEquipment(
  input: Pick<CharacterInput, "items" | "itemDefinitions" | "species"> & {
    rules: Pick<CharacterInput["rules"], "armorClass">;
  },
  modifiers: AbilityScores,
) {
  const { items, itemDefinitions, rules } = input;
  const armor: Step[] = [];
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
    if (definition.armorClassBonus !== undefined)
      (item.equipped ? armor : inactiveArmor).push({
        operation: "add",
        value: definition.armorClassBonus,
        source: itemSource,
      });
  }
  const { contributions } = calculateArmorClass(formula, modifiers);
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
    speedFeet: calculateWalkingSpeed(input),
    armorClass: result(
      "armorClass",
      total([...armorSteps, ...armor], "Armor Class"),
      [...armorSteps, ...armor],
      inactiveArmor,
    ),
  };
}
