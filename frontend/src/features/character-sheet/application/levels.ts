import {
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
    for (const field of ["classId", "roll", "adjustment"] as const) {
      if (edit[field] !== before[field]) row[field] = edit[field];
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
  return rows.map(({ id, classId, roll, adjustment }, i) => ({
    id,
    classId,
    ...(i
      ? {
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
    if (!sheet || "kind" in sheet) return result;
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
export function levelView(rows?: LevelDraft[], sheet?: Sheet): LevelView {
  const choices = availableClasses(
    sheet?.classOptions ?? (sheet ? [] : undefined),
  );
  const levels = sheet
    ? "kind" in sheet
      ? (sheet.levels ?? [])
      : sheet.input.levels
    : [];
  const saved = levels.map(
    ({ id, classId, hitPointRoll, hitPointRollAdjustment }) => ({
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
  return {
    choices,
    saved,
    protectedIds,
    summary: summary(history(saved), choices, sheet),
    preview: rows && summary(history(rows), choices, sheet),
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
        "roll" in row &&
        typeof row.roll === "string" &&
        "adjustment" in row &&
        typeof row.adjustment === "string",
    )
  );
}
