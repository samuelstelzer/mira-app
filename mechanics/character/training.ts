import { proficiencyBonus } from "./levels.ts";
import type { Ability, AbilityScores } from "@mira/creature-mechanics";
export interface TrainingValue {
  category: "skill" | "save" | "tool" | "other" | "language";
  target: string;
  rank: "none" | "half" | "trained" | "expertise";
  source?: string;
}
export interface Training {
  entries: (TrainingValue & { id: string; acquired: boolean })[];
  grants: (TrainingValue & { source: string })[];
}
export type TrainingEdit =
  | { action: "record" | "gain"; value: TrainingValue }
  | { action: "correct"; id: string; value: TrainingValue }
  | { action: "remove"; id: string };
const skills: Record<string, Ability> = {
  acrobatics: "dexterity",
  animalHandling: "wisdom",
  arcana: "intelligence",
  athletics: "strength",
  deception: "charisma",
  history: "intelligence",
  insight: "wisdom",
  intimidation: "charisma",
  investigation: "intelligence",
  medicine: "wisdom",
  nature: "intelligence",
  perception: "wisdom",
  performance: "charisma",
  persuasion: "charisma",
  religion: "intelligence",
  sleightOfHand: "dexterity",
  stealth: "dexterity",
  survival: "wisdom",
};
const saves: Ability[] = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
];
const key = (entry: TrainingValue) =>
  entry.category + ":" + entry.target.trim().normalize("NFC").toLowerCase();
function validate(entry: TrainingValue) {
  const { category, target, rank, source } = entry;
  if (
    !target.trim() ||
    target.trim() !== target ||
    target.length > 120 ||
    (source !== undefined &&
      (!source.trim() || source.trim() !== source || source.length > 120))
  )
    throw Error("Invalid training label");
  if (category === "skill" && !Object.hasOwn(skills, target))
    throw Error("Unknown skill");
  if (category === "save" && !saves.some((save) => save === target))
    throw Error("Unknown save");
  if (
    (category === "save" || category === "language" || category === "other") &&
    rank !== "trained"
  )
    throw Error("Invalid rank");
}
export function checkTraining(book: Training) {
  const names = new Set<string>(),
    ids = new Set<string>();
  for (const entry of book.entries) {
    validate(entry);
    if (names.has(key(entry)) || ids.has(entry.id))
      throw Error("Duplicate training");
    names.add(key(entry));
    ids.add(entry.id);
  }
  for (const grant of book.grants) validate(grant);
}
export function editTraining(
  book: Training,
  edit: TrainingEdit,
  operation: string,
): Training {
  const entries = book.entries.slice();
  if ("id" in edit) {
    const index = entries.findIndex((entry) => entry.id === edit.id);
    const previous = entries[index];
    if (!previous) throw Error("Unknown entry");
    if (edit.action === "remove") entries.splice(index, 1);
    else
      entries[index] = {
        ...edit.value,
        id: previous.id,
        acquired: previous.acquired,
      };
  } else
    entries.push({
      ...edit.value,
      id: operation,
      acquired: edit.action === "gain",
    });
  const next = { entries, grants: book.grants };
  checkTraining(next);
  return next;
}
export function trainingBonus(
  book: Training,
  category: "skill" | "save",
  target: string,
  modifiers: Partial<AbilityScores>,
  level?: number,
) {
  const ability =
    category === "save"
      ? saves.find((key) => key === target)
      : Object.hasOwn(skills, target)
        ? skills[target]
        : undefined;
  const mod = ability && modifiers[ability];
  if (mod === undefined) return;
  const ranks = { none: 0, half: 0.5, trained: 1, expertise: 2 };
  const multiplier = Math.max(
    0,
    ...[...book.entries, ...book.grants]
      .filter((entry) => entry.category === category && entry.target === target)
      .map((entry) => ranks[entry.rank]),
  );
  if (!multiplier) return mod;
  const proficiency = proficiencyBonus(level);
  if (proficiency === undefined) return;
  return mod + Math.floor(multiplier * proficiency);
}
