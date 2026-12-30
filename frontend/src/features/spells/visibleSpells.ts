import type { SpellRowViewModel } from "./spellRowViewModel";

// Resolve collisions before applying filters so the same source keeps its label.
export function distinguishSources(
  rows: readonly SpellRowViewModel[],
  locale: string,
  labels: { choice: string; acquisition: string; class: string },
) {
  const language = locale === "en" ? "en" : "de";
  const name = (row: SpellRowViewModel) =>
    row.sourceName[language] ?? row.sourceName.de;
  return rows.map((row) => {
    const others = rows.filter(
      (other) =>
        other.key !== row.key &&
        other.spellId === row.spellId &&
        name(other) === name(row),
    );
    if (!others.length) return row;
    let suffix = labels.choice + " " + row.grantKey;
    if (
      row.acquisitionId ||
      others.some((other) => other.classId && other.grantKey === row.grantKey)
    ) {
      const id = row.acquisitionId ?? row.classId ?? "";
      const ids = others.map((other) =>
        row.acquisitionId ? other.acquisitionId : other.classId,
      );
      let length = id.length > 8 ? 4 : id.length;
      while (
        length < id.length &&
        ids.some((other) => other?.endsWith(id.slice(-length)))
      )
        length++;
      const code = length < id.length ? "…" + id.slice(-length) : id;
      const origin =
        (row.acquisitionId ? labels.acquisition : labels.class) + " " + code;
      suffix = ids.includes(id) ? origin + " · " + suffix : origin;
    }
    return {
      ...row,
      sourceName: { ...row.sourceName, [language]: name(row) + " · " + suffix },
    };
  });
}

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
      sourceName: label(row.sourceName),
    }))
    .sort(
      (a, b) =>
        (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
        a.name.localeCompare(b.name, locale),
    );
}
