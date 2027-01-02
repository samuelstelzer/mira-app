import type { ArmorAdjustment, RecordedLevel } from "./character.ts";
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
  armorAdjustment?: ArmorAdjustment | null;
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
  | {
      kind: "levels";
      specialization?: {
        levelId: string;
        subclass?: string;
        technique?: string;
        classTechnique?: string;
      };
      levels: RecordedLevel[];
      increase?: { levelId: string; values: ScoreChange["baseAbilities"] };
    }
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
    armorAdjustment?: ArmorAdjustment;
    levels?: (RecordedLevel & {
      subclass?: { selections: { technique: string } };
      selections?: {
        subclass?: string;
        technique?: string;
        feat?: { id: string; featId?: string };
        spells?: unknown;
      };
    })[];
    baseAbilities: Record<string, number | undefined>;
  },
  change: Exclude<CharacterChange, { kind: "training" | "gain" }>,
  operation?: string,
) {
  const { name, ...rest } = document;
  if (!name.trim()) throw Error("Missing character name");
  if (change.kind === "levels") {
    const saved = document.levels ?? [];
    if (change.levels.length < saved.length) return;
    const levels = [];
    if (
      change.increase &&
      (!operation ||
        change.levels.filter(
          (row) => row.classId === "core:class:ranger:2024",
        )[3]?.id !== change.increase.levelId)
    )
      return;
    const path = change.specialization;
    if (
      path &&
      change.levels.filter((row) => row.classId === "core:class:ranger:2024")[2]
        ?.id !== path.levelId
    )
      return;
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
      if (change.increase?.levelId === row.id && operation) {
        const { feat, ...others } = prior?.selections ?? {};
        const featId = "core:feat:ability-score-improvement:2024";
        if (feat && feat.featId !== featId) return;
        const selections = {
          ...others,
          ...(Object.keys(change.increase.values).length
            ? {
                feat: {
                  id: feat?.id ?? operation,
                  featId,
                  selections: { abilityScoreIncrease: change.increase.values },
                },
              }
            : {}),
        };
        if (Object.keys(selections).length) level.selections = selections;
        else delete level.selections;
      }
      if (path?.levelId === row.id) {
        const answers = { ...level.selections };
        if (path.subclass) answers.subclass = path.subclass;
        else delete answers.subclass;
        if (path.classTechnique) answers.technique = path.classTechnique;
        else delete answers.technique;
        if (Object.keys(answers).length) level.selections = answers;
        else delete level.selections;
        if (path.technique)
          level.subclass = { selections: { technique: path.technique } };
        else delete level.subclass;
      }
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
  if (change.armorAdjustment !== undefined) {
    if ("kind" in document) return;
    if (change.armorAdjustment === null) delete rest.armorAdjustment;
    else rest.armorAdjustment = change.armorAdjustment;
  }
  return { ...rest, baseAbilities: change.baseAbilities };
}
