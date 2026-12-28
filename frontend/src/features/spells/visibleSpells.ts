import type { SpellRowViewModel } from "./spellRowViewModel";

export function visibleSpells(
  rows: readonly SpellRowViewModel[],
  locale: string,
  search: string,
  preparedOnly: boolean,
  searchLanguage = locale,
) {
  const query = search.trim().toLocaleLowerCase(searchLanguage);
  const label = ({ de, en }: { de: string; en?: string }, language = locale) =>
    language === "en" && en ? en : de;
  return rows
    .filter((row) => !preparedOnly || row.prepared)
    .filter((row) =>
      label(row.name, searchLanguage)
        .toLocaleLowerCase(searchLanguage)
        .includes(query),
    )
    .map((row) => ({
      ...row,
      name: label(row.name),
      className: label(row.className),
    }))
    .sort(
      (a, b) =>
        (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
        a.name.localeCompare(b.name, locale),
    );
}
