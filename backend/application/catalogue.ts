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
    version: "B",
    type: "spell",
    ids: [
      "lantern:spell:bless:2024",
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

export interface CatalogueRow {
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
export async function readCatalogue(
  read: CatalogueReader,
  category?: Category,
) {
  const selection = grants.filter(
    (g) => category === undefined || g.type === category,
  );
  const rows = await read(selection);
  const seen = new Set<string>();
  const counts = new Map<Category, number>();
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
    counts.set(grant.type, (counts.get(grant.type) ?? 0) + 1);
    entries.push({ id, de, en });
  }
  if (category) return entries;
  return selection.flatMap(({ type: id }) =>
    counts.has(id) ? [{ id, count: counts.get(id) }] : [],
  );
}
