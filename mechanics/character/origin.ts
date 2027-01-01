import type { Ability, AbilityScores } from "@mira/creature-mechanics";
type Scores = Partial<AbilityScores>;
export interface OriginOption {
  id: string;
  type: "species" | "background" | "feat";
  edition: string;
  speedFeet?: number;
  darkvision?: boolean;
}
export interface OriginChoice {
  creationRules: "2014" | "2024";
  speciesId: string;
  backgroundId: string;
  increases: Scores;
  featId?: string;
}
interface IncreaseRule {
  abilities: readonly Ability[];
  allowedDistributions: readonly (readonly number[])[];
  maximum: number;
}
export function checkIncrease(
  rule: IncreaseRule,
  increases: Scores,
  permanent: Scores,
) {
  const keys = Object.keys(increases) as Ability[];
  if (!keys.length) return "open";
  if (keys.some((key) => !rule.abilities.includes(key))) return "ability";
  const pattern = (values: readonly number[]) =>
    [...values].sort((a, b) => a - b).join(",");
  if (
    !rule.allowedDistributions.some(
      (row) => pattern(row) === pattern(Object.values(increases)),
    )
  )
    return "distribution";
  for (const key of keys) {
    const before = permanent[key];
    if (before !== undefined && before + (increases[key] ?? 0) > rule.maximum)
      return "limit";
  }
  if (keys.some((key) => permanent[key] === undefined)) return "unverified";
}
const all: Ability[] = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
];
// These choices describe the synthetic core C and origin A definitions only.
export function assessOrigin(
  options: readonly OriginOption[],
  choice: OriginChoice,
  base: Scores,
) {
  const { speciesId, backgroundId, creationRules, increases, featId } = choice;
  const modern = creationRules === "2024";
  const species = options.find(
    (option) => option.type === "species" && option.id === speciesId,
  );
  const background = options.find(
    (option) => option.type === "background" && option.id === backgroundId,
  );
  const guide = background?.id === "core:background:guide:2024";
  const offerFeat = modern && !guide;
  const rule: IncreaseRule = {
    abilities: modern && guide ? ["dexterity", "constitution", "wisdom"] : all,
    allowedDistributions: modern
      ? guide
        ? [[2, 1]]
        : [
            [2, 1],
            [1, 1, 1],
          ]
      : [[2, 1, 1]],
    maximum: 20,
  };
  function issue() {
    if (!speciesId || !backgroundId) return "open";
    if (!species || !background) return "missing";
    if (!modern && species.edition === "2024") return "speciesEdition";
    if (!modern && background.edition === "2024") return "backgroundEdition";
    if (
      featId &&
      (!offerFeat ||
        featId !== "origin:feat:watchful:2024" ||
        !options.some(
          (option) => option.type === "feat" && option.id === featId,
        ))
    )
      return "feat";
    if (!modern && Object.keys(increases).length && increases.charisma !== 2)
      return "charisma";
    return checkIncrease(rule, increases, base);
  }
  return {
    issue: issue(),
    limitKey: all.find(
      (key) =>
        increases[key] !== undefined &&
        base[key] !== undefined &&
        base[key] + increases[key] > rule.maximum,
    ),
    offerFeat,
    darkvision: species?.darkvision ?? false,
    speedFeet: species?.speedFeet,
    source: modern ? ("background" as const) : ("species" as const),
    rule,
  };
}
// The pilot's synthetic ranger grants this choice at class level four.
// Inputs are the permanent scores before that level, never the equipped totals.
export function assessLevelIncrease(
  levels: readonly { id: string; classId: string }[],
  before: Scores,
  increases: Scores,
) {
  const grant = levels.filter(
    (row) => row.classId === "core:class:ranger:2024",
  )[3];
  const rule: IncreaseRule = {
    abilities: ["dexterity", "constitution", "wisdom"],
    allowedDistributions: [[2], [1, 1]],
    maximum: 20,
  };
  const limitKey = rule.abilities.find(
    (key) =>
      before[key] !== undefined &&
      before[key] + (increases[key] ?? 0) > rule.maximum &&
      !!increases[key],
  );
  return {
    levelId: grant?.id,
    rule,
    before,
    limitKey,
    issue: grant ? checkIncrease(rule, increases, before) : "source",
  };
}
export function partialTotals(
  base: Scores,
  origin?: OriginChoice,
  levels?: readonly { feat?: { abilityScoreIncrease: Scores } }[],
) {
  const scores = { ...base };
  for (const key of all) {
    const value = base[key];
    if (value !== undefined)
      scores[key] =
        value +
        (origin?.increases[key] ?? 0) +
        (levels?.reduce(
          (sum, row) => sum + (row.feat?.abilityScoreIncrease[key] ?? 0),
          0,
        ) ?? 0);
  }
  return scores;
}
