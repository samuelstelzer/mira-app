import {
  abilities,
  array,
  integer,
  InvalidResponse,
  object,
  text,
  unique,
  uuid,
} from "./validation";

function armorAdjustment(value: unknown) {
  const data = object(value, ["kind", "value", "source"]);
  const kind = data.kind;
  if (kind !== "total" && kind !== "modifier") throw new InvalidResponse();
  const source = "source" in data ? text(data.source) : undefined;
  if (
    source !== undefined &&
    ([...source].length > 120 ||
      source.trim() !== source ||
      /[\r\n\u2028\u2029]/.test(source))
  )
    throw new InvalidResponse();
  return {
    kind,
    value: integer(data.value),
    ...(source ? { source } : {}),
  } as const;
}
function baseAbilities(value: unknown) {
  const scores = object(value, abilities);
  return {
    strength: integer(scores.strength, 1),
    dexterity: integer(scores.dexterity, 1),
    constitution: integer(scores.constitution, 1),
    intelligence: integer(scores.intelligence, 1),
    wisdom: integer(scores.wisdom, 1),
    charisma: integer(scores.charisma, 1),
  };
}

function selections(value: unknown) {
  const choices = object(value, ["abilityScoreIncrease"]);
  const scores = object(choices.abilityScoreIncrease, abilities);
  if (!Object.keys(scores).length) throw new InvalidResponse();
  const abilityScoreIncrease: Partial<ReturnType<typeof baseAbilities>> = {};
  for (const key of abilities)
    if (key in scores) abilityScoreIncrease[key] = integer(scores[key], 1);
  return { abilityScoreIncrease };
}

function classSpells(value: unknown) {
  const spells = array(value);
  if (!spells.length) throw new InvalidResponse();
  return spells.map((row) => {
    const spell = object(row, ["grantKey", "spellId", "prepared"]);
    const grantKey = text(spell.grantKey);
    if (
      !/^[a-z][a-zA-Z0-9]*$/.test(grantKey) ||
      typeof spell.prepared !== "boolean"
    )
      throw new InvalidResponse();
    return { grantKey, spellId: text(spell.spellId), prepared: spell.prepared };
  });
}
function level(source: Record<string, unknown>) {
  const id = uuid(source.id);
  const classId = text(source.classId);
  if (!("selections" in source)) {
    if ("subclass" in source) throw new InvalidResponse();
    return { id, classId };
  }
  const choice = object(source.selections, [
    "feat",
    "spells",
    "subclass",
    "technique",
  ]);
  const subclass = "subclass" in choice ? text(choice.subclass) : undefined;
  const classTechnique =
    "technique" in choice ? text(choice.technique) : undefined;
  const technique =
    "subclass" in source
      ? text(
          object(object(source.subclass, ["selections"]).selections, [
            "technique",
          ]).technique,
        )
      : undefined;
  const specialization =
    subclass || classTechnique || technique
      ? { levelId: id, subclass, classTechnique, technique }
      : undefined;
  if (!Object.keys(choice).length) throw new InvalidResponse();
  const spells = "spells" in choice ? classSpells(choice.spells) : undefined;
  if (!("feat" in choice))
    return { id, classId, specialization, selections: { spells } };
  const feat = object(choice.feat, ["id", "featId", "selections"]);
  return {
    id,
    classId,
    specialization,
    selections: {
      spells,
      feat: {
        id: uuid(feat.id),
        featId: text(feat.featId),
        selections: selections(feat.selections),
      },
    },
  };
}
function historicalValue(value: unknown, minimum: number) {
  return value === "unknown" ? ("unknown" as const) : integer(value, minimum);
}
function health(value: unknown) {
  const data = object(value, ["current", "temporary", "temporaryExpiry"]);
  const expiry = data.temporaryExpiry;
  if (
    "temporaryExpiry" in data &&
    expiry !== "shortRest" &&
    expiry !== "longRest"
  )
    throw new InvalidResponse();
  return {
    current: "current" in data ? integer(data.current, 0) : undefined,
    temporary: "temporary" in data ? integer(data.temporary, 0) : undefined,
    temporaryExpiry:
      expiry === "shortRest" || expiry === "longRest" ? expiry : undefined,
  } as const;
}
function hitPointBonus(value: unknown) {
  const data = object(value, ["once", "perLevel"]);
  return {
    once: "once" in data ? integer(data.once, 1) : undefined,
    perLevel: "perLevel" in data ? integer(data.perLevel, 1) : undefined,
  };
}

function method(data: Record<string, unknown>): { hitPointMethod?: "fixed" } {
  if (!("hitPointMethod" in data)) return {};
  if (data.hitPointMethod !== "fixed" || data.hitPointRoll === "unknown")
    throw new InvalidResponse();
  return { hitPointMethod: "fixed" as const };
}
export function recordedLevels(raw: unknown, saved = false) {
  const result = array(raw).map((value, index) => {
    const row = object(
      value,
      index
        ? [
            "id",
            "classId",
            ...(saved ? ["selections", "subclass"] : []),
            "hitPointMethod",
            "hitPointRoll",
            "hitPointRollAdjustment",
          ]
        : ["id", "classId"],
    );
    return {
      ...level(row),
      ...(index
        ? {
            ...method(row),
            hitPointRoll: historicalValue(row.hitPointRoll, 1),
            hitPointRollAdjustment: historicalValue(
              row.hitPointRollAdjustment,
              0,
            ),
          }
        : {}),
    };
  });
  if (!result.length) throw new InvalidResponse();
  unique(result);
  if (result.some((entry) => entry.selections?.spells))
    throw new InvalidResponse();
  unique(
    result.flatMap((entry) =>
      entry.selections?.feat ? [entry.selections.feat] : [],
    ),
  );
  return result;
}
function levels(value: unknown) {
  const [first, ...later] = array(value);
  const fields = ["id", "classId", "selections", "subclass"];
  const initial = level(object(first, fields));
  const rest = later.map((row) => {
    const data = object(row, [
      ...fields,
      "hitPointMethod",
      "hitPointRoll",
      "hitPointRollAdjustment",
    ]);
    return {
      ...level(data),
      ...method(data),
      hitPointRoll: historicalValue(data.hitPointRoll, 1),
      hitPointRollAdjustment: historicalValue(data.hitPointRollAdjustment, 0),
    };
  });
  const entries = [initial, ...rest] as const;
  unique(entries);
  unique(
    entries.flatMap(({ selections }) =>
      selections?.feat ? [selections.feat] : [],
    ),
  );
  unique(
    entries.flatMap(({ classId, selections }) =>
      (selections?.spells ?? []).map(({ grantKey }) => ({
        id: JSON.stringify([classId, grantKey]),
      })),
    ),
  );
  return entries;
}

function readOrigin(raw: unknown) {
  const origin = object(raw, ["creationRules", "species", "background"]);
  const species = object(origin.species, ["speciesId", "selections"]);
  const background = object(origin.background, [
    "backgroundId",
    "selections",
    "featId",
  ]);
  const rules = origin.creationRules;
  if (rules !== "2014" && rules !== "2024") throw new InvalidResponse();
  if (rules === "2014" ? "selections" in background : "selections" in species)
    throw new InvalidResponse();
  const source = rules === "2014" ? species : background;
  return {
    creationRules: rules,
    speciesId: text(species.speciesId),
    backgroundId: text(background.backgroundId),
    featId: "featId" in background ? text(background.featId) : undefined,
    increases:
      "selections" in source
        ? selections(source.selections).abilityScoreIncrease
        : {},
  } as const;
}
function training(raw: unknown) {
  const record = object(raw, ["entries", "grants"]);
  function value(row: Record<string, unknown>) {
    const { category, rank } = row;
    if (
      category !== "tool" &&
      category !== "skill" &&
      category !== "save" &&
      category !== "language" &&
      category !== "other"
    )
      throw new InvalidResponse();
    if (
      rank !== "trained" &&
      rank !== "expertise" &&
      rank !== "half" &&
      rank !== "none"
    )
      throw new InvalidResponse();
    return {
      category,
      rank,
      target: text(row.target),
      source: "source" in row ? text(row.source) : undefined,
    } as const;
  }
  const keys = ["category", "target", "rank", "source"];
  const entries = array(record.entries).map((item) => {
    const row = object(item, [...keys, "id", "acquired"]);
    if (typeof row.acquired !== "boolean") throw new InvalidResponse();
    return { ...value(row), id: uuid(row.id), acquired: row.acquired };
  });
  unique(entries);
  const grants = array(record.grants).map((item) => {
    const row = object(item, keys);
    return { ...value(row), source: text(row.source) };
  });
  return { entries, grants };
}
function paperHealth(row: Record<string, unknown>) {
  if (!("recordedMaximum" in row) && !("health" in row)) return {};
  const recordedMaximum = integer(row.recordedMaximum, 1);
  const points = health(row.health);
  if (points.current === undefined || points.current > recordedMaximum)
    throw new InvalidResponse();
  return { recordedMaximum, health: { ...points, current: points.current } };
}
export function characterDocument(value: unknown) {
  if (value && typeof value === "object" && "kind" in value) {
    const row = object(value, [
      "name",
      "recordedMaximum",
      "health",
      "kind",
      "baseAbilities",
      "origin",
      "training",
      "levels",
    ]);
    if (row.kind !== "partial" || !text(row.name).trim())
      throw new InvalidResponse();
    const scores = object(row.baseAbilities, abilities);
    const known: Partial<ReturnType<typeof baseAbilities>> = {};
    for (const key of abilities)
      if (key in scores) known[key] = integer(scores[key], 1);
    return {
      name: text(row.name),
      kind: "partial" as const,
      ...paperHealth(row),
      baseAbilities: known,
      ...("levels" in row ? { levels: recordedLevels(row.levels, true) } : {}),
      ...("training" in row ? { training: training(row.training) } : {}),
      origin: "origin" in row ? readOrigin(row.origin) : undefined,
    };
  }
  const data = object(value, [
    "name",
    "health",
    "hitPointBonus",
    "armorAdjustment",
    "portraitId",
    "illustrationId",
    "baseAbilities",
    "origin",
    "levels",
    "training",
  ]);

  return {
    name: text(data.name),
    health: "health" in data ? health(data.health) : undefined,
    hitPointBonus:
      "hitPointBonus" in data ? hitPointBonus(data.hitPointBonus) : undefined,
    portraitId: "portraitId" in data ? uuid(data.portraitId) : undefined,
    illustrationId:
      "illustrationId" in data ? uuid(data.illustrationId) : undefined,
    baseAbilities: baseAbilities(data.baseAbilities),
    ...("armorAdjustment" in data
      ? { armorAdjustment: armorAdjustment(data.armorAdjustment) }
      : {}),
    origin: readOrigin(data.origin),
    levels: levels(data.levels),
    ...("training" in data ? { training: training(data.training) } : {}),
  };
}

export function inventory(value: unknown) {
  const items = array(value).map((entry) => {
    const item = object(entry, [
      "id",
      "definitionId",
      "origin",
      "quantity",
      "localName",
      "basis",
      "equipmentBasis",
      "equipped",
      "attuned",
    ]);
    if (
      (item.origin !== "homebrew" && item.origin !== "compendium") ||
      integer(item.quantity, 1) > 2147483647 ||
      ("basis" in item && !/^[a-f0-9]{64}$/.test(text(item.basis))) ||
      ("equipmentBasis" in item &&
        !/^[a-f0-9]{64}$/.test(text(item.equipmentBasis))) ||
      typeof item.attuned !== "boolean" ||
      typeof item.equipped !== "boolean"
    )
      throw new InvalidResponse();
    return {
      id: uuid(item.id),
      definitionId: text(item.definitionId),
      origin: item.origin,
      quantity: integer(item.quantity, 1),
      localName: "localName" in item ? text(item.localName) : undefined,
      basis: "basis" in item ? text(item.basis) : undefined,
      equipmentBasis:
        "equipmentBasis" in item ? text(item.equipmentBasis) : undefined,
      attuned: item.attuned,
      equipped: item.equipped,
    };
  });
  unique(items);
  return items;
}
