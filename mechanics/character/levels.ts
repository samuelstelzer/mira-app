import { abilityModifier } from "@mira/creature-mechanics";
export interface LevelEntry {
  id: string;
  classId: string;
  hitPointMethod?: "fixed";
  hitPointRoll?: number | "unknown";
  hitPointRollAdjustment?: number | "unknown";
}
export interface ClassDie {
  id: string;
  hitDie: number;
}

// The explicit synthetic selection is core C with paths A. Never infer a class from its ID.
export const standardClasses = [
  {
    id: "core:class:ranger:2024",
    hitDie: 10,
    de: "Waldläufer",
    en: "Ranger",
    first: "trail",
    fifth: "attack",
  },
  {
    id: "paths:class:paladin:2024",
    hitDie: 10,
    de: "Paladin",
    en: "Paladin",
    first: "oath",
    fifth: "attack",
  },
  {
    id: "paths:class:warlock:2024",
    hitDie: 8,
    de: "Hexenmeister",
    en: "Warlock",
    first: "pact",
    fifth: "invocation",
  },
  {
    id: "paths:class:rogue:2024",
    hitDie: 8,
    de: "Schurke",
    en: "Rogue",
    first: "stealth",
    fifth: "dodge",
  },
] as const;

export function availableClasses(
  available: readonly ClassDie[] = standardClasses,
) {
  return standardClasses.filter((c) =>
    available.some((o) => o.id === c.id && o.hitDie === c.hitDie),
  );
}
export function proficiencyBonus(level?: number) {
  if (!level || level < 1 || !Number.isSafeInteger(level)) return;
  return Math.min(6, 2 + Math.floor((level - 1) / 4));
}
export function summarizeLevels(
  levels: readonly LevelEntry[],
  options: readonly ClassDie[],
) {
  const classes = new Map<string, { id: string; count: number; die: number }>();
  const grants: { classId: string; level: number; key: string }[] = [];
  const ids = new Set<string>();
  const fixed: { level: number; amount: number }[] = [];
  let unknown = 0;
  for (const [index, row] of levels.entries()) {
    const {
      id,
      classId,
      hitPointRoll: roll,
      hitPointRollAdjustment: adjustment,
    } = row;
    const option = options.find((entry) => entry.id === classId);
    if (
      !option ||
      !Number.isSafeInteger(option.hitDie) ||
      option.hitDie < 1 ||
      !id ||
      ids.has(id)
    )
      throw Error("Invalid level or class");
    ids.add(id);
    if (!index) {
      if (
        roll !== undefined ||
        adjustment !== undefined ||
        row.hitPointMethod !== undefined
      )
        throw Error("Unexpected starting roll");
    } else {
      if (
        roll !== "unknown" &&
        (roll === undefined ||
          !Number.isSafeInteger(roll) ||
          roll < 1 ||
          roll > option.hitDie)
      )
        throw Error("Invalid roll");
      if (
        adjustment !== "unknown" &&
        (adjustment === undefined ||
          !Number.isSafeInteger(adjustment) ||
          adjustment < 0)
      )
        throw Error("Invalid adjustment");
      if (row.hitPointMethod !== undefined) {
        if (row.hitPointMethod !== "fixed" || roll === "unknown")
          throw Error("Missing fixed amount");
        fixed.push({ level: index + 1, amount: roll });
      }
      if (roll === "unknown" || adjustment === "unknown") unknown++;
    }
    const entry = classes.get(classId) ?? {
      id: classId,
      count: 0,
      die: option.hitDie,
    };
    entry.count++;
    classes.set(classId, entry);
    const profile = standardClasses.find((c) => c.id === classId);
    if (profile && (entry.count === 1 || entry.count === 5))
      grants.push({
        classId,
        level: entry.count,
        key: entry.count === 1 ? profile.first : profile.fifth,
      });
  }
  const total = levels.length;
  return {
    total,
    unknown,
    fixed,
    classes: [...classes.values()],
    grants,
    proficiency: proficiencyBonus(total),
  };
}

export function gainLevel(
  gain: {
    id: string;
    classId: string;
    hitPointMethod?: "fixed";
    hitPointRoll: number;
  },
  classes: readonly ClassDie[],
  permanentScore: number | undefined,
  minimum: number,
) {
  const option = classes.find((c) => c.id === gain.classId);
  const roll = gain.hitPointRoll;
  if (
    !option ||
    !Number.isSafeInteger(roll) ||
    roll < 1 ||
    roll > option.hitDie ||
    permanentScore === undefined
  )
    return;
  const hitPointRollAdjustment = Math.max(
    0,
    minimum - roll - abilityModifier(permanentScore),
  );
  if (!Number.isSafeInteger(hitPointRollAdjustment)) return;
  return { ...gain, hitPointRollAdjustment };
}

// Synthetic choices for the third ranger level of core C. Each reaction
// has its own key even if the two names shown to the player coincide.
export interface Specialization {
  levelId: string;
  subclass?: string;
  technique?: string;
  classTechnique?: string;
}
export function rangerSpecialization(
  levels: readonly { id: string; classId: string }[],
  choice: Specialization,
) {
  const grant = levels.filter(
    (row) => row.classId === "core:class:ranger:2024",
  )[2];
  if (!grant || choice.levelId !== grant.id) return;
  const { subclass, technique, classTechnique } = choice;
  if (
    classTechnique !== undefined &&
    classTechnique !== "trail" &&
    classTechnique !== "watch"
  )
    return;
  if (
    subclass !== undefined &&
    !["warden", "mirror", "scout"].includes(subclass)
  )
    return;
  const required =
    subclass === "warden"
      ? "ward"
      : subclass === "mirror"
        ? "reflect"
        : undefined;
  if (technique !== undefined && technique !== required) return;
  return {
    ...choice,
    required,
    pending: !!required && !technique,
    reaction: technique,
    language: subclass === "warden" ? "Sylvan" : undefined,
    passive: subclass === "scout" ? "explore" : undefined,
  };
}
