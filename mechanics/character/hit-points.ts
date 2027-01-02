import { abilityModifier } from "@mira/creature-mechanics";
import type { LevelEntry } from "./levels.ts";
import type { CharacterInput } from "./input.ts";
import { result, type Calculation, type Step } from "./results.ts";

function levelTotal(levelId: string, steps: Step[]) {
  // A negative modifier may bring the sum back into the safe range.
  const total = steps.reduce((sum, step) => sum + BigInt(step.value), 0n);
  const value = Number(total);
  if (!Number.isSafeInteger(value))
    throw new RangeError("Hit points exceed the safe integer range");
  return result("hitPoints:" + levelId, value, steps);
}

export function calculateHitPoints(
  levels: CharacterInput["levels"],
  classes: CharacterInput["classes"],
  rule: CharacterInput["rules"]["hitPoints"],
  modifier: Calculation,
  permanent: CharacterInput["hitPointBonus"],
) {
  const [first, ...later] = levels;
  const startClass = classes.find((c) => c.id === first.classId);
  if (!startClass) throw new Error("Missing starting class");
  const bonus: Step = {
    operation: "add",
    value: modifier.value,
    source: { definitionId: rule.id, resultId: modifier.id },
  };
  const each: Step[] = [bonus];
  if (permanent?.perLevel !== undefined)
    each.push({
      operation: "add",
      value: permanent.perLevel,
      source: { hitPointBonus: "perLevel" },
    });
  const once: Step[] =
    permanent?.once === undefined
      ? []
      : [
          {
            operation: "add",
            value: permanent.once,
            source: { hitPointBonus: "once" },
          },
        ];
  let maxHitPoints = levelTotal(first.id, [
    {
      operation: rule.firstLevel,
      value: startClass.hitDie,
      source: { levelId: first.id, definitionId: startClass.id },
    },
    ...each,
    ...once,
  ]);
  // A gap stops the sum, but every known roll still has a class limit.
  for (const level of later) {
    const levelClass = classes.find((c) => c.id === level.classId);
    if (!levelClass) throw new Error("Missing level class");
    if (level.hitPointRoll === "unknown") {
      if (level.hitPointMethod) throw Error("Missing fixed amount");
      continue;
    }
    if (
      !Number.isSafeInteger(level.hitPointRoll) ||
      level.hitPointRoll < 1 ||
      level.hitPointRoll > levelClass.hitDie
    )
      throw new Error("Invalid hit point roll");
  }
  const hitPointsByLevel = [maxHitPoints];
  for (const level of later) {
    if (
      level.hitPointRoll === "unknown" ||
      level.hitPointRollAdjustment === "unknown"
    )
      return { hitPointsByLevel, maxHitPoints: undefined };
    const source = { levelId: level.id };
    // The historical minimum adjustment is fixed at level-up.
    maxHitPoints = levelTotal(level.id, [
      {
        operation: "previous",
        value: maxHitPoints.value,
        source: { resultId: maxHitPoints.id },
      },
      {
        operation: level.hitPointMethod ?? "roll",
        value: level.hitPointRoll,
        source,
      },
      {
        operation: "adjustment",
        value: level.hitPointRollAdjustment,
        source,
      },
      ...each,
    ]);
    hitPointsByLevel.push(maxHitPoints);
  }
  return { hitPointsByLevel, maxHitPoints };
}

export function partialHitPoints(
  levels: readonly LevelEntry[],
  classes: CharacterInput["classes"],
  rule: CharacterInput["rules"]["hitPoints"],
  score?: number,
) {
  const [first, ...rest] = levels;
  if (!first || score === undefined) return;
  const modifier = result("permanentModifier", abilityModifier(score), []);
  const total = calculateHitPoints(
    [
      { id: first.id, classId: first.classId },
      ...rest.map((row) => ({
        id: row.id,
        classId: row.classId,
        hitPointMethod: row.hitPointMethod,
        hitPointRoll: row.hitPointRoll ?? ("unknown" as const),
        hitPointRollAdjustment:
          row.hitPointRollAdjustment ?? ("unknown" as const),
      })),
    ],
    classes,
    rule,
    modifier,
    undefined,
  ).maxHitPoints?.value;
  if (total !== undefined && total < 0)
    throw new RangeError("Invalid hit points");
  return total;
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
