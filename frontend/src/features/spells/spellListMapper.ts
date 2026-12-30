import type { SpellRowViewModel } from "./spellRowViewModel";
type GrantValues = Omit<NonNullable<SpellRowViewModel["casting"]>, "score"> & {
  source: { grantKey: string } & (
    { type: "class"; classId: string } | { type: "feat"; acquisitionId: string }
  );
  spellId: string;
  score?: { value: number };
};
type Spell = Omit<SpellRowViewModel, "key" | "casting">;
export function mapSpellList(
  spells: readonly Spell[],
  values: readonly GrantValues[] = [],
): SpellRowViewModel[] {
  return spells.map(
    ({
      spellId,
      classId,
      acquisitionId,
      grantKey,
      favorite,
      name,
      sourceName,
      edition,
      rank,
      school,
      components,
      properties,
      sources,
      prepared,
    }) => {
      const value = values.find(
        (v) =>
          v.spellId === spellId &&
          v.source.grantKey === grantKey &&
          (v.source.type === "class"
            ? v.source.classId === classId
            : v.source.acquisitionId === acquisitionId),
      );
      return {
        key: JSON.stringify([spellId, classId, acquisitionId, grantKey]),
        spellId,
        classId,
        acquisitionId,
        grantKey,
        favorite,
        school,
        components,
        properties,
        sources,
        name,
        sourceName,
        edition,
        rank,
        prepared,
        casting: value
          ? {
              ability: value.ability,
              allowsSlot: value.allowsSlot,
              preview: value.preview,
              statistic: value.statistic,
              score: value.score?.value,
              available: value.available,
              reason: value.reason,
              levelFrom: value.levelFrom,
              rankMaximum: value.rankMaximum,
              usesPerLongRest: value.usesPerLongRest,
              slots: value.slots,
            }
          : undefined,
      };
    },
  );
}
