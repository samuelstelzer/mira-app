import {
  array,
  integer,
  InvalidResponse,
  object,
  text,
  unique,
} from "./validation";

function label(value: unknown) {
  if (value === null) return null;
  const name = text(value);
  if (!name.trim()) throw new InvalidResponse();
  return name;
}
const choiceFields = [
  "id",
  "de",
  "en",
  "category",
  "edition",
  "conceptId",
  "source",
];
function choice(row: Record<string, unknown>) {
  const de = label(row.de),
    en = label(row.en);
  if (!de && !en) throw new InvalidResponse();
  const id = label(row.id);
  const edition = label(row.edition);
  const { category } = row;
  if (
    !id ||
    !edition ||
    (category !== "class" &&
      category !== "spell" &&
      category !== "equipment" &&
      category !== "creature")
  )
    throw new InvalidResponse();
  return {
    id,
    de,
    en,
    category,
    edition,
    conceptId: label(row.conceptId),
    source: label(row.source),
  } as const;
}
function match(value: unknown) {
  const row = object(value, [...choiceFields, "matched", "exact"]);
  const { matched, exact } = row;
  const entry = choice(row);
  if (
    entry.category === "equipment" ||
    entry.category === "creature" ||
    typeof exact !== "boolean"
  )
    throw new InvalidResponse();
  if (matched === "de" || matched === "en" || matched === "both") {
    if ((matched !== "de" && !entry.en) || (matched !== "en" && !entry.de))
      throw new InvalidResponse();
    return { ...entry, matched, exact } as const;
  }
  const record = object(matched, ["name", "language", "kind"]);
  const { language, kind } = record;
  const name = label(record.name);
  if (
    !name ||
    (language !== "de" && language !== "en") ||
    (kind !== "alternative" && kind !== "historical")
  )
    throw new InvalidResponse();
  return {
    ...entry,
    matched: { name, language, kind },
    exact,
  } as const;
}
function category(value: unknown) {
  const row = object(value, ["id", "count"]);
  const id = row.id;
  if (
    id !== "spell" &&
    id !== "class" &&
    id !== "equipment" &&
    id !== "creature"
  )
    throw new InvalidResponse();
  return { id, count: integer(row.count, 0) } as const;
}
export async function fetchCatalogue(
  target:
    | "spell"
    | "class"
    | "equipment"
    | "creature"
    | { query: string }
    | undefined,
  signal: AbortSignal,
) {
  const url =
    typeof target === "object"
      ? "/api/name-search?q=" + encodeURIComponent(target.query)
      : target
        ? "/api/catalogue/" + target
        : "/api/catalogue";
  const response = await fetch(url, { signal, cache: "no-store" });
  if (response.status !== 200) throw new Error("Catalogue unavailable");
  const rows = array(await response.json());
  if (typeof target === "object") {
    const matches = rows.map(match);
    unique(matches);
    return { matches };
  }
  if (target) {
    const entries = rows.map((value) => {
      const entry = choice(object(value, choiceFields));
      if (entry.category !== target) throw new InvalidResponse();
      return entry;
    });
    unique(entries);
    return { entries };
  }
  const categories = rows.map(category);
  unique(categories);
  return { categories };
}
