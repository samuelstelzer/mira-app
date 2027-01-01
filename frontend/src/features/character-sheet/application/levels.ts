import {
  gainLevel,
  assessLevelIncrease,
  partialHitPoints,
  partialTotals,
  calculateCharacter,
  availableClasses,
  summarizeLevels,
  type LevelEntry,
} from "@mira/character-mechanics";
import type {
  LevelDraft,
  LevelComparison,
  LevelView,
  LevelSummary,
} from "@/features/character-sheet/levelViewModel";
import type {
  CharacterData,
  PartialCharacterData,
} from "@/features/character-sheet/ports/characterSource";
type Sheet = CharacterData | PartialCharacterData;
// A new level has a specific position. Never move it past a concurrent addition.
export function compareLevels(
  original: LevelDraft[],
  saved: LevelDraft[],
  input: LevelDraft[],
): LevelComparison {
  const rows: LevelDraft[] = [];
  const changes: LevelComparison["changes"] = [];
  let compatible = true;
  for (
    let i = 0;
    i < Math.max(original.length, saved.length, input.length);
    i++
  ) {
    const before = original[i],
      current = saved[i],
      edit = input[i];
    const difference = (row?: LevelDraft) =>
      row?.id !== before?.id ||
      row?.classId !== before?.classId ||
      row?.increaseId !== before?.increaseId ||
      JSON.stringify(row?.increases) !== JSON.stringify(before?.increases) ||
      row?.fixed !== before?.fixed ||
      row?.roll !== before?.roll ||
      row?.adjustment !== before?.adjustment;
    if (difference(current) || difference(edit))
      changes.push({ number: i + 1, original: before, current, input: edit });
    if (!before) {
      if (current && edit) compatible = false;
      const added = current ?? edit;
      if (added) rows.push(added);
      continue;
    }
    if (
      !current ||
      !edit ||
      before.id !== current.id ||
      before.id !== edit.id
    ) {
      compatible = false;
      continue;
    }
    const row = { ...current };
    for (const field of ["classId", "adjustment"] as const) {
      if (edit[field] !== before[field]) row[field] = edit[field];
    }
    if (JSON.stringify(edit.increases) !== JSON.stringify(before.increases)) {
      if (current.increaseId !== before.increaseId) compatible = false;
      row.increases = edit.increases;
    }
    if (edit.fixed !== before.fixed || edit.roll !== before.roll) {
      row.fixed = edit.fixed;
      row.roll = edit.roll;
    }
    rows.push(row);
  }
  return { changes, rows: compatible ? rows : undefined };
}
function historical(value: string) {
  if (!value) return "unknown" as const;
  return /^\d+$/.test(value) ? Number(value) : NaN;
}
export function history(rows: LevelDraft[]): LevelEntry[] {
  return rows.map(({ id, classId, fixed, roll, adjustment }, i) => ({
    id,
    classId,
    ...(i
      ? {
          ...(fixed ? { hitPointMethod: "fixed" as const } : {}),
          hitPointRoll: historical(roll),
          hitPointRollAdjustment: historical(adjustment),
        }
      : {}),
  }));
}
export function changedIncrease(
  rows: LevelDraft[],
  original: LevelDraft[] = [],
) {
  const edited = rows.find(
    (row, i) =>
      row.increases &&
      JSON.stringify(row.increases) !== JSON.stringify(original[i]?.increases),
  );
  return edited?.increases
    ? { levelId: edited.id, values: edited.increases }
    : undefined;
}
function summary(
  levels: LevelEntry[],
  choices: LevelView["choices"],
  sheet?: Sheet,
  drafts?: LevelDraft[],
): LevelSummary | undefined {
  if (!levels.length) return;
  try {
    const result = summarizeLevels(levels, choices);
    if (!sheet) return result;
    if ("kind" in sheet) {
      const rule = sheet.gainRule;
      return {
        ...result,
        hp:
          rule &&
          partialHitPoints(
            levels,
            choices,
            rule,
            partialTotals(
              sheet.baseAbilities,
              sheet.origin,
              drafts?.map((row) => ({
                feat: row.increases && { abilityScoreIncrease: row.increases },
              })) ?? sheet.levels,
            )[rule.ability],
          ),
      };
    }
    const [first, ...rest] = levels;
    if (!first) return;
    const existing = sheet.input.levels;
    function feat(index: number) {
      const increase = drafts?.[index]?.increases;
      if (!increase) return existing[index]?.feat;
      if (!Object.keys(increase).length) return;
      return {
        id: existing[index]?.feat?.id ?? "preview",
        featId: "core:feat:ability-score-improvement:2024",
        abilityScoreIncrease: increase,
      };
    }
    const input = {
      ...sheet.input,
      classes: choices,
      levels: [
        { id: first.id, classId: first.classId, feat: existing[0].feat },
        ...rest.map((row, i) => ({
          ...row,
          feat: feat(i + 1),
          hitPointRoll: row.hitPointRoll ?? ("unknown" as const),
          hitPointRollAdjustment:
            row.hitPointRollAdjustment ?? ("unknown" as const),
        })),
      ] as const,
    };
    return { ...result, hp: calculateCharacter(input).maxHitPoints?.value };
  } catch {
    return;
  }
}
export function gainInput({ id, classId, fixed, roll }: LevelDraft) {
  return {
    id,
    classId,
    ...(fixed ? { hitPointMethod: "fixed" as const } : {}),
    hitPointRoll: /^\d+$/.test(roll) ? Number(roll) : NaN,
  };
}
function gainBasis(sheet: Sheet) {
  if ("kind" in sheet) {
    const rule = sheet.gainRule;
    if (rule)
      return {
        score: partialTotals(sheet.baseAbilities, sheet.origin, sheet.levels)[
          rule.ability
        ],
        minimum: rule.gainMinimum,
      };
    return;
  }
  const rule = sheet.input.rules.hitPoints;
  return {
    score: calculateCharacter(sheet.input).abilities[rule.ability]
      .permanentScore.value,
    minimum: rule.gainMinimum,
  };
}
export function levelView(
  rows?: LevelDraft[],
  sheet?: Sheet,
  gain?: LevelDraft,
): LevelView {
  const choices = availableClasses(
    sheet?.classOptions ?? (sheet ? [] : undefined),
  );
  const levels = sheet
    ? "kind" in sheet
      ? (sheet.levels ?? [])
      : sheet.input.levels
    : [];
  const saved: LevelDraft[] = levels.map(
    ({
      id,
      classId,
      feat,
      hitPointMethod,
      hitPointRoll,
      hitPointRollAdjustment,
    }) => ({
      ...(feat
        ? { increaseId: feat.id, increases: feat.abilityScoreIncrease }
        : {}),
      ...(hitPointMethod ? { fixed: true } : {}),
      id,
      classId,
      roll: typeof hitPointRoll === "number" ? String(hitPointRoll) : "",
      adjustment:
        typeof hitPointRollAdjustment === "number"
          ? String(hitPointRollAdjustment)
          : "",
    }),
  );
  const protectedIds =
    sheet && !("kind" in sheet)
      ? sheet.input.levels
          .filter(
            (row) =>
              row.feat || sheet.spells?.some((s) => s.classId === row.classId),
          )
          .map((row) => row.id)
      : saved.filter((row) => row.increases).map((row) => row.id);
  const grant = (rows ?? saved).filter(
    (row) => row.classId === "core:class:ranger:2024",
  )[3];
  const displaced =
    rows &&
    (rows.some((row) => row.increases && row.id !== grant?.id) ||
      protectedIds.some((id) => {
        const index = saved.findIndex((row) => row.id === id);
        const source = saved[index]?.classId;
        const rank = (entries: LevelDraft[]) =>
          entries.slice(0, index + 1).filter((row) => row.classId === source)
            .length;
        return source !== rows[index]?.classId || rank(saved) !== rank(rows);
      }));
  const basis =
    sheet && saved.length && choices.length ? gainBasis(sheet) : undefined;
  const addition =
    gain &&
    basis &&
    gainLevel(gainInput(gain), choices, basis.score, basis.minimum);
  const source = rows ?? saved;
  const before =
    sheet &&
    partialTotals(
      "kind" in sheet ? sheet.baseAbilities : sheet.input.baseAbilities,
      sheet.origin,
    );

  const increase =
    before &&
    grant &&
    assessLevelIncrease(source, before, grant.increases ?? {});
  const invalidIncrease =
    !!increase?.issue && !["open", "unverified"].includes(increase.issue);
  return {
    increase,
    invalidIncrease,
    choices,
    canGain: basis?.score !== undefined,
    adjustment: addition?.hitPointRollAdjustment,
    saved,
    protectedIds,
    displaced,
    summary: summary(history(saved), choices, sheet),
    preview:
      displaced || invalidIncrease
        ? undefined
        : addition
          ? summary([...history(saved), addition], choices, sheet)
          : rows && summary(history(rows), choices, sheet, rows),
  };
}
export function validDraftRows(rows: unknown): rows is LevelDraft[] {
  return (
    Array.isArray(rows) &&
    rows.every(
      (row: unknown) =>
        !!row &&
        typeof row === "object" &&
        "id" in row &&
        typeof row.id === "string" &&
        "classId" in row &&
        typeof row.classId === "string" &&
        (!("increaseId" in row) || typeof row.increaseId === "string") &&
        (!("increases" in row) ||
          (!!row.increases &&
            typeof row.increases === "object" &&
            !Array.isArray(row.increases) &&
            Object.entries(row.increases).every(
              ([key, v]) =>
                [
                  "strength",
                  "dexterity",
                  "constitution",
                  "intelligence",
                  "wisdom",
                  "charisma",
                ].includes(key) &&
                Number.isSafeInteger(v) &&
                v > 0,
            ))) &&
        (!("fixed" in row) || typeof row.fixed === "boolean") &&
        "roll" in row &&
        typeof row.roll === "string" &&
        "adjustment" in row &&
        typeof row.adjustment === "string",
    )
  );
}
