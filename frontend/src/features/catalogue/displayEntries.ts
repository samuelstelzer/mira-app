export interface Entry {
  id: string;
  edition?: string;
  source?: string | null;
  conceptId?: string | null;
  de: string | null;
  en: string | null;
  matched?:
    | "de"
    | "en"
    | "both"
    | {
        name: string;
        language: "de" | "en";
        kind: "alternative" | "historical";
      };
  category?: "spell" | "class" | "equipment" | "creature";
  exact?: boolean;
}
export function displayEntries(entries: readonly Entry[], locale: string) {
  const preferred = locale === "en" ? "en" : "de";
  const compare = new Intl.Collator(preferred);
  return entries
    .map((entry) => {
      const language = entry[preferred]
        ? preferred
        : preferred === "en"
          ? "de"
          : "en";
      const name = entry[language];
      if (!name) throw new Error("Missing catalogue name");
      const matched = entry.matched;
      const reason =
        typeof matched === "object"
          ? matched
          : matched && matched !== "both" && matched !== language
            ? { name: entry[matched], language: matched, kind: undefined }
            : undefined;
      return {
        id: entry.id,
        edition: entry.edition,
        conceptId: entry.conceptId,
        source: entry.source,
        name,
        language,
        reason,
        category: entry.category,
        exact: entry.exact ?? false,
      };
    })
    .sort(
      (a, b) =>
        Number(b.exact) - Number(a.exact) ||
        compare.compare(a.name, b.name) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
}
