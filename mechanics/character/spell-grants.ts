import type { CharacterInput, Slots } from "./input.ts";
import type { calculateAbilities } from "./abilities.ts";
import { result, type Step } from "./results.ts";

function attained<T>(
  rows: readonly { levelFrom: number; value: T }[],
  level: number,
  valid: (value: T) => boolean,
) {
  if (!rows.length) throw new Error("Missing progression");
  let previous = 0;
  let value: T | undefined;
  for (const row of rows) {
    if (
      !Number.isSafeInteger(row.levelFrom) ||
      row.levelFrom <= previous ||
      !valid(row.value)
    )
      throw new Error("Invalid progression");
    previous = row.levelFrom;
    if (level >= previous) value = row.value;
  }
  return value;
}
function validSlots(slots: Slots) {
  return Object.entries(slots).every(
    ([rank, n]) =>
      /^[1-9]$/.test(rank) &&
      n !== undefined &&
      Number.isSafeInteger(n) &&
      n >= 0,
  );
}

export function calculateSpellGrants(
  { casting, levels }: CharacterInput,
  abilities: ReturnType<typeof calculateAbilities>,
) {
  if (!casting) return [];
  const { proficiency, slots } = casting;
  const bonus = attained(
    proficiency.progression,
    levels.length,
    (v) => Number.isSafeInteger(v) && v > 0,
  );
  if (bonus === undefined || proficiency.progression[0]?.levelFrom !== 1)
    throw new Error("Missing initial proficiency");
  const classLevel = levels.filter((l) => l.classId === slots?.classId).length;
  const capacity = slots
    ? attained(slots.spellSlots, classLevel, validSlots)
    : undefined;
  return casting.grants.map(
    ({
      source,
      spellId,
      ability,
      statistic,
      prepared,
      levelFrom,
      rank,
      rankMaximum,
      slotAlternative,
      rankDice,
    }) => {
      const feat = source.type === "feat";
      if (!feat && source.classId !== slots?.classId)
        throw new Error("Unrelated spell slot table");
      const { score: abilityScore, modifier } = abilities[ability];
      // A rounded ability total can still produce a safe-looking modifier.
      if (statistic && !Number.isSafeInteger(abilityScore.value))
        throw new RangeError("Unsafe casting ability score");
      const steps: Step[] = [
        {
          operation: "base",
          value: modifier.value,
          source: { resultId: modifier.id },
        },
        {
          operation: "add",
          value: bonus,
          source: { definitionId: proficiency.id },
        },
      ];
      if (statistic === "save")
        steps.push({
          operation: "add",
          value: 8,
          source: { definitionId: spellId },
        });
      const id = JSON.stringify([
        spellId,
        source.type,
        feat ? source.acquisitionId : source.classId,
        source.grantKey,
        statistic,
      ]);
      const allowsSlot = !feat || slotAlternative === true;
      const availableSlots: Slots = allowsSlot ? (capacity ?? {}) : {};
      const affordable =
        feat ||
        Object.entries(availableSlots).some(
          ([r, n]) =>
            rank !== undefined &&
            Number(r) >= rank &&
            Number(r) <= rankMaximum &&
            n !== undefined &&
            n > 0,
        );
      function unavailable() {
        if ((feat ? levels.length : classLevel) < levelFrom)
          return "levelRequired" as const;
        if (!prepared) return "notPrepared" as const;
        if (!rank) return "unknownCost" as const;
        if (rank > rankMaximum) return "rankForbidden" as const;
        if (!affordable) return "noCapacity" as const;
      }
      const reason = unavailable();
      const score = steps.reduce((n, step) => n + step.value, 0);
      if (statistic && !Number.isSafeInteger(score))
        throw new RangeError("Unsafe spell score");
      return {
        source,
        spellId,
        ability,
        statistic,
        score: statistic ? result(id, score, steps) : undefined,
        slots: availableSlots,
        allowsSlot,
        rank,
        rankDice,
        usesPerLongRest: feat ? 1 : undefined,
        rankMaximum,
        levelFrom,
        available: reason === "unknownCost" ? undefined : !reason,
        reason,
      };
    },
  );
}
