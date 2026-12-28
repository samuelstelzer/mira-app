import type { SpellRowViewModel } from "./spellRowViewModel";

export function visibleSpells(
  rows: readonly SpellRowViewModel[],
  locale: string,
  search: string,
  preparedOnly: boolean,
) {
  const query = search.trim().toLocaleLowerCase(locale);
  const label = ({ de, en }: SpellRowViewModel["name"]) =>
    locale === "en" && en ? en : (de ?? en);
  return rows
    .filter((row) => !preparedOnly || row.prepared)
    .map((row) => ({ row, name: label(row.name) }))
    .filter(({ name }) => name.toLocaleLowerCase(locale).includes(query))
    .sort(
      (a, b) => a.row.rank - b.row.rank || a.name.localeCompare(b.name, locale),
    )
    .map(({ row, name }) => ({
      ...row,
      name: locale === "de" && !row.name.de ? name + " (EN)" : name,
      className: label(row.className),
    }));
}
