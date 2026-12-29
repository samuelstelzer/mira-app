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
function entry(value: unknown) {
  const row = object(value, ["id", "de", "en"]);
  return names(row);
}
function names(row: Record<string, unknown>) {
  const de = label(row.de),
    en = label(row.en);
  if (!de && !en) throw new InvalidResponse();
  const id = label(row.id);
  if (!id) throw new InvalidResponse();
  return { id, de, en };
}
function match(value: unknown) {
  const row = object(value, [
    "id",
    "de",
    "en",
    "category",
    "matched",
    "exact",
    "edition",
    "conceptId",
    "source",
  ]);
  const { category, matched, exact } = row;
  const edition = label(row.edition);
  if (!edition) throw new InvalidResponse();
  const entry = {
    ...names(row),
    edition,
    conceptId: label(row.conceptId),
    source: label(row.source),
  };
  if (
    (category !== "class" && category !== "spell") ||
    typeof exact !== "boolean"
  )
    throw new InvalidResponse();
  if (matched === "de" || matched === "en" || matched === "both") {
    if ((matched !== "de" && !entry.en) || (matched !== "en" && !entry.de))
      throw new InvalidResponse();
    return { ...entry, category, matched, exact } as const;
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
    category,
    matched: { name, language, kind },
    exact,
  } as const;
}
function category(value: unknown) {
  const row = object(value, ["id", "count"]);
  const id = row.id;
  if (id !== "spell" && id !== "class") throw new InvalidResponse();
  return { id, count: integer(row.count, 0) } as const;
}
export async function fetchCatalogue(
  target: "spell" | "class" | { query: string } | undefined,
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
    const entries = rows.map(entry);
    unique(entries);
    return { entries };
  }
  const categories = rows.map(category);
  unique(categories);
  return { categories };
}
