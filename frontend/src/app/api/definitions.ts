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
function progression(value: unknown) {
  const rows = array(value).map((entry) => {
    const row = object(entry, ["levelFrom", "value"]);
    const capacities = object(row.value, [
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
    ]);
    return {
      levelFrom: integer(row.levelFrom, 1),
      value: Object.fromEntries(
        Object.entries(capacities).map(([rank, n]) => [rank, integer(n, 0)]),
      ),
    };
  });
  if (
    !rows.length ||
    new Set(rows.map((r) => r.levelFrom)).size !== rows.length
  )
    throw new InvalidResponse();
  return rows;
}
function contribution(value: unknown) {
  const data = object(value, ["divisor", "rounding"]);
  const { rounding } = data;
  if (rounding !== "up" && rounding !== "down") throw new InvalidResponse();
  return { divisor: integer(data.divisor, 1), rounding } as const;
}
function casting(value: unknown) {
  const data = object(value, ["levelFrom", "featureId", "key", "parameters"]);
  if (!/^[a-z][a-zA-Z0-9]*$/.test(text(data.key))) throw new InvalidResponse();
  const params = object(data.parameters, [
    "ability",
    "spellSlots",
    "casterLevelContribution",
  ]);
  ability(params.ability);
  return {
    levelFrom: integer(data.levelFrom, 1),
    featureId: text(data.featureId),
    spellSlots: progression(params.spellSlots),
    casterLevelContribution:
      "casterLevelContribution" in params
        ? contribution(params.casterLevelContribution)
        : undefined,
  };
}
function rule(value: unknown) {
  const data = object(value, [
    "mechanic",
    "default",
    "firstLevel",
    "ability",
    "gainMinimum",
    "unarmored",
    "progression",
  ]);
  const { mechanic } = data;
  switch (mechanic) {
    case "multiclassSpellSlots":
      object(data, ["mechanic", "progression"]);
      return { mechanic, progression: progression(data.progression) } as const;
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

function itemData(value: unknown) {
  const data = object(value, [
    "spells",
    "armorClass",
    "armorClassBonus",
    "constitutionBonus",
    "speedBonusFeet",
  ]);
  // Item grants never become class selections or casting levels.
  unique(
    array(data.spells).map((entry) => {
      const grant = object(entry, ["key", "spellId"]);
      const key = text(grant.key);
      if (!/^[a-z][a-zA-Z0-9]*$/.test(key)) throw new InvalidResponse();
      text(grant.spellId);
      return { id: key };
    }),
  );
  if ("constitutionBonus" in data) {
    object(data, ["spells", "constitutionBonus"]);
    return { constitutionBonus: integer(data.constitutionBonus, 1) };
  }
  if ("speedBonusFeet" in data) {
    if ("armorClass" in data || "armorClassBonus" in data)
      throw new InvalidResponse();
    return { speedBonusFeet: integer(data.speedBonusFeet) };
  }
  return {
    armorClass: armorClass(data.armorClass),
    ...("armorClassBonus" in data
      ? { armorClassBonus: integer(data.armorClassBonus) }
      : {}),
  };
}

function spellNames(value: unknown) {
  const translations = object(value, ["de", "en"]);
  if ("de" in translations) return names(translations);
  return { en: text(object(translations.en, ["name"]).name) };
}
function names(value: unknown) {
  const translations = object(value, ["de", "en"]);
  const name = (row: unknown) => text(object(row, ["name"]).name);
  return {
    de: name(translations.de),
    ...("en" in translations ? { en: name(translations.en) } : {}),
  };
}

function definition(value: unknown) {
  const entry = object(value, ["id", "type", "origin", "edition", "data"]);
  const id = text(entry.id);
  const { type, origin } = entry;
  if (origin === "homebrew") {
    if (type !== "item" || "edition" in entry) throw new InvalidResponse();
    return { id: uuid(id), origin, type, data: itemData(entry.data) } as const;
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
        "multiclassSpellSlots",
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
            multiclassSpellSlots:
              "multiclassSpellSlots" in refs
                ? text(refs.multiclassSpellSlots)
                : undefined,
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
    case "spell": {
      const data = object(entry.data, ["rank", "translations"]);
      const rank = integer(data.rank, 0);
      if (rank > 9) throw new InvalidResponse();
      return {
        id,
        origin,
        type,
        edition,
        data: { rank, name: spellNames(data.translations) },
      } as const;
    }
    case "feature": {
      const { mechanic, recovery } = object(entry.data, [
        "mechanic",
        "recovery",
      ]);
      if (
        (mechanic !== "spellcasting" && mechanic !== "pactMagic") ||
        (recovery !== "long" && recovery !== "shortOrLong")
      )
        throw new InvalidResponse();
      return {
        id,
        origin,
        type,
        edition,
        data: { mechanic, recovery },
      } as const;
    }
    case "subclass": {
      const data = object(entry.data, ["classId", "translations", "casting"]);
      return {
        id,
        origin,
        type,
        edition,
        data: {
          classId: text(data.classId),
          name: names(data.translations),
          casting: casting(data.casting),
        },
      } as const;
    }
    case "class": {
      const data = object(entry.data, ["hitDie", "translations", "casting"]);
      return {
        id,
        origin,
        type,
        edition,
        data: {
          hitDie: integer(data.hitDie, 1),
          casting: "casting" in data ? casting(data.casting) : undefined,
          name: "translations" in data ? names(data.translations) : undefined,
        },
      } as const;
    }
    case "background":
    case "feat": {
      if (
        type === "background" &&
        id === "origin:background:scout:2014" &&
        object(entry.data, ["legacy"]).legacy === true
      )
        return { id, origin, type, edition, data: { legacy: true } } as const;
      if (
        type === "feat" &&
        id === "origin:feat:watchful:2024" &&
        object(entry.data, ["originFeat"]).originFeat === true
      )
        return {
          id,
          origin,
          type,
          edition,
          data: { originFeat: true },
        } as const;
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
    case "item":
      return { id, origin, type, edition, data: itemData(entry.data) } as const;
    default:
      throw new InvalidResponse();
  }
}
export function definitions(value: unknown) {
  const entries = array(value).map(definition);
  unique(entries);
  return entries;
}
