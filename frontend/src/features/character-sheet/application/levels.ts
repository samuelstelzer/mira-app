import {
  gainLevel,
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
function summary(
  levels: LevelEntry[],
  choices: LevelView["choices"],
  sheet?: Sheet,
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
            partialTotals(sheet.baseAbilities, sheet.origin)[rule.ability],
          ),
      };
    }
    const [first, ...rest] = levels;
    if (!first) return;
    const existing = sheet.input.levels;
    const input = {
      ...sheet.input,
      classes: choices,
      levels: [
        { id: first.id, classId: first.classId, feat: existing[0].feat },
        ...rest.map((row, i) => ({
          ...row,
          feat: existing[i + 1]?.feat,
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
        score: partialTotals(sheet.baseAbilities, sheet.origin)[rule.ability],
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
  const saved = levels.map(
    ({
      id,
      classId,
      hitPointMethod,
      hitPointRoll,
      hitPointRollAdjustment,
    }) => ({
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
      : [];
  const displaced =
    rows &&
    protectedIds.some((id) => {
      const index = saved.findIndex((row) => row.id === id);
      const source = saved[index]?.classId;
      const rank = (entries: LevelDraft[]) =>
        entries.slice(0, index + 1).filter((row) => row.classId === source)
          .length;
      return source !== rows[index]?.classId || rank(saved) !== rank(rows);
    });
  const basis =
    sheet && saved.length && choices.length ? gainBasis(sheet) : undefined;
  const addition =
    gain &&
    basis &&
    gainLevel(gainInput(gain), choices, basis.score, basis.minimum);
  return {
    choices,
    canGain: basis?.score !== undefined,
    adjustment: addition?.hitPointRollAdjustment,
    saved,
    protectedIds,
    displaced,
    summary: summary(history(saved), choices, sheet),
    preview: displaced
      ? undefined
      : addition
        ? summary([...history(saved), addition], choices, sheet)
        : rows && summary(history(rows), choices, sheet),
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
        (!("fixed" in row) || typeof row.fixed === "boolean") &&
        "roll" in row &&
        typeof row.roll === "string" &&
        "adjustment" in row &&
        typeof row.adjustment === "string",
    )
  );
}
