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
import {
  progression,
  classCasting,
  featGrant,
  spellStatistic,
  rankDice,
} from "./casting";
import { spellComponents } from "./spellComponents";
import { spellProperties } from "./spellProperties";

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
    "progression",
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
    case "proficiency": {
      object(data, ["mechanic", "progression"]);
      const rows = progression(data.progression, (n) => integer(n, 1));
      if (rows[0]?.levelFrom !== 1) throw new InvalidResponse();
      return { mechanic, progression: rows } as const;
    }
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
    "speedBonusFeet",
  ]);
  if (array(data.spells).length) throw new InvalidResponse();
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

function names(value: unknown, parse = text) {
  const translations = object(value, ["de", "en"]);
  const name = (row: unknown) => parse(object(row, ["name"]).name);
  return {
    de: name(translations.de),
    ...("en" in translations ? { en: name(translations.en) } : {}),
  };
}

function localized<T>(value: unknown, parse: (entry: unknown) => T) {
  const entries = object(value, ["de", "en"]);
  return {
    ...("de" in entries ? { de: parse(entries.de) } : {}),
    ...("en" in entries ? { en: parse(entries.en) } : {}),
  };
}
function claimText(value: unknown) {
  const content = text(value);
  if (!content.trim()) throw new InvalidResponse();
  return content;
}
function editorialText(value: unknown) {
  const row = object(value, ["de", "en"]);
  return {
    de: claimText(row.de),
    ...("en" in row ? { en: claimText(row.en) } : {}),
  };
}
function materialEvidence(value: unknown) {
  const claim = object(value, [
    "kind",
    "wordingEn",
    "publishedTranslationDe",
    "clarificationEn",
    "editorialTranslationDe",
    "summary",
    "conclusion",
  ]);
  const { kind } = claim;
  if (kind !== "original" && kind !== "correction") throw new InvalidResponse();
  return {
    kind,
    wordingEn: claimText(claim.wordingEn),
    ...("publishedTranslationDe" in claim
      ? { publishedTranslationDe: claimText(claim.publishedTranslationDe) }
      : {}),
    ...("clarificationEn" in claim
      ? { clarificationEn: claimText(claim.clarificationEn) }
      : {}),
    ...("editorialTranslationDe" in claim
      ? { editorialTranslationDe: claimText(claim.editorialTranslationDe) }
      : {}),
    ...("summary" in claim ? { summary: editorialText(claim.summary) } : {}),
    ...("conclusion" in claim
      ? { conclusion: editorialText(claim.conclusion) }
      : {}),
  } as const;
}
function publication(value: unknown) {
  const data = object(value, ["year", "translations"]);
  const translations = localized(data.translations, (row) => {
    const title = object(row, ["name", "abbreviation", "revision"]);
    return {
      name: text(title.name),
      abbreviation: text(title.abbreviation),
      ...("revision" in title ? { revision: claimText(title.revision) } : {}),
    };
  });
  if (!translations.de && !translations.en) throw new InvalidResponse();
  return { year: integer(data.year, 1), translations };
}
function citation(value: unknown) {
  const source = object(value, ["publicationId", "translations", "material"]);
  const locations =
    "translations" in source
      ? localized(source.translations, (row) => {
          const location = object(row, ["page", "section", "url"]);
          return {
            ...("page" in location ? { page: integer(location.page, 1) } : {}),
            ...("section" in location
              ? { section: text(location.section) }
              : {}),
            ...("url" in location ? { url: text(location.url) } : {}),
          };
        })
      : {};
  return {
    publicationId: text(source.publicationId),
    locations,
    ...("material" in source
      ? { material: materialEvidence(source.material) }
      : {}),
  };
}
function school(value: unknown) {
  const labels = object(value, ["de", "en"]);
  return {
    de: text(labels.de),
    ...("en" in labels ? { en: text(labels.en) } : {}),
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
  if (type === "publication") {
    if ("edition" in entry) text(entry.edition);
    return { id, origin, type, data: publication(entry.data) } as const;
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
        "proficiency",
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
            proficiency:
              "proficiency" in refs ? text(refs.proficiency) : undefined,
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
      const data = object(entry.data, [
        "rank",
        "statistic",
        "rankDice",
        "translations",
        "school",
        "sources",
        "components",
        "properties",
      ]);
      const rank = "rank" in data ? integer(data.rank, 0) : undefined;
      if (rank !== undefined && rank > 9) throw new InvalidResponse();
      return {
        id,
        origin,
        type,
        edition,
        data: {
          rank,
          name: names(data.translations),
          rankDice: "rankDice" in data ? rankDice(data.rankDice) : undefined,
          statistic:
            "statistic" in data ? spellStatistic(data.statistic) : undefined,
          school: "school" in data ? school(data.school) : undefined,
          sources: "sources" in data ? array(data.sources).map(citation) : [],
          components:
            "components" in data ? spellComponents(data.components) : undefined,
          properties:
            "properties" in data ? spellProperties(data.properties) : undefined,
        },
      } as const;
    }
    case "class": {
      const data = object(entry.data, [
        "hitDie",
        "translations",
        "spellcasting",
      ]);
      return {
        id,
        origin,
        type,
        edition,
        data: {
          hitDie: integer(data.hitDie, 1),
          spellcasting:
            "spellcasting" in data
              ? classCasting(data.spellcasting)
              : undefined,
          name: "translations" in data ? names(data.translations) : undefined,
        },
      } as const;
    }
    case "background":
    case "feat": {
      const data = object(
        entry.data,
        type === "feat"
          ? ["abilityScoreIncrease", "translations", "spellGrant"]
          : ["abilityScoreIncrease"],
      );
      const abilityScoreIncrease = array(data.abilityScoreIncrease).map((n) =>
        integer(n, 1),
      );
      if (!abilityScoreIncrease.length) throw new InvalidResponse();
      return {
        id,
        origin,
        type,
        edition,
        data: {
          abilityScoreIncrease,
          name:
            "translations" in data
              ? names(data.translations, claimText)
              : undefined,
          spellGrant:
            "spellGrant" in data ? featGrant(data.spellGrant) : undefined,
        },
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
