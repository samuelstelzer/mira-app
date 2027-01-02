import { parseArmor, savedArmor, reviewedArmor } from "./armor";
import { levelOrigin, validDraftRows } from "./levels";
import { isTrainingEdit } from "./training";
import {
  calculateCharacter,
  partialTotals,
  partialHitPoints,
  assessLevelIncrease,
  assessOrigin,
  type OriginChoice,
  calculatePartialCharacter,
  calculatePartialEquipment,
  type Ability,
} from "@mira/character-mechanics";
import type {
  CharacterData,
  PartialCharacterData,
} from "@/features/character-sheet/ports/characterSource";

import type {
  ScoreDraft,
  OriginDraft,
  CorrectionDraft,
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
export function reviewedDecision(decision: CorrectionDraft["decision"]) {
  return decision === "conflict" ? "reviewed" : decision;
}
export function reviewScores(
  draft: CorrectionDraft,
  current: ScoreDraft,
  basis: string,
  currentArmor?: CorrectionDraft["armor"],
): CorrectionDraft | undefined {
  if (draft.kind !== "scores" || draft.operation || basis === draft.basis)
    return;
  const fields = { ...current };
  for (const key of abilityNames) {
    if (draft.original[key] !== draft.fields[key])
      fields[key] = draft.fields[key];
  }
  return {
    ...draft,
    basis,
    original: current,
    originalArmor: currentArmor,
    armor: reviewedArmor(draft.originalArmor, draft.armor, currentArmor),
    fields,
    decision: reviewedDecision(draft.decision),
  };
}
export function originChoice(value?: OriginDraft): OriginChoice | undefined {
  if (value?.creationRules)
    return { ...value, creationRules: value.creationRules };
}
export function guidance(
  sheet: Sheet,
  draft?: OriginDraft,
  fields?: ScoreDraft,
) {
  const choice = originChoice(draft);
  if (!choice) return;
  return assessOrigin(
    sheet.originOptions ?? [],
    choice,
    (fields && parsedScores(fields, true)) ??
      ("kind" in sheet ? sheet.baseAbilities : sheet.input.baseAbilities),
  );
}
export function parsedScores(draft: ScoreDraft, partial: boolean) {
  const baseAbilities: Partial<Record<Ability, number>> = {};
  for (const key of abilityNames) {
    const value = draft[key]?.trim();
    if (!value && partial) continue;
    if (
      !value ||
      !/^\d+$/.test(value) ||
      !Number.isSafeInteger(Number(value)) ||
      Number(value) < 1
    )
      return;
    baseAbilities[key] = Number(value);
  }
  return baseAbilities;
}
export function levelLimit(
  sheet: Sheet,
  fields: ScoreDraft,
  origin = sheet.origin,
) {
  const base = parsedScores(fields, "kind" in sheet);
  if (!base) return;
  const levels = "kind" in sheet ? sheet.levels : sheet.input.levels;
  const feat = levels?.filter(
    (row) => row.classId === "core:class:ranger:2024",
  )[3]?.feat;
  if (levels && feat)
    return assessLevelIncrease(
      levels,
      partialTotals(base, origin ?? levelOrigin(sheet)),
      feat.abilityScoreIncrease,
    ).limitKey;
}
export function previewScores(
  sheet: Sheet,
  draft: ScoreDraft,
  origin = sheet.origin,
  armor?: CorrectionDraft["armor"],
): ScorePreview | undefined {
  const adjustment = armor && parseArmor(armor);
  if (armor && (adjustment === undefined || "kind" in sheet)) return;
  const baseAbilities = parsedScores(draft, "kind" in sheet);
  if (!baseAbilities || levelLimit(sheet, draft, origin)) return;
  const sources: ScorePreview["sources"] = {};
  try {
    if ("kind" in sheet) {
      const totals = partialTotals(baseAbilities, origin, sheet.levels);
      for (const key of abilityNames) {
        const bonus = origin?.increases[key];
        if (bonus)
          sources[key] = [
            {
              kind: origin?.creationRules === "2014" ? "species" : "background",
              value: bonus,
            },
          ];
        sheet.levels?.forEach((row, index) => {
          const value = row.feat?.abilityScoreIncrease[key];
          if (value)
            (sources[key] ??= []).push({
              kind: "level",
              level: index + 1,
              value,
            });
        });
      }
      const partial = calculatePartialCharacter(totals, sheet.initiative);
      let species = sheet.equipment?.species;
      if (origin && origin.speciesId !== species?.id) {
        const { speedFeet } = assessOrigin(
          sheet.originOptions ?? [],
          origin,
          baseAbilities,
        );
        species =
          speedFeet === undefined
            ? undefined
            : { id: origin.speciesId, speedFeet };
      }
      const effects =
        sheet.equipment &&
        calculatePartialEquipment({
          kind: "partial",
          ...sheet.equipment,
          totals,
          species,
        });
      return {
        baseAbilities,
        totals,
        sources,
        initiative: partial.initiativeBonus,
        armor: effects?.armorClass?.value,
        speed: effects?.speedFeet?.value,
        recordedMaximum: sheet.recordedMaximum,
        hp:
          sheet.gainRule && sheet.levels && sheet.classOptions
            ? partialHitPoints(
                sheet.levels,
                sheet.classOptions,
                sheet.gainRule,
                totals[sheet.gainRule.ability],
              )
            : undefined,
      };
    }
    const effects =
      origin && assessOrigin(sheet.originOptions ?? [], origin, baseAbilities);
    const input = {
      ...sheet.input,
      ...(armor ? { armorAdjustment: adjustment ?? undefined } : {}),
      ...(origin
        ? {
            creationRules: origin.creationRules,
            species: {
              id: origin.speciesId,
              speedFeet: effects?.speedFeet ?? sheet.input.species.speedFeet,
              abilityScoreIncrease:
                origin.creationRules === "2014" ? origin.increases : undefined,
            },
            background: {
              id: origin.backgroundId,
              abilityScoreIncrease:
                origin.creationRules === "2024" ? origin.increases : {},
            },
          }
        : {}),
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
      armorDetails: result.armorClass,
      speed: result.speedFeet.value,
      hp: result.maxHitPoints?.value,
    };
  } catch {
    return;
  }
}

function savedOrigin(value: unknown): value is OriginDraft {
  return (
    !!value &&
    typeof value === "object" &&
    "creationRules" in value &&
    ["", "2014", "2024"].includes(String(value.creationRules)) &&
    "speciesId" in value &&
    typeof value.speciesId === "string" &&
    "backgroundId" in value &&
    typeof value.backgroundId === "string" &&
    (!("featId" in value) || typeof value.featId === "string") &&
    "increases" in value &&
    !!value.increases &&
    typeof value.increases === "object" &&
    !Array.isArray(value.increases) &&
    Object.entries(value.increases).every(
      ([k, n]) =>
        abilityNames.some((key) => key === k) &&
        typeof n === "number" &&
        Number.isSafeInteger(n) &&
        n > 0,
    )
  );
}
export function restoreCorrection(raw: string): CorrectionDraft {
  const data: unknown = JSON.parse(raw);
  if (
    !data ||
    typeof data !== "object" ||
    !("kind" in data) ||
    (data.kind !== "scores" &&
      data.kind !== "origin" &&
      data.kind !== "training" &&
      data.kind !== "gain" &&
      data.kind !== "levels") ||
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
  const decision = "decision" in data ? data.decision : undefined;
  if (
    decision !== undefined &&
    decision !== "conflict" &&
    decision !== "invalid" &&
    decision !== "reviewed"
  )
    throw Error("Invalid decision");
  const operation = "operation" in data ? data.operation : undefined;
  if (
    operation !== undefined &&
    (decision !== undefined ||
      typeof operation !== "string" ||
      !/^[a-f0-9-]{36}$/.test(operation))
  )
    throw Error("Invalid operation");
  const originalArmor =
    "originalArmor" in data ? savedArmor(data.originalArmor) : undefined;
  const armor = "armor" in data ? savedArmor(data.armor) : undefined;
  if (
    armor &&
    (data.kind !== "scores" || (operation && parseArmor(armor) === undefined))
  )
    throw Error("Unexpected armor change");
  const origin = "origin" in data ? data.origin : undefined;
  const gains = "gain" in data ? [data.gain] : [];
  if (!validDraftRows(gains) || gains.length !== (data.kind === "gain" ? 1 : 0))
    throw Error("Invalid gain draft");
  const originalLevels =
    "originalLevels" in data ? data.originalLevels : undefined;
  if (originalLevels !== undefined && !validDraftRows(originalLevels))
    throw Error("Invalid original levels");
  const levels = "levels" in data ? data.levels : undefined;
  if (data.kind === "levels" ? !validDraftRows(levels) : levels !== undefined)
    throw Error("Invalid history");
  const training = "training" in data ? data.training : undefined;
  if (
    training !== undefined &&
    (data.kind !== "training" || !isTrainingEdit(training))
  )
    throw Error("Invalid training draft");
  if (origin !== undefined && data.kind !== "origin")
    throw Error("Unexpected origin draft");
  if (data.kind === "origin" && !savedOrigin(origin))
    throw Error("Invalid origin draft");
  return {
    basis: data.basis,
    kind: data.kind,
    originalArmor,
    armor,
    gain: gains[0],
    originalLevels,
    levels: validDraftRows(levels) ? levels : undefined,
    training: isTrainingEdit(training) ? training : undefined,
    origin: savedOrigin(origin) ? origin : undefined,
    fields: fields("fields" in data && data.fields),
    original: fields("original" in data && data.original),
    operation,
    decision,
  };
}
