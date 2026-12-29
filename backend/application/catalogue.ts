export type Category = "spell" | "class";
interface Selection {
  namespace: string;
  version: string;
  type: Category;
  ids: readonly string[];
}
// Synthetic public reading grants. Installation never adds a grant.
const grants: Selection[] = [
  {
    namespace: "lantern",
    version: "D",
    type: "spell",
    ids: [
      "lantern:spell:bless:2024",
      "lantern:spell:blessing:2024",
      "lantern:spell:beacon:2024",
      "lantern:spell:dawn:2024",
      "lantern:spell:ember:2024",
      "lantern:spell:tide:2024",
      "lantern:spell:echo:2024",
      "lantern:spell:rune:2024",
      "lantern:spell:light:2024",
      "lantern:spell:oak:2024",
      "lantern:spell:frost:2024",
      "lantern:spell:moon:2024",
      "lantern:spell:moon-ward:2014",
      "lantern:spell:veil:2024",
      "lantern:spell:sky:2024",
      "lantern:spell:wind:2024",
      "lantern:spell:mist:2024",
      "lantern:spell:oath:2024",
    ],
  },
  {
    namespace: "trail",
    version: "A",
    type: "class",
    ids: ["trail:class:pathfinder:2024"],
  },
];

interface RecordedName {
  language: "de" | "en";
  kind: "alternative" | "historical";
  name: string;
}

export interface CatalogueRow {
  recordedNames?: readonly (RecordedName & {
    access: "public" | "restricted";
  })[];
  namespace: string;
  version: string;
  type: string;
  id: string;
  de: string | null;
  en: string | null;
}
export type CatalogueReader = (
  selection: readonly Selection[],
) => Promise<CatalogueRow[]>;
async function permittedEntries(read: CatalogueReader, category?: Category) {
  const selection = grants.filter(
    (g) => category === undefined || g.type === category,
  );
  const rows = await read(selection);
  const seen = new Set<string>();

  const entries = [];
  for (const row of rows) {
    const grant = selection.find(
      (g) =>
        g.namespace === row.namespace &&
        g.version === row.version &&
        g.type === row.type &&
        g.ids.includes(row.id),
    );
    if (!grant) continue;
    const { id, de, en } = row;
    if (seen.has(id) || (!de && !en))
      throw new Error("Invalid catalogue entry");
    seen.add(id);
    const recordedNames = (row.recordedNames ?? [])
      .filter((record) => record.access === "public")
      .map(({ name, language, kind }) => ({ name, language, kind }));
    entries.push({ id, de, en, category: grant.type, recordedNames });
  }
  return entries;
}

export async function searchNames(read: CatalogueReader, query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  const entries = await permittedEntries(read);
  return entries.flatMap(({ recordedNames, ...entry }) => {
    // At equal strength prefer the current name, then the first published reason.
    for (const exact of [true, false]) {
      const matches = (name: string | null) =>
        exact
          ? name?.toLowerCase() === term
          : name?.toLowerCase().includes(term);
      const german = matches(entry.de);
      const english = matches(entry.en);
      const matched =
        german && english
          ? "both"
          : german
            ? "de"
            : english
              ? "en"
              : recordedNames.find((record) => matches(record.name));
      if (matched) return [{ ...entry, matched, exact }];
    }
    return [];
  });
}

export async function readCatalogue(
  read: CatalogueReader,
  category?: Category,
) {
  const entries = await permittedEntries(read, category);
  if (category) return entries.map(({ id, de, en }) => ({ id, de, en }));
  const counts = new Map<Category, number>();
  for (const entry of entries)
    counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
  return grants.flatMap(({ type: id }) =>
    counts.has(id) ? [{ id, count: counts.get(id) }] : [],
  );
}
