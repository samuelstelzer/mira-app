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
  const de = label(row.de),
    en = label(row.en);
  if (!de && !en) throw new InvalidResponse();
  return { id: text(row.id), de, en };
}
function category(value: unknown) {
  const row = object(value, ["id", "count"]);
  const id = row.id;
  if (id !== "spell" && id !== "class") throw new InvalidResponse();
  return { id, count: integer(row.count, 0) } as const;
}
export async function fetchCatalogue(
  target: "spell" | "class" | undefined,
  signal: AbortSignal,
) {
  const url = target ? "/api/catalogue/" + target : "/api/catalogue";
  const response = await fetch(url, { signal, cache: "no-store" });
  if (response.status !== 200) throw new Error("Catalogue unavailable");
  const rows = array(await response.json());
  if (target) {
    const entries = rows.map(entry);
    unique(entries);
    return { entries };
  }
  const categories = rows.map(category);
  unique(categories);
  return { categories };
}
