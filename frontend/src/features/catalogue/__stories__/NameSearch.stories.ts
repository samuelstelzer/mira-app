import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import AsyncPublishedRule from "@/features/catalogue/AsyncPublishedRule.vue";
import { h, provide, ref } from "vue";
import AsyncCatalogue from "@/features/catalogue/AsyncCatalogue.vue";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import {
  CatalogueReadError,
  type CatalogueSource,
  type Category,
  type CatalogueData,
} from "@/features/catalogue/ports/catalogueSource";

setup((app) => {
  app.use(createPinia()).use(PiniaColada);
});
const meta = {
  title: "Namenssuche",
  component: AsyncCatalogue,
} satisfies Meta<typeof AsyncCatalogue>;
export default meta;
const recorded = [
  {
    id: "coastal-echo",
    language: "en",
    kind: "alternative",
    name: "Mist Echo",
  },
  { id: "ward", language: "en", kind: "alternative", name: "Lunar Guard" },
  { id: "ward", language: "en", kind: "historical", name: "Silver Shelter" },
  { id: "ward", language: "de", kind: "historical", name: "Silberhort" },
  { id: "wind", language: "en", kind: "alternative", name: "Bless" },
] as const;
const names = [
  { id: "frost", category: "spell", de: "Frost", en: "Frost" },
  {
    id: "ward",
    category: "spell",
    de: "Mondschutz",
    en: "Moon Ward",
    edition: "2014",
    conceptId: "ward",
    source: "Salt Atlas",
  },
  {
    id: "ward-new",
    category: "spell",
    de: "Mondschutz",
    en: "Moon Ward",
    conceptId: "ward",
  },
  {
    id: "mist",
    category: "spell",
    de: "Nebel",
    en: "Mist",
    conceptId: "mist",
    source: "Salt Atlas",
  },
  {
    id: "mist-veil",
    category: "spell",
    de: "Abendnebel",
    en: "Mist Veil",
    conceptId: "mist",
    edition: "2014",
  },
  { id: "echo", category: "spell", de: "Echo", en: "Echo" },
  {
    id: "coastal-echo",
    category: "spell",
    de: "Echo",
    en: "Echo",
    source: "Salt Atlas",
  },
  { id: "wind", category: "spell", de: "Zephyr", en: "Zephyr" },
  {
    id: "bless",
    category: "spell",
    de: "Segnen",
    en: "Bless",
    source: "Salt Atlas",
  },
  {
    id: "dawn",
    category: "spell",
    de: "Morgenrot",
    en: "Dawn",
    source: "Salt Atlas",
  },
  { id: "blessing", category: "spell", de: "Ein Segen", en: "A Blessing" },
  { id: "beacon", category: "spell", de: null, en: "Beacon" },
  {
    id: "pathfinder",
    category: "class",
    source: null,
    de: "Pfadfinderin",
    en: "Pathfinder",
  },
  {
    id: "oath",
    category: "spell",
    de: "Schwur der Wächterinnen des versunkenen Sternenobservatoriums",
    en: "Oath of the Keepers of the Sunken Astronomical Observatory",
  },
] as const;
function properties(id: string) {
  if (id === "ward")
    return {
      rank: 1,
      description: {
        de: "Ein blasser Ring umgibt dein Lager. Überquert eine Kreatur den Ring, leuchten die Steine am Rand bis zum nächsten Sonnenaufgang.",
        en: "A pale ring surrounds your camp. When a creature crosses it, the stones along the edge glow until the next sunrise.",
      },
    };
  if (id === "ward-new")
    return {
      rank: 1,
      editorialCredit: "Mira",
      description: {
        de: "Ein silberner Kreis zeichnet sich auf dem Boden ab. Tritt jemand über die Linie, erklingt ein leiser Glockenton.",
        en: "A silver circle appears on the ground. When someone steps across the line, a soft bell rings.",
      },
    };
  if (id === "bless")
    return {
      rank: 1,
      components: {
        verbal: "required",
        somatic: "notRequired",
        material: {
          status: "required",
          name: { de: "Meersalz", en: "Sea salt" },
          minimumValue: { status: "unknown" },
          consumption: "consumed",
        },
      },
      description: {
        de: "Ein Kreis aus Salz leuchtet bis zur nächsten Gezeitenwende.",
        en: "A circle of salt glows until the tide turns.",
      },
    } as const;
  if (id === "dawn")
    return {
      rank: 1,
      components: {
        verbal: "disputed",
        somatic: "restricted",
        material: { status: "notRequired" },
      },
      description: { en: "A flash at daybreak reveals the mark of Bless." },
    } as const;
  if (id === "pathfinder") return { hitDie: 10 };
  if (id === "beacon") return {};
  return { rank: 1 };
}
function scene(
  mode: "ready" | "loading" | "retry" | "detail" | "variant" | "broken",
): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        const restore = ref<{
          id: string;
          input: string;
          category?: Category;
          top: number;
        }>();
        const active = ref<string>();
        const legacy = ref(true);
        const category = ref<Category>();
        const choice = ref<{ id: string; top: number }>();
        function browse(id?: Category) {
          restore.value = undefined;
          choice.value = undefined;
          category.value = id;
          legacy.value = false;
        }
        const previous = ref<{ id: string; top: number }[]>([]);
        const readingTop = ref<number>();
        let failed = false;
        let withdrawn: string | undefined;
        const source: CatalogueSource = {
          async read(target) {
            if (typeof target !== "object") {
              const rows = names.filter((row) => row.id !== withdrawn);
              if (!target)
                return {
                  kind: "categories",
                  categories: Array.from(
                    new Set(rows.map((row) => row.category)),
                    (id) => ({
                      id,
                      count: rows.filter((row) => row.category === id).length,
                    }),
                  ),
                };
              return {
                kind: "entries",
                entries: rows
                  .filter((row) => row.category === target)
                  .map((row) => ({
                    edition: "2024",
                    source: "Hill Almanac",
                    conceptId: null,
                    ...row,
                  })),
              };
            }
            if ("id" in target) {
              if (
                active.value !== target.id &&
                (mode === "broken" || (mode === "variant" && !failed))
              ) {
                failed = true;
                throw new CatalogueReadError(
                  mode === "broken" ? "integrity" : "network",
                );
              }
              if (mode === "detail" && target.id === "ward-new") {
                withdrawn = target.id;
                throw new CatalogueReadError("unavailable");
              }
              if (mode === "detail" && !failed) {
                failed = true;
                throw new CatalogueReadError("network");
              }
              const sample = names.find((row) => row.id === target.id);
              if (!sample) throw new CatalogueReadError("unavailable");
              const entry = {
                edition: "2024",
                source: "Hill Almanac",
                ...sample,
              };
              const bless = entry.id === "bless";
              const dawn = entry.id === "dawn";
              const sea = entry.source === "Salt Atlas";
              const hill = {
                year: 2024,
                translations: {
                  en: { name: "Hill Almanac", abbreviation: "HA" },
                },
              };
              const related = names.flatMap((item) => {
                if (
                  !("conceptId" in sample) ||
                  !("conceptId" in item) ||
                  item.conceptId !== sample.conceptId ||
                  item.id === sample.id
                )
                  return [];
                return [
                  {
                    id: item.id,
                    de: item.de,
                    en: item.en,
                    edition: "edition" in item ? item.edition : "2024",
                    source: "source" in item ? item.source : "Hill Almanac",
                  },
                ];
              });
              return {
                kind: "rule",
                rule: {
                  id: entry.id,
                  de: entry.de,
                  en: entry.en,
                  edition: entry.edition,
                  category: entry.category,
                  related,
                  ...properties(entry.id),
                  sources: entry.source
                    ? [
                        {
                          publication: sea
                            ? {
                                year: 2024,
                                revision: "2",
                                translations: {
                                  de: { name: "Salzatlas", abbreviation: "SA" },
                                  en: {
                                    name: "Salt Atlas",
                                    abbreviation: "SA",
                                  },
                                },
                              }
                            : hill,
                          locations:
                            entry.id === "ward-new"
                              ? { en: { section: "Silver paths", page: 71 } }
                              : entry.id === "ward"
                                ? {
                                    de: { section: "Nachtwache", page: 28 },
                                    en: { section: "Night watch", page: 34 },
                                  }
                                : bless
                                  ? {
                                      de: { section: "Gezeiten", page: 17 },
                                      en: { section: "Tides", page: 23 },
                                    }
                                  : dawn
                                    ? { en: { section: "Sunrise", page: 45 } }
                                    : {},
                        },
                        ...(entry.id === "ward"
                          ? [{ publication: hill, locations: {} }]
                          : []),
                      ]
                    : [],
                },
              };
            }
            if (mode === "loading") return new Promise(() => {});
            if (mode === "retry" && !failed) {
              failed = true;
              throw new CatalogueReadError("network");
            }
            const q = target.query.toLowerCase();
            return {
              kind: "matches",
              entries: names.flatMap<
                Extract<CatalogueData, { kind: "matches" }>["entries"][number]
              >((sample) => {
                if (sample.id === withdrawn) return [];
                const entry = {
                  edition: "2024",
                  conceptId: null,
                  source: "Hill Almanac",
                  ...sample,
                };
                const matches = (["en", "de"] as const).filter((lang) =>
                  entry[lang]?.toLowerCase().includes(q),
                );
                const whole = matches.filter(
                  (lang) => entry[lang]?.toLowerCase() === q,
                );
                const exact = whole.length > 0;
                const other = recorded.find(
                  (row) =>
                    row.id === entry.id && row.name.toLowerCase().includes(q),
                );
                if (
                  other &&
                  !exact &&
                  (!matches.length || other.name.toLowerCase() === q)
                ) {
                  const { language, name, kind } = other;
                  return [
                    {
                      ...entry,
                      matched: { language, name, kind },
                      exact: name.toLowerCase() === q,
                    },
                  ];
                }
                const strongest = exact ? whole : matches;
                const matched = strongest.length === 2 ? "both" : strongest[0];
                return matched ? [{ ...entry, matched, exact }] : [];
              }),
            };
          },
        };
        provide(catalogueSourceKey, source);
        return () =>
          active.value
            ? h(AsyncPublishedRule, {
                id: active.value,
                fromSearch: !!restore.value,
                catalogue: !!choice.value,
                fromCategory: !!choice.value,
                previousVariant: previous.value.length > 0,
                readingTop: readingTop.value,
                onVariant: (id: string, top: number) => {
                  if (active.value)
                    previous.value.push({ id: active.value, top });
                  readingTop.value = undefined;
                  active.value = id;
                  window.scrollTo(0, 0);
                },
                onBack: () => {
                  const prior = previous.value.pop();
                  readingTop.value = prior?.top;
                  active.value = prior?.id;
                },
                onResults: () => {
                  previous.value = [];
                  readingTop.value = undefined;
                  active.value = undefined;
                },
              })
            : h(AsyncCatalogue, {
                key: legacy.value ? "search" : (category.value ?? "overview"),
                searchOnly: legacy.value,
                category: category.value,
                choice: choice.value,
                onBack: () => browse(),
                onOpen: browse,
                onRead: (id: string) => {
                  restore.value = undefined;
                  choice.value = { id, top: scrollY };
                  active.value = id;
                  scrollTo(0, 0);
                },
                search: restore.value,
                onMatch: (id: string, input: string, category?: Category) => {
                  choice.value = undefined;
                  restore.value = { id, input, category, top: scrollY };
                  active.value = id;
                  window.scrollTo(0, 0);
                },
              });
      },
    }),
  };
}
export const Suchen = scene("ready");
export const Laden = scene("loading");
export const Wiederholen = scene("retry");
export const Detailfehler = scene("detail");
export const Variantenwechsel = scene("variant");
export const Verweisfehler = scene("broken");
