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
  if (!("selections" in source)) return { id, classId };
  const choice = object(source.selections, ["feat", "subclass", "spells"]);
  if (!Object.keys(choice).length) throw new InvalidResponse();
  const subclass = "subclass" in choice ? text(choice.subclass) : undefined;
  const spells = "spells" in choice ? classSpells(choice.spells) : undefined;
  if (!("feat" in choice))
    return { id, classId, selections: { spells, subclass } };
  const feat = object(choice.feat, ["id", "featId", "selections"]);
  return {
    id,
    classId,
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
function levels(value: unknown) {
  const [first, ...later] = array(value);
  const fields = ["id", "classId", "selections"];
  const initial = level(object(first, fields));
  const rest = later.map((row) => {
    const data = object(row, [
      ...fields,
      "hitPointRoll",
      "hitPointRollAdjustment",
    ]);
    return {
      ...level(data),
      hitPointRoll: integer(data.hitPointRoll, 1),
      hitPointRollAdjustment: integer(data.hitPointRollAdjustment, 0),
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
  const data = object(value, [
    "name",
    "portraitId",
    "illustrationId",
    "baseAbilities",
    "origin",
    "levels",
    "counters",
    "hitDiceRecovery",
    "hitDice",
    "slotBalances",
  ]);
  const origin = object(data.origin, [
    "creationRules",
    "species",
    "background",
  ]);
  const species = object(origin.species, ["speciesId"]);
  const background = object(origin.background, ["backgroundId", "selections"]);
  if ("hitDiceRecovery" in data && data.hitDiceRecovery !== "long")
    throw new InvalidResponse();
  if (origin.creationRules !== "2024") throw new InvalidResponse();
  return {
    name: text(data.name),
    portraitId: "portraitId" in data ? uuid(data.portraitId) : undefined,
    illustrationId:
      "illustrationId" in data ? uuid(data.illustrationId) : undefined,
    baseAbilities: baseAbilities(data.baseAbilities),
    origin: {
      creationRules: "2024" as const,
      species: { speciesId: text(species.speciesId) },
      background: {
        backgroundId: text(background.backgroundId),
        selections: selections(background.selections),
      },
    },
    levels: levels(data.levels),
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
