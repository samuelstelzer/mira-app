import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import AsyncPublishedRule from "@/features/catalogue/AsyncPublishedRule.vue";
import { h, provide, ref } from "vue";
import AsyncNameSearch from "@/features/catalogue/AsyncNameSearch.vue";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import {
  CatalogueReadError,
  type CatalogueSource,
  type CatalogueData,
} from "@/features/catalogue/ports/catalogueSource";

setup((app) => {
  app.use(createPinia()).use(PiniaColada);
});
const meta = {
  title: "Namenssuche",
  component: AsyncNameSearch,
} satisfies Meta<typeof AsyncNameSearch>;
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
  mode: "ready" | "loading" | "retry" | "detail",
): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        const restore = ref<{ id: string; input: string; top: number }>();
        const active = ref<string>();
        let failed = false;
        let withdrawn: string | undefined;
        const source: CatalogueSource = {
          async read(target) {
            if (typeof target !== "object") throw new Error("Expected a query");
            if ("id" in target) {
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
              return {
                kind: "rule",
                rule: {
                  id: entry.id,
                  de: entry.de,
                  en: entry.en,
                  edition: entry.edition,
                  category: entry.category,
                  ...properties(entry.id),
                  sources: entry.source
                    ? [
                        {
                          publication: {
                            year: 2024,
                            translations: sea
                              ? {
                                  de: { name: "Salzatlas", abbreviation: "SA" },
                                  en: {
                                    name: "Salt Atlas",
                                    abbreviation: "SA",
                                  },
                                }
                              : {
                                  en: {
                                    name: "Hill Almanac",
                                    abbreviation: "HA",
                                  },
                                },
                          },
                          locations: bless
                            ? {
                                de: { section: "Gezeiten", page: 17 },
                                en: { section: "Tides", page: 23 },
                              }
                            : dawn
                              ? { en: { section: "Sunrise", page: 45 } }
                              : {},
                        },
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
                fromSearch: true,
                onBack: () => {
                  active.value = undefined;
                },
              })
            : h(AsyncNameSearch, {
                restore: restore.value,
                onOpen: (id: string, input: string) => {
                  restore.value = { id, input, top: scrollY };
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
