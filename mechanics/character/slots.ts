import type { CharacterInput, SlotTable } from "./input.ts";

function ranks(table: SlotTable, level: number) {
  let reached: SlotTable[number] | undefined;
  for (const row of table) {
    if (
      row.levelFrom <= level &&
      (!reached || row.levelFrom > reached.levelFrom)
    )
      reached = row;
  }
  return Object.entries(reached?.value ?? {}).flatMap(([rank, maximum]) =>
    maximum && maximum > 0 ? [{ rank: Number(rank), maximum }] : [],
  );
}

interface SlotInput {
  levels: readonly { readonly classId: string }[];
  casting?: CharacterInput["casting"];
  rules: Pick<CharacterInput["rules"], "multiclassSpellSlots">;
}

export function initialSlotBalances(input: SlotInput) {
  return calculateSpellSlots(input).flatMap(({ pool, sources, ranks }) =>
    (ranks ?? []).map(({ rank, maximum }) => ({
      rank,
      remaining: maximum,
      ...(pool === "pact" ? { pactSourceId: sources[0] } : {}),
    })),
  );
}

export function calculateSpellSlots({
  levels,
  casting = [],
  rules,
}: SlotInput) {
  const active = casting.flatMap((grant) => {
    const level = levels.filter((row) => row.classId === grant.classId).length;
    return level >= grant.levelFrom ? [{ ...grant, level }] : [];
  });
  const pacts = active.flatMap((grant) =>
    grant.mechanic === "pactMagic"
      ? [
          {
            pool: "pact" as const,
            sources: [grant.sourceId],
            ranks: ranks(grant.spellSlots, grant.level),
          },
        ]
      : [],
  );
  const byClass = new Map<
    string,
    Extract<(typeof active)[number], { mechanic: "spellcasting" }>
  >();
  for (const grant of active) {
    if (grant.mechanic !== "spellcasting") continue;
    if (grant.sourceId !== grant.classId || !byClass.has(grant.classId))
      byClass.set(grant.classId, grant);
  }
  const casters = [...byClass.values()];
  const [first] = casters;
  if (!first) return pacts;
  const level = casters.reduce((sum, grant) => {
    const { rounding, divisor } = grant.casterLevelContribution;
    return (
      sum + (rounding === "up" ? Math.ceil : Math.floor)(grant.level / divisor)
    );
  }, 0);
  const table = rules.multiclassSpellSlots;
  return [
    {
      pool: "shared" as const,
      sources: casters.map((grant) => grant.sourceId),
      ranks:
        casters.length === 1
          ? ranks(first.spellSlots, first.level)
          : table
            ? ranks(table, level)
            : null,
    },
    ...pacts,
  ];
}
