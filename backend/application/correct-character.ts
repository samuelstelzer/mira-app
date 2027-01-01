import type { RecordedLevel } from "./character.ts";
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
type ScoreChange = {
  kind: "scores";
  baseAbilities: Partial<
    Record<
      | "strength"
      | "dexterity"
      | "constitution"
      | "intelligence"
      | "wisdom"
      | "charisma",
      number
    >
  >;
};
export type CharacterChange =
  | {
      kind: "gain";
      level: {
        id: string;
        classId: string;
        hitPointMethod?: "fixed";
        hitPointRoll: number;
      };
    }
  | { kind: "levels"; levels: RecordedLevel[] }
  | { kind: "training"; edit: TrainingEdit }
  | ScoreChange
  | {
      kind: "origin";
      choice: {
        creationRules: "2014" | "2024";
        speciesId: string;
        backgroundId: string;
        increases: ScoreChange["baseAbilities"];
        featId?: string;
      };
    };
export type CorrectionOutcome = "saved" | "invalid" | "conflict";
export type CharacterCorrection = (request: {
  browser: string;
  token: string;
  session: string;
  target: string;
  input: { operation: string; basis: string; change: CharacterChange };
}) => Promise<CorrectionOutcome | "unauthorized" | "denied">;

export function correctDocument(
  document: {
    name: string;
    levels?: (RecordedLevel & { selections?: unknown })[];
    baseAbilities: Record<string, number | undefined>;
  },
  change: Exclude<CharacterChange, { kind: "training" | "gain" }>,
) {
  const { name, ...rest } = document;
  if (!name.trim()) throw Error("Missing character name");
  if (change.kind === "levels") {
    const saved = document.levels ?? [];
    if (change.levels.length < saved.length) return;
    const levels = [];
    const previous = new Map<string, number>(),
      proposed = new Map<string, number>();
    for (const [index, row] of change.levels.entries()) {
      const prior = saved[index];
      if (prior)
        previous.set(prior.classId, (previous.get(prior.classId) ?? 0) + 1);
      proposed.set(row.classId, (proposed.get(row.classId) ?? 0) + 1);
      if (
        prior &&
        (row.id !== prior.id ||
          (prior.selections &&
            (prior.classId !== row.classId ||
              previous.get(row.classId) !== proposed.get(row.classId))))
      )
        return;
      const level = { ...prior, ...row };
      if (!row.hitPointMethod) delete level.hitPointMethod;
      levels.push(level);
    }
    return { ...rest, levels };
  }
  if (change.kind === "origin") {
    const { creationRules, speciesId, backgroundId, increases, featId } =
      change.choice;
    const selections = Object.keys(increases).length
      ? { abilityScoreIncrease: increases }
      : undefined;
    return {
      ...rest,
      origin: {
        creationRules,
        species: {
          speciesId,
          selections: creationRules === "2014" ? selections : undefined,
        },
        background: {
          backgroundId,
          selections: creationRules === "2024" ? selections : undefined,
          featId,
        },
      },
    };
  }
  return { ...rest, baseAbilities: change.baseAbilities };
}
