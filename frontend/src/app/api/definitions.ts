import {
  ability,
  array,
  integer,
  InvalidResponse,
  object,
  text,
  unique,
  uuid,
} from "./validation";

function armorClass(value: unknown) {
  const formula = object(value, ["base", "modifiers"]);
  const modifiers = array(formula.modifiers).map((entry) => {
    const modifier = object(entry, ["ability", "maximum"]);
    return {
      ability: ability(modifier.ability),
      ...("maximum" in modifier ? { maximum: integer(modifier.maximum) } : {}),
    };
  });
  return { base: integer(formula.base), modifiers };
}
function rule(value: unknown) {
  const data = object(value, [
    "mechanic",
    "default",
    "firstLevel",
    "ability",
    "gainMinimum",
    "unarmored",
  ]);
  const { mechanic } = data;
  switch (mechanic) {
    case "abilityScoreMaximum":
      object(data, ["mechanic", "default"]);
      return { mechanic, default: integer(data.default, 1) } as const;
    case "hitPoints":
      object(data, ["mechanic", "firstLevel", "ability", "gainMinimum"]);
      if (data.firstLevel !== "hitDieMaximum") throw new InvalidResponse();
      return {
        mechanic,
        firstLevel: data.firstLevel,
        ability: ability(data.ability),
        gainMinimum: integer(data.gainMinimum, 1),
      } as const;
    case "armorClass":
      object(data, ["mechanic", "unarmored"]);
      return { mechanic, unarmored: armorClass(data.unarmored) } as const;
    case "initiative":
      object(data, ["mechanic", "ability"]);
      return { mechanic, ability: ability(data.ability) } as const;
    default:
      throw new InvalidResponse();
  }
}

function definition(value: unknown) {
  const entry = object(value, ["id", "type", "origin", "edition", "data"]);
  const id = text(entry.id);
  const { type, origin } = entry;
  if (origin === "homebrew") {
    if (type !== "item" || "edition" in entry) throw new InvalidResponse();
    const data = object(entry.data, ["spells", "speedBonusFeet"]);
    if (array(data.spells).length) throw new InvalidResponse();
    return {
      id: uuid(id),
      origin,
      type,
      data: { speedBonusFeet: integer(data.speedBonusFeet) },
    } as const;
  }
  if (origin !== "compendium") throw new InvalidResponse();
  if (type === "rule") {
    if ("edition" in entry) throw new InvalidResponse();
    return { id, origin, type, data: rule(entry.data) } as const;
  }
  const edition = text(entry.edition);
  switch (type) {
    case "rule-set": {
      const data = object(entry.data, ["rules"]);
      const refs = object(data.rules, [
        "abilityScoreMaximum",
        "hitPoints",
        "armorClass",
        "initiative",
      ]);
      return {
        id,
        origin,
        type,
        edition,
        data: {
          rules: {
            abilityScoreMaximum: text(refs.abilityScoreMaximum),
            hitPoints: text(refs.hitPoints),
            armorClass: text(refs.armorClass),
            initiative: text(refs.initiative),
          },
        },
      } as const;
    }
    case "species":
      return {
        id,
        origin,
        type,
        edition,
        data: {
          speedFeet: integer(object(entry.data, ["speedFeet"]).speedFeet, 0),
        },
      } as const;
    case "class":
      return {
        id,
        origin,
        type,
        edition,
        data: { hitDie: integer(object(entry.data, ["hitDie"]).hitDie, 1) },
      } as const;
    case "background":
    case "feat": {
      const data = object(entry.data, ["abilityScoreIncrease"]);
      const abilityScoreIncrease = array(data.abilityScoreIncrease).map((n) =>
        integer(n, 1),
      );
      if (!abilityScoreIncrease.length) throw new InvalidResponse();
      return {
        id,
        origin,
        type,
        edition,
        data: { abilityScoreIncrease },
      } as const;
    }
    case "item": {
      const data = object(entry.data, [
        "spells",
        "armorClass",
        "armorClassBonus",
      ]);
      if (array(data.spells).length) throw new InvalidResponse();
      return {
        id,
        origin,
        type,
        edition,
        data: {
          armorClass: armorClass(data.armorClass),
          ...("armorClassBonus" in data
            ? { armorClassBonus: integer(data.armorClassBonus) }
            : {}),
        },
      } as const;
    }
    default:
      throw new InvalidResponse();
  }
}
export function definitions(value: unknown) {
  const entries = array(value).map(definition);
  unique(entries);
  return entries;
}
