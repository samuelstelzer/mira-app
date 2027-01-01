import {
  rangerSpecialization,
  trainingBonus,
  editTraining,
  calculateCharacter,
  calculatePartialCharacter,
  partialTotals,
  checkTraining,
  type Training,
  type TrainingEdit,
} from "@mira/character-mechanics";
import type {
  CharacterData,
  PartialCharacterData,
} from "@/features/character-sheet/ports/characterSource";
import type { TrainingView } from "@/features/character-sheet/correctionViewModel";
const empty: Training = { entries: [], grants: [] };
export function validTraining(book?: Training) {
  if (!book) return true;
  try {
    checkTraining(book);
    return true;
  } catch {
    return false;
  }
}
export function trainingView(
  sheet: CharacterData | PartialCharacterData,
  edit?: TrainingEdit,
): TrainingView | undefined {
  const saved = sheet.training ?? empty;
  checkTraining(saved);
  let book = saved;
  if (edit) {
    try {
      book = editTraining(saved, edit, "preview");
    } catch {
      return;
    }
  }
  const history = "kind" in sheet ? sheet.levels : sheet.input.levels;
  for (const row of history ?? []) {
    if (!row.specialization || !history) continue;
    const path = rangerSpecialization(history, row.specialization);
    if (!path) throw Error("Invalid subclass");
    if (path.language)
      book = {
        ...book,
        grants: [
          ...book.grants,
          {
            category: "language",
            target: path.language,
            rank: "trained",
            source: "Warden",
          },
        ],
      };
  }
  const bonuses: TrainingView["bonuses"] = {};
  const scores =
    "kind" in sheet
      ? calculatePartialCharacter(
          partialTotals(sheet.baseAbilities, sheet.origin, sheet.levels),
          sheet.initiative,
        ).modifiers
      : Object.fromEntries(
          Object.entries(calculateCharacter(sheet.input).abilities).map(
            ([key, row]) => [key, row.modifier.value],
          ),
        );
  const level =
    "kind" in sheet ? sheet.levels?.length : sheet.input.levels.length;
  for (const { category, target } of [...book.entries, ...book.grants]) {
    if (category === "skill" || category === "save")
      bonuses[category + ":" + target] = trainingBonus(
        book,
        category,
        target,
        scores,
        level,
      );
  }
  return { ...book, bonuses };
}
export function isTrainingEdit(value: unknown): value is TrainingEdit {
  if (!value || typeof value !== "object" || !("action" in value)) return false;
  const id = "id" in value && typeof value.id === "string";
  if (value.action === "remove") return id;
  if (
    value.action === "correct"
      ? !id
      : value.action !== "gain" && value.action !== "record"
  )
    return false;
  if (!("value" in value)) return false;
  const row = value.value;
  return (
    !!row &&
    typeof row === "object" &&
    "category" in row &&
    ["skill", "save", "tool", "language", "other"].includes(
      String(row.category),
    ) &&
    "rank" in row &&
    ["none", "half", "trained", "expertise"].includes(String(row.rank)) &&
    "target" in row &&
    typeof row.target === "string" &&
    (!("source" in row) || typeof row.source === "string")
  );
}
