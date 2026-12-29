import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import { h, provide } from "vue";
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
  { id: "bless", category: "spell", de: "Segnen", en: "Bless" },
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
function scene(mode: "ready" | "loading" | "retry"): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        let failed = false;
        const source: CatalogueSource = {
          async read(target) {
            if (typeof target !== "object") throw new Error("Expected a query");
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
        return () => h(AsyncNameSearch);
      },
    }),
  };
}
export const Suchen = scene("ready");
export const Laden = scene("loading");
export const Wiederholen = scene("retry");
