export type Category = "spell" | "class" | "equipment" | "creature";
interface Selection {
  namespace: string;
  version: string;
  type: Category;
  ids: readonly string[];
  publications: readonly string[];
}
// Synthetic public reading grants. Installation never adds a grant.
const commonGrants: Selection[] = [
  {
    namespace: "lantern",
    version: "K",
    type: "spell",
    publications: ["lantern:publication:sea", "lantern:publication:hill"],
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
      "lantern:spell:mist-veil:2014",
      "lantern:spell:oath:2024",
    ],
  },
  {
    namespace: "trail",
    version: "A",
    type: "class",
    publications: [],
    ids: ["trail:class:pathfinder:2024"],
  },
];

function withLanternSpells(...ids: string[]) {
  return commonGrants.map((grant) =>
    grant.namespace === "lantern"
      ? { ...grant, ids: [...grant.ids, ...ids] }
      : grant,
  );
}
const catalogueGrants = withLanternSpells(
  "lantern:spell:bless:2014",
  "lantern:spell:hill-bless:2024",
);
catalogueGrants.push({
  namespace: "tidebook",
  version: "A",
  type: "equipment",
  publications: ["tidebook:publication:guide"],
  ids: ["tidebook:equipment:focus:2024"],
});
catalogueGrants.push({
  namespace: "tidebook",
  version: "A",
  type: "creature",
  publications: ["tidebook:publication:guide"],
  ids: ["tidebook:creature:sentinel:2024"],
});
const searchGrants = withLanternSpells(
  "lantern:spell:moon-ward:2024",
  "lantern:spell:coastal-echo:2024",
);

interface RecordedName {
  language: "de" | "en";
  kind: "alternative" | "historical";
  name: string;
}

export interface CatalogueRow {
  conceptId: string | null;
  edition: string | null;
  source: string | null;
  publicationId: string | null;
  rank?: number;
  hitDie?: number;
  profile?: unknown;
  forms?: unknown;
  components?: unknown;
  description?: Partial<Record<"de" | "en", string>>;
  reviewedTranslation?: { text: string; credit: string };
  citations?: {
    publicationId: string;
    publication: unknown;
    locations: unknown;
    notes?: unknown;
    notice?: unknown;
  }[];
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
  detailId?: string,
) => Promise<CatalogueRow[]>;
async function permittedEntries(
  read: CatalogueReader,
  selection: readonly Selection[],
) {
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
    const { id, de, en, edition, conceptId, publicationId } = row;
    const source =
      publicationId && grant.publications.includes(publicationId)
        ? row.source
        : null;
    if (seen.has(id) || (!de && !en))
      throw new Error("Invalid catalogue entry");
    seen.add(id);
    const recordedNames = (row.recordedNames ?? [])
      .filter((record) => record.access === "public")
      .map(({ name, language, kind }) => ({ name, language, kind }));
    entries.push({
      id,
      de,
      en,
      edition,
      conceptId,
      source,
      category: grant.type,
      recordedNames,
    });
  }
  return entries;
}

export async function searchNames(read: CatalogueReader, query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  const entries = await permittedEntries(read, searchGrants);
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
      if (matched) {
        if (!entry.edition?.trim()) throw new Error("Missing search edition");
        return [{ ...entry, edition: entry.edition, matched, exact }];
      }
    }
    return [];
  });
}

export async function readCatalogue(
  read: CatalogueReader,
  category?: Category,
) {
  const entries = await permittedEntries(
    read,
    catalogueGrants.filter(
      (g) => category === undefined || g.type === category,
    ),
  );
  if (category)
    return entries.map(({ id, de, en, edition, conceptId, source }) => {
      if (!edition?.trim()) throw new Error("Missing catalogue edition");
      return { id, de, en, category, edition, conceptId, source };
    });
  const counts = new Map<Category, number>();
  for (const entry of entries)
    counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
  return catalogueGrants.flatMap(({ type: id }) =>
    counts.has(id) ? [{ id, count: counts.get(id) }] : [],
  );
}

export class InvalidPublishedRule extends Error {
  constructor() {
    super("Invalid published rule");
  }
}

// Permission to read a name does not authorize unpublished wording.
const publishedContent = new Set([
  "tidebook:creature:sentinel:2024",
  "tidebook:equipment:focus:2024",
  "lantern:spell:hill-bless:2024",
  "lantern:spell:bless:2014",
  "lantern:spell:bless:2024",
  "lantern:spell:dawn:2024",
  "lantern:spell:moon-ward:2014",
  "lantern:spell:moon-ward:2024",
]);

export async function readPublishedRule(
  read: CatalogueReader,
  id: string,
  from: "catalogue" | "search" = "search",
) {
  const grants = from === "catalogue" ? catalogueGrants : searchGrants;
  const grant = grants.find((g) => g.ids.includes(id));
  if (!grant) return null;
  const permitted = (await read([grant], id)).filter(
    (row) =>
      grant.ids.includes(row.id) &&
      row.type === grant.type &&
      row.namespace === grant.namespace &&
      row.version === grant.version,
  );
  const rows = permitted.filter((row) => row.id === id);
  const row = rows[0];
  if (!row) return null;
  if (rows.length !== 1 || !row.edition?.trim() || (!row.de && !row.en))
    throw new InvalidPublishedRule();
  const content = publishedContent.has(id);
  const seen = new Set<string>();
  const sources = (row.citations ?? []).flatMap(
    ({ publicationId, publication, locations, notes, notice }) => {
      if (!grant.publications.includes(publicationId)) return [];
      if (!publication) throw new InvalidPublishedRule();
      const source = {
        publication,
        locations,
        ...(content && notes != null ? { notes } : {}),
        ...(content && notice != null ? { notice } : {}),
      };
      // JSONB supplies consistent key order within this read. Compare only permitted fields.
      const key = JSON.stringify([publicationId, source]);
      if (seen.has(key)) return [];
      seen.add(key);
      return [source];
    },
  );
  const base = {
    id,
    de: row.de,
    en: row.en,
    edition: row.edition,
    category: grant.type,
    sources,
  };
  if (grant.type === "class") return { ...base, hitDie: row.hitDie };
  if (grant.type === "equipment" || grant.type === "creature") {
    if (
      !content ||
      row.edition !== "2024" ||
      row.citations?.length !== 1 ||
      sources.length !== 1 ||
      !row.description?.de ||
      !row.description.en
    )
      throw new InvalidPublishedRule();
    return {
      ...base,
      description: row.description,
      ...(grant.type === "creature" && row.profile != null
        ? { profile: row.profile }
        : {}),
      ...(grant.type === "equipment" && row.forms != null
        ? { forms: row.forms }
        : {}),
    };
  }
  if (content && !sources.length) throw new InvalidPublishedRule();
  const related = permitted
    .flatMap((candidate) => {
      if (
        !row.conceptId ||
        candidate.conceptId !== row.conceptId ||
        candidate.id === id
      )
        return [];
      const { id: target, edition, de, en, publicationId } = candidate;
      if (!edition?.trim() || (!de && !en)) throw new InvalidPublishedRule();
      const source =
        publicationId && grant.publications.includes(publicationId)
          ? candidate.source
          : null;
      return [{ id: target, edition, de, en, source }];
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  const editorial =
    content && !row.description?.de ? row.reviewedTranslation : undefined;
  return {
    ...base,
    ...(related.length ? { related } : {}),
    ...(row.rank != null ? { rank: row.rank } : {}),
    ...(content && row.components ? { components: row.components } : {}),
    ...(editorial
      ? {
          description: { ...row.description, de: editorial.text },
          editorialCredit: editorial.credit,
        }
      : content && row.description
        ? { description: row.description }
        : {}),
  };
}
