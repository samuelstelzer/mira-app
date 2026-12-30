import type { CharacterInput } from "./input.ts";
import { result, type Calculation, type Step } from "./results.ts";

export function calculateHitPoints(
  levels: CharacterInput["levels"],
  classes: CharacterInput["classes"],
  rule: CharacterInput["rules"]["hitPoints"],
  modifier: Calculation,
) {
  const [first, ...later] = levels;
  const startClass = classes.find((c) => c.id === first.classId);
  if (!startClass) throw new Error("Missing starting class");
  const bonus: Step = {
    operation: "add",
    value: modifier.value,
    source: { definitionId: rule.id, resultId: modifier.id },
  };
  let maxHitPoints = result(
    "hitPoints:" + first.id,
    startClass.hitDie + modifier.value,
    [
      {
        operation: rule.firstLevel,
        value: startClass.hitDie,
        source: { levelId: first.id, definitionId: startClass.id },
      },
      bonus,
    ],
  );
  const hitPointsByLevel = [maxHitPoints];
  for (const level of later) {
    const source = { levelId: level.id };
    // The historical minimum adjustment is fixed at level-up.
    maxHitPoints = result(
      "hitPoints:" + level.id,
      maxHitPoints.value +
        level.hitPointRoll +
        level.hitPointRollAdjustment +
        modifier.value,
      [
        {
          operation: "previous",
          value: maxHitPoints.value,
          source: { resultId: maxHitPoints.id },
        },
        { operation: "roll", value: level.hitPointRoll, source },
        {
          operation: "adjustment",
          value: level.hitPointRollAdjustment,
          source,
        },
        bonus,
      ],
    );
    hitPointsByLevel.push(maxHitPoints);
  }
  return { hitPointsByLevel, maxHitPoints };
}

export function initialHitDice(
  levels: readonly { classId: string }[],
  classes: CharacterInput["classes"],
) {
  const counts = new Map<string, number>();
  for (const { classId } of levels)
    counts.set(classId, (counts.get(classId) ?? 0) + 1);
  return Array.from(counts, ([classId, remaining]) => {
    const source = classes.find((c) => c.id === classId);
    if (!source) throw new Error("Missing hit die source");
    return { classId, die: source.hitDie, remaining };
  });
}
