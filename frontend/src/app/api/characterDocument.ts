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
  const choice = object(source.selections, ["feat", "spells"]);
  if (!Object.keys(choice).length) throw new InvalidResponse();
  const spells = "spells" in choice ? classSpells(choice.spells) : undefined;
  if (!("feat" in choice)) return { id, classId, selections: { spells } };
  const feat = object(choice.feat, ["id", "featId", "selections"]);
  return {
    id,
    classId,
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

function favorites(value: unknown) {
  return array(value).map((entry) => {
    const row = object(entry, ["spellId", "source"]);
    const raw = object(row.source, [
      "type",
      "grantKey",
      "classId",
      "acquisitionId",
    ]);
    const grantKey = text(raw.grantKey);
    if (!/^[a-z][a-zA-Z0-9]*$/.test(grantKey)) throw new InvalidResponse();
    const spellId = text(row.spellId);
    if (raw.type === "feat" && !("classId" in raw))
      return {
        spellId,
        source: {
          type: "feat" as const,
          acquisitionId: uuid(raw.acquisitionId),
          grantKey,
        },
      };
    if (raw.type === "class" && !("acquisitionId" in raw))
      return {
        spellId,
        source: {
          type: "class" as const,
          classId: text(raw.classId),
          grantKey,
        },
      };
    throw new InvalidResponse();
  });
}
export function characterDocument(value: unknown) {
  const data = object(value, [
    "name",
    "portraitId",
    "illustrationId",
    "baseAbilities",
    "favoriteSpells",
    "origin",
    "levels",
  ]);
  const origin = object(data.origin, [
    "creationRules",
    "species",
    "background",
  ]);
  const species = object(origin.species, ["speciesId"]);
  const background = object(origin.background, ["backgroundId", "selections"]);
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
    favoriteSpells:
      "favoriteSpells" in data ? favorites(data.favoriteSpells) : [],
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
