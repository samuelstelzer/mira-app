interface Entry {
  id: string;
  de: string | null;
  en: string | null;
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
      return { id: entry.id, name, language };
    })
    .sort(
      (a, b) =>
        compare.compare(a.name, b.name) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
}
