import type { SpellSlotViewModel } from "./spellSlotViewModel";

interface Capacity {
  pool: "shared" | "pact";
  sources: string[];
  ranks: { rank: number; maximum: number }[] | null;
}
interface Balance {
  pactSourceId?: string;
  rank: number;
  remaining: number;
}
export function mapSpellSlots(
  capacities: readonly Capacity[],
  sources: SpellSlotViewModel["sources"] = [],
  balances: readonly Balance[] = [],
): SpellSlotViewModel[] {
  return capacities.map(({ pool, sources: ids, ranks }) => {
    const pactSourceId = pool === "pact" ? ids[0] : undefined;
    return {
      key: JSON.stringify([pool, pactSourceId]),
      pool,
      sources: ids.map((id) => {
        const source = sources.find((s) => s.id === id);
        if (!source) throw new Error("Missing casting source");
        return source;
      }),
      ranks:
        ranks?.map(({ rank, maximum }) => {
          const balance = balances.find(
            (b) => b.rank === rank && b.pactSourceId === pactSourceId,
          );
          return { rank, maximum, remaining: balance?.remaining ?? null };
        }) ?? null,
    };
  });
}
