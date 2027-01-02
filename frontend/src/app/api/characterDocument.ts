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
    (classId === "core:class:ranger:2024" && subclass) ||
    classTechnique ||
    technique
      ? { levelId: id, subclass, classTechnique, technique }
      : undefined;
  if (!Object.keys(choice).length) throw new InvalidResponse();

  const spells = "spells" in choice ? classSpells(choice.spells) : undefined;
  if (!("feat" in choice))
    return { id, classId, specialization, selections: { spells, subclass } };
  const feat = object(choice.feat, ["id", "featId", "selections"]);
  return {
    id,
    classId,
    specialization,
    selections: {
      spells,
      subclass,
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
function slotBalances(value: unknown) {
  const balances = array(value).map((entry) => {
    const data = object(entry, ["rank", "remaining", "pactSourceId"]);
    const rank = integer(data.rank, 1);
    if (rank > 9) throw new InvalidResponse();
    return {
      rank,
      remaining: integer(data.remaining, 0),
      pactSourceId:
        "pactSourceId" in data ? text(data.pactSourceId) : undefined,
    };
  });
  unique(
    balances.map(({ rank, pactSourceId }) => ({
      id: JSON.stringify([pactSourceId, rank]),
    })),
  );
  return balances;
}
function counterText(value: unknown) {
  const names = object(value, ["de", "en"]);
  return { de: text(names.de), en: text(names.en) };
}
function units(value: unknown, minimum: number) {
  const result = integer(value, minimum);
  if (result > 2147483647) throw new InvalidResponse();
  return result;
}
function counters(value: unknown) {
  const pools = array(value).map((entry) => {
    const data = object(entry, [
      "sourceId",
      "key",
      "source",
      "name",
      "description",
      "unit",
      "minimum",
      "maximum",
      "remaining",
      "recovery",
      "links",
    ]);
    const { unit, recovery } = data;
    if (
      (unit !== "points" && unit !== "uses") ||
      (recovery !== "long" && recovery !== "shortOrLong")
    )
      throw new InvalidResponse();
    const maximum = units(data.maximum, 1);
    const minimum = "minimum" in data ? units(data.minimum, 0) : 0;
    const remaining =
      "remaining" in data ? units(data.remaining, minimum) : undefined;
    if (minimum > maximum || (remaining !== undefined && remaining > maximum))
      throw new InvalidResponse();
    const links = array(data.links).map((row) => {
      const link = object(row, ["key", "name", "cost", "itemId"]);
      return {
        key: text(link.key),
        name: counterText(link.name),
        cost: units(link.cost, 1),
        itemId: "itemId" in link ? uuid(link.itemId) : undefined,
      };
    });
    unique(links.map((l) => ({ id: l.key })));
    return {
      sourceId: text(data.sourceId),
      key: text(data.key),
      source: counterText(data.source),
      name: counterText(data.name),
      description: counterText(data.description),
      unit,
      maximum,
      minimum,
      remaining,
      recovery,
      links,
    } as const;
  });
  unique(pools.map((p) => ({ id: JSON.stringify([p.sourceId, p.key]) })));
  return pools;
}
function hitDice(value: unknown) {
  const dice = array(value).map((entry) => {
    const data = object(entry, ["classId", "die", "remaining"]);
    return {
      classId: text(data.classId),
      die: integer(data.die, 1),
      remaining: integer(data.remaining, 0),
    };
  });
  unique(dice.map((d) => ({ id: d.classId })));
  return dice;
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
    "counters",
    "hitDiceRecovery",
    "hitDice",
    "slotBalances",
    "training",
  ]);

  if ("hitDiceRecovery" in data && data.hitDiceRecovery !== "long")
    throw new InvalidResponse();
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
    counters: "counters" in data ? counters(data.counters) : undefined,
    hitDiceRecovery: "hitDiceRecovery" in data ? ("long" as const) : undefined,
    hitDice: "hitDice" in data ? hitDice(data.hitDice) : undefined,
    slotBalances:
      "slotBalances" in data ? slotBalances(data.slotBalances) : undefined,
  };
}

export function inventory(value: unknown) {
  const items = array(value).map((entry) => {
    const item = object(entry, [
      "id",
      "definitionId",
      "origin",
      "quantity",
      "equipped",
      "attuned",
    ]);
    if (
      (item.origin !== "homebrew" && item.origin !== "compendium") ||
      item.quantity !== 1 ||
      typeof item.attuned !== "boolean" ||
      typeof item.equipped !== "boolean"
    )
      throw new InvalidResponse();
    return {
      id: uuid(item.id),
      definitionId: text(item.definitionId),
      origin: item.origin,
      quantity: item.quantity,
      attuned: item.attuned,
      equipped: item.equipped,
    };
  });
  unique(items);
  return items;
}
