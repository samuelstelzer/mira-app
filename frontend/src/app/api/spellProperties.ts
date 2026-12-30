import { array, InvalidResponse, object, text } from "./validation";

function visibleText(value: unknown) {
  const content = text(value);
  if (!content.trim()) throw new InvalidResponse();
  return content;
}

function localized(value: unknown) {
  const entry = object(value, ["de", "en"]);
  return {
    de: visibleText(entry.de),
    ...("en" in entry ? { en: visibleText(entry.en) } : {}),
  };
}

function gap(value: unknown) {
  if (value === "unknown" || value === "disputed" || value === "restricted")
    return value;
  throw new InvalidResponse();
}

function flag(value: unknown) {
  return typeof value === "boolean" ? value : gap(value);
}

function property(value: unknown) {
  if (typeof value !== "string") return localized(value);
  return value === "none" ? value : gap(value);
}

function table(value: unknown) {
  const entry = object(value, [
    "caption",
    "labelHeading",
    "valueHeading",
    "rows",
  ]);
  const rows = array(entry.rows);
  if (!rows.length) throw new InvalidResponse();
  return {
    caption: localized(entry.caption),
    labelHeading: localized(entry.labelHeading),
    valueHeading: localized(entry.valueHeading),
    rows: rows.map((row) => {
      const pair = object(row, ["label", "value"]);
      return { label: localized(pair.label), value: localized(pair.value) };
    }),
  };
}

export function spellProperties(value: unknown) {
  const data = object(value, [
    "castingTime",
    "range",
    "area",
    "duration",
    "concentration",
    "ritual",
    "restrictions",
    "description",
    "conditions",
    "attackType",
    "damageTypes",
    "healing",
    "formula",
    "scaling",
    "table",
  ]);
  return {
    castingTime: property(data.castingTime),
    range: property(data.range),
    area: property(data.area),
    duration: property(data.duration),
    concentration: flag(data.concentration),
    ritual: flag(data.ritual),
    restrictions: property(data.restrictions),
    description: property(data.description),
    conditions: property(data.conditions),
    attackType: property(data.attackType),
    damageTypes: property(data.damageTypes),
    healing: property(data.healing),
    formula: property(data.formula),
    scaling: property(data.scaling),
    ...("table" in data ? { table: table(data.table) } : {}),
  } as const;
}
