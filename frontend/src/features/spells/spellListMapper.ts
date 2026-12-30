import type { SpellRowViewModel } from "./spellRowViewModel";

type ClassSpell = Omit<SpellRowViewModel, "key">;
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
      school,
      components,
      properties,
      sources,
      prepared,
    }) => ({
      key: JSON.stringify([spellId, classId, grantKey]),
      spellId,
      classId,
      grantKey,
      school,
      components,
      properties,
      sources,
      name,
      className,
      edition,
      rank,
      prepared,
    }),
  );
}
