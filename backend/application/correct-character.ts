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
  document: { name: string; baseAbilities: Record<string, number | undefined> },
  change: Exclude<CharacterChange, { kind: "training" }>,
) {
  const { name, ...rest } = document;
  if (!name.trim()) throw Error("Missing character name");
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
