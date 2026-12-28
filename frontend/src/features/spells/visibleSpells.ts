import type { SpellRowViewModel } from "./spellRowViewModel";

export function visibleSpells(
  rows: readonly SpellRowViewModel[],
  locale: string,
  search: string,
  preparedOnly: boolean,
) {
  const query = search.trim().toLocaleLowerCase(locale);
  const label = ({ de, en }: { de: string; en?: string }) =>
    locale === "en" && en ? en : de;
  return rows
    .filter((row) => !preparedOnly || row.prepared)
    .map((row) => ({
      ...row,
      name: label(row.name),
      className: label(row.className),
    }))
    .filter((row) => row.name.toLocaleLowerCase(locale).includes(query))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, locale));
}
