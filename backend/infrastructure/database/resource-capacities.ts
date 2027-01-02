import {
  initialHitDice,
  initialSlotBalances,
  type CastingGrant,
} from "@mira/character-mechanics";
import { validateOverview } from "../character-contract.ts";
export function startingSlots(snapshot: ReturnType<typeof validateOverview>) {
  const casting: CastingGrant[] = [];
  const { definitions, character } = snapshot;
  for (const source of definitions) {
    if (source.type !== "class" && source.type !== "subclass") continue;
    const grant = source.data.casting;
    if (!grant) continue;
    const { spellSlots, casterLevelContribution } = grant.parameters;
    const base = {
      sourceId: source.id,
      classId: source.type === "class" ? source.id : source.data.classId,
      levelFrom: grant.levelFrom,
      spellSlots,
    };
    // readCharacter has verified the parameters against the referenced feature.
    casting.push(
      casterLevelContribution
        ? { ...base, mechanic: "spellcasting", casterLevelContribution }
        : { ...base, mechanic: "pactMagic" },
    );
  }
  const table = definitions.find(
    (d) => d.type === "rule" && d.data.mechanic === "multiclassSpellSlots",
  );
  return initialSlotBalances({
    levels: character.levels ?? [],
    casting,
    rules: {
      multiclassSpellSlots:
        table?.type === "rule" && table.data.mechanic === "multiclassSpellSlots"
          ? table.data.progression
          : undefined,
    },
  });
}

export function startingDice({
  character,
  definitions,
}: ReturnType<typeof validateOverview>) {
  return initialHitDice(
    character.levels ?? [],
    definitions
      .filter((d) => d.type === "class")
      .map((d) => ({ id: d.id, hitDie: d.data.hitDie })),
  );
}
