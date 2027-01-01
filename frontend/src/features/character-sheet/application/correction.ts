import {
  calculateCharacter,
  calculatePartialCharacter,
  type Ability,
} from "@mira/character-mechanics";
import type {
  CharacterData,
  PartialCharacterData,
} from "@/features/character-sheet/ports/characterSource";

import type {
  ScoreDraft,
  ScorePreview,
} from "@/features/character-sheet/correctionViewModel";

const abilityNames: Ability[] = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
];
type Sheet = CharacterData | PartialCharacterData;
export function scoreDraft(sheet: Sheet): ScoreDraft {
  const base =
    "kind" in sheet ? sheet.baseAbilities : sheet.input.baseAbilities;
  return Object.fromEntries(
    abilityNames.map((key) => [key, String(base[key] ?? "")]),
  );
}
export function previewScores(
  sheet: Sheet,
  draft: ScoreDraft,
): ScorePreview | undefined {
  const baseAbilities: Partial<Record<Ability, number>> = {};
  for (const key of abilityNames) {
    const value = draft[key]?.trim();
    if (!value && "kind" in sheet) continue;
    if (
      !value ||
      !/^\d+$/.test(value) ||
      !Number.isSafeInteger(Number(value)) ||
      Number(value) < 1
    )
      return;
    baseAbilities[key] = Number(value);
  }
  const sources: ScorePreview["sources"] = {};
  try {
    if ("kind" in sheet) {
      const partial = calculatePartialCharacter(
        baseAbilities,
        sheet.initiative,
      );
      return {
        baseAbilities,
        totals: baseAbilities,
        sources,
        initiative: partial.initiativeBonus,
      };
    }
    const input = {
      ...sheet.input,
      baseAbilities: { ...sheet.input.baseAbilities, ...baseAbilities },
    };
    const result = calculateCharacter(input);
    const totals: Partial<Record<Ability, number>> = {};
    for (const key of abilityNames) {
      const contributions: NonNullable<ScorePreview["sources"][Ability]> = [];
      const origin =
        input.creationRules === "2014" ? input.species : input.background;
      const originBonus = origin.abilityScoreIncrease?.[key];
      if (originBonus)
        contributions.push({
          kind: input.creationRules === "2014" ? "species" : "background",
          value: originBonus,
        });
      input.levels.forEach((level, index) => {
        const bonus = level.feat?.abilityScoreIncrease[key];
        if (bonus)
          contributions.push({ kind: "level", level: index + 1, value: bonus });
      });
      const ability = result.abilities[key];
      const equipment = ability.score.value - ability.permanentScore.value;
      if (equipment)
        contributions.push({ kind: "equipment", value: equipment });
      sources[key] = contributions;
      totals[key] = ability.score.value;
    }
    return {
      baseAbilities,
      totals,
      sources,
      initiative: result.initiativeBonus.value,
      armor: result.armorClass.value,
      hp: result.maxHitPoints?.value,
    };
  } catch {
    return;
  }
}

export function restoreCorrection(raw: string) {
  const data: unknown = JSON.parse(raw);
  if (
    !data ||
    typeof data !== "object" ||
    !("kind" in data) ||
    data.kind !== "scores" ||
    !("basis" in data) ||
    typeof data.basis !== "string" ||
    !/^[a-f0-9]{64}$/.test(data.basis)
  )
    throw Error("Invalid correction");
  const fields = (value: unknown): ScoreDraft => {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.entries(value).some(
        ([k, v]) =>
          !abilityNames.some((key) => key === k) || typeof v !== "string",
      )
    )
      throw Error("Invalid scores");
    return value;
  };
  const operation = "operation" in data ? data.operation : undefined;
  if (
    operation !== undefined &&
    (typeof operation !== "string" || !/^[a-f0-9-]{36}$/.test(operation))
  )
    throw Error("Invalid operation");
  return {
    basis: data.basis,
    kind: "scores" as const,
    fields: fields("fields" in data && data.fields),
    original: fields("original" in data && data.original),
    operation,
  };
}
