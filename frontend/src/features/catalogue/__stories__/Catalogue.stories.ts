import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import { h, provide, ref } from "vue";
import AsyncPublishedRule from "@/features/catalogue/AsyncPublishedRule.vue";
import AsyncCatalogue from "@/features/catalogue/AsyncCatalogue.vue";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import {
  CatalogueReadError,
  type CatalogueSource,
  type CatalogueData,
  type Category,
} from "@/features/catalogue/ports/catalogueSource";

setup((app) => {
  app.use(createPinia()).use(PiniaColada);
});
const meta = { title: "Katalog", component: AsyncCatalogue } satisfies Meta<
  typeof AsyncCatalogue
>;
export default meta;
const spell = {
  category: "spell",
  edition: "2024",
  conceptId: null,
  source: "Salt Atlas",
} as const;
const bless = { ...spell, conceptId: "bless", de: "Segnen", en: "Bless" };
const spells = [
  { ...spell, id: "lantern:spell:dawn:2024", de: "Morgenrot", en: "Dawn" },
  {
    ...spell,
    id: "lantern:spell:moon-ward:2014",
    edition: "2014",
    de: "Mondschutz",
    en: "Moon Ward",
  },
  { ...bless, id: "lantern:spell:bless:2024" },
  { ...bless, id: "lantern:spell:bless:2014", edition: "2014" },
  {
    ...bless,
    id: "lantern:spell:hill-bless:2024",
    conceptId: null,
    source: "Hill Almanac",
  },
  {
    ...spell,
    id: "lantern:spell:mist:2024",
    conceptId: "mist",
    de: "Nebel",
    en: "Mist",
  },
  {
    ...spell,
    id: "lantern:spell:mist-veil:2014",
    conceptId: "mist",
    edition: "2014",
    de: "Abendnebel",
    en: "Mist Veil",
    source: "Hill Almanac",
  },
  { ...spell, source: "Hill Almanac", id: "beacon", de: null, en: "Beacon" },
  {
    ...spell,
    id: "oath",
    source: "Hill Almanac",
    de: "Schwur der Wächterinnen des versunkenen Sternenobservatoriums",
    en: "Oath of the Keepers of the Sunken Astronomical Observatory",
  },
];
const hill = {
  publication: {
    year: 2024,
    translations: { en: { name: "Hill Almanac", abbreviation: "HA" } },
  },
  locations: {},
};
const sea = {
  year: 2024,
  revision: "2",
  translations: {
    de: { name: "Salzatlas", abbreviation: "SA" },
    en: { name: "Salt Atlas", abbreviation: "SA" },
  },
};
function detail(entry: (typeof spells)[number]): CatalogueData {
  const { id, category, edition, de, en } = entry;
  const base = { id, category, edition, de, en };
  const related = spells.filter(
    (row) =>
      row.conceptId && row.conceptId === entry.conceptId && row.id !== id,
  );
  if (id === "lantern:spell:hill-bless:2024")
    return {
      kind: "rule",
      rule: {
        ...base,
        rank: 1,
        editorialCredit: "Mira",
        description: {
          de: "Eine Glocke läutet auf dem nächsten Hügel.",
          en: "A bell rings on the nearest hill.",
        },
        sources: [
          {
            ...hill,
            locations: { en: { page: 31 } },
            notice: {
              rightsHolder: "Hill Press",
              license: "Almanac Licence",
              de: [
                {
                  text: "Aus dem Hill Almanac von Hill Press. Übersetzung von Mira. Dieser Hinweis bleibt sichtbar.",
                },
              ],
              en: [
                {
                  text: "From the Hill Almanac by Hill Press. Translated by Mira. Keep this notice visible.",
                },
              ],
            },
          },
        ],
      },
    };
  if (id === "lantern:spell:moon-ward:2014")
    return {
      kind: "rule",
      rule: {
        ...base,
        rank: 1,
        description: {
          de: "Ein blasser Ring umgibt dein Lager.",
          en: "A pale ring surrounds your camp.",
        },
        sources: [
          {
            publication: sea,
            locations: {
              de: { section: "Nachtwache", page: 28 },
              en: { section: "Night watch", page: 34 },
            },
          },
          hill,
        ],
      },
    };
  if (id === "lantern:spell:dawn:2024")
    return {
      kind: "rule",
      rule: {
        ...base,
        rank: 1,
        components: {
          verbal: "disputed",
          somatic: "restricted",
          material: { status: "notRequired" },
        },
        description: { en: "A flash at daybreak reveals the mark of Bless." },
        sources: [
          {
            publication: sea,
            locations: { en: { section: "Sunrise", page: 45 } },
          },
        ],
      },
    };
  if (id === "lantern:spell:bless:2014")
    return {
      kind: "rule",
      rule: {
        ...base,
        rank: 1,
        related,
        components: {
          verbal: "required",
          somatic: "required",
          material: {
            status: "required",
            name: { de: "Muschelschale", en: "Seashell" },
            minimumValue: { status: "notRequired" },
            consumption: "retained",
          },
        },
        description: {
          de: "Halte eine Muschelschale ins Licht. Sie leuchtet, bis die Flut den Strand erreicht.",
          en: "Hold a seashell up to the light. It glows until the tide reaches the shore.",
        },
        sources: [
          {
            publication: sea,
            locations: { de: { page: 12 }, en: { page: 14 } },
            notes: [
              {
                kind: "clarification",
                credit: "Salt Atlas",
                de: "Die Schale bleibt unversehrt.",
                en: "The shell remains intact.",
              },
              {
                kind: "summary",
                credit: "Mira",
                de: "Die Schale leuchtet bis zur Flut.",
                en: "The shell glows until high tide.",
              },
              {
                kind: "conclusion",
                credit: "Mira",
                de: "Die Schale lässt sich erneut verwenden.",
                en: "The shell can be reused.",
              },
            ],
          },
          hill,
        ],
      },
    };
  if (id === "lantern:spell:bless:2024")
    return {
      kind: "rule",
      rule: {
        ...base,
        rank: 1,
        related,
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
        sources: [
          {
            publication: sea,
            notice: {
              rightsHolder: "Salzverlag",
              license: "Atlas-Lizenz 1.0",
              allowCollapse: true,
              de: [
                {
                  text: "Aus dem Salzatlas des Salzverlags. ",
                },
                {
                  text: "Atlas-Lizenz 1.0",
                  url: "https://example.org/lizenz#atlas",
                },
                {
                  text: "\n\nAbsätze neu gesetzt. Die Redaktion hat die Übersetzung geprüft. Keine Gewähr für die Vollständigkeit.",
                },
              ],
              en: [
                {
                  text: "From the Salt Atlas by Salzverlag. ",
                },
                {
                  text: "Atlas licence 1.0",
                  url: "https://example.org/licence#atlas",
                },
                {
                  text: "\n\nParagraphs reformatted. Translation reviewed by the editors. Completeness is not guaranteed.",
                },
              ],
            },
            locations: {
              de: {
                page: 17,
                section: "Gezeiten",
                url: "https://example.org/salzatlas.pdf#page=17",
              },
              en: {
                page: 23,
                section: "Tides",
                url: "https://example.org/salt-atlas/tides",
              },
            },
          },
        ],
      },
    };
  return {
    kind: "rule",
    rule: {
      ...base,
      ...(id === "beacon" ? {} : { rank: 1 }),
      related,
      sources: [
        entry.source === "Hill Almanac"
          ? hill
          : { publication: sea, locations: {} },
      ],
    },
  };
}
function scene(
  mode:
    | "ready"
    | "loading"
    | "empty"
    | "retry"
    | "single"
    | "withdrawn"
    | "lostOnReturn"
    | "switch"
    | "invalidSwitch"
    | "broken"
    | "detail",
): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        const category = ref<Category>();
        const restore = ref<{ category: Category; top: number }>();
        let failed = false;
        const choice = ref<{ id: string; top: number }>();
        const search = ref<{
          id: string;
          top: number;
          input: string;
          category?: Category;
        }>();
        const active = ref<{ id: string; top?: number }[]>([]);
        let withdrawn: string | undefined;
        const source: CatalogueSource = {
          async read(target) {
            if (mode === "loading") return new Promise(() => {});
            if (!target)
              return {
                kind: "categories",
                categories:
                  mode === "empty"
                    ? []
                    : mode === "single"
                      ? [{ id: "spell", count: spells.length }]
                      : [
                          { id: "spell", count: spells.length },
                          { id: "class", count: 0 },
                        ],
              };
            if (typeof target === "object" && "query" in target) {
              const query = target.query.trim().toLowerCase();
              return {
                kind: "matches",
                entries: spells
                  .filter((row) => row.id !== withdrawn && mode !== "empty")
                  .flatMap((row) => {
                    const de = row.de?.toLowerCase();
                    const en = row.en.toLowerCase();
                    if (!de?.includes(query) && !en.includes(query)) return [];
                    return [
                      {
                        ...row,
                        matched: de?.includes(query)
                          ? ("de" as const)
                          : ("en" as const),
                        exact: de === query || en === query,
                      },
                    ];
                  }),
              };
            }
            if (typeof target === "object" && "id" in target) {
              const entry = spells.find((row) => row.id === target.id);
              if (mode === "withdrawn") withdrawn = target.id;
              if (
                !entry ||
                withdrawn === target.id ||
                target.from !== (search.value ? undefined : "catalogue")
              )
                throw new CatalogueReadError("unavailable");
              if (active.value.at(-1)?.id !== target.id) {
                if (mode === "lostOnReturn") withdrawn = choice.value?.id;
                if (mode === "invalidSwitch")
                  throw new CatalogueReadError("integrity");
                if (mode === "switch" && !failed) {
                  failed = true;
                  throw new CatalogueReadError("network");
                }
              }
              if (mode === "broken") throw new CatalogueReadError("integrity");
              if (mode === "detail" && !failed) {
                failed = true;
                throw new CatalogueReadError("network");
              }
              return detail(entry);
            }
            if (mode === "retry" && !failed) {
              failed = true;
              throw new CatalogueReadError("network");
            }
            return {
              kind: "entries",
              entries:
                target === "spell"
                  ? spells.filter((row) => row.id !== withdrawn)
                  : [],
            };
          },
        };
        provide(catalogueSourceKey, source);
        return () => {
          const current = active.value.at(-1);
          return current
            ? h(AsyncPublishedRule, {
                id: current.id,
                readingTop: current.top,
                catalogue: !search.value,
                fromCategory: !search.value,
                fromSearch: !!search.value,
                previousVariant: active.value.length > 1,
                onBack: () => {
                  active.value.pop();
                },
                onResults: () => {
                  active.value = [];
                },
                onVariant: (id: string, top: number) => {
                  current.top = top;
                  active.value.push({ id });
                  scrollTo(0, 0);
                },
              })
            : h(AsyncCatalogue, {
                choice: choice.value,
                search: search.value,
                onMatch: (id: string, input: string, category?: Category) => {
                  choice.value = undefined;
                  search.value = { id, input, category, top: scrollY };
                  active.value = [{ id }];
                  scrollTo(0, 0);
                },
                onRead: (id: string) => {
                  search.value = undefined;
                  choice.value = { id, top: scrollY };
                  active.value = [{ id }];
                  scrollTo(0, 0);
                },
                key: category.value ?? "overview",
                category: category.value,
                restore: category.value ? undefined : restore.value,
                onOpen: (id: Category) => {
                  restore.value = { category: id, top: scrollY };
                  search.value = undefined;
                  choice.value = undefined;
                  category.value = id;
                },
                onBack: () => {
                  choice.value = undefined;
                  search.value = undefined;
                  category.value = undefined;
                },
              });
        };
      },
    }),
  };
}
export const Variantenwechsel = scene("switch");
export const Variantenfehler = scene("invalidSwitch");
export const AuswahlEntfallen = scene("lostOnReturn");
export const Entzogen = scene("withdrawn");
export const Verweisfehler = scene("broken");
export const Lesefehler = scene("detail");
export const Kategorien = scene("ready");
export const NurZauber = scene("single");
export const Leer = scene("empty");
export const Laden = scene("loading");
export const Wiederholen = scene("retry");
