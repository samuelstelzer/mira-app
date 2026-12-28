import type { SpellRowViewModel } from "./spellRowViewModel";

interface ClassSpell {
  spellId: string;
  classId: string;
  grantKey: string;
  name: { de: string; en?: string } | { de?: never; en: string };
  className: { de: string; en?: string };
  edition: string;
  rank: number;
  prepared: boolean;
}
export function mapSpellList(
  spells: readonly ClassSpell[],
): SpellRowViewModel[] {
  return spells.map(
    ({
      spellId,
      classId,
      grantKey,
      name,
      className,
      edition,
      rank,
      prepared,
    }) => ({
      key: JSON.stringify([spellId, classId, grantKey]),
      name,
      className,
      edition,
      rank,
      prepared,
    }),
  );
}
