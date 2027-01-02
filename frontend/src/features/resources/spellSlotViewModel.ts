export interface SpellSlotViewModel {
  key: string;
  pool: "shared" | "pact";
  sources: {
    id: string;
    name: { de: string; en?: string };
    edition: string;
    recovery: "long" | "shortOrLong";
  }[];
  ranks: { rank: number; maximum: number; remaining: number | null }[] | null;
}
