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
  { id: "ward", language: "en", kind: "alternative", name: "Lunar Guard" },
  { id: "ward", language: "en", kind: "historical", name: "Silver Shelter" },
  { id: "ward", language: "de", kind: "historical", name: "Silberhort" },
  { id: "wind", language: "en", kind: "alternative", name: "Bless" },
] as const;
const names = [
  { id: "ward", category: "spell", de: "Mondschutz", en: "Moon Ward" },
  { id: "wind", category: "spell", de: "Zephyr", en: "Zephyr" },
  { id: "bless", category: "spell", de: "Segnen", en: "Bless" },
  { id: "blessing", category: "spell", de: "Ein Segen", en: "A Blessing" },
  { id: "beacon", category: "spell", de: null, en: "Beacon" },
  { id: "pathfinder", category: "class", de: "Pfadfinderin", en: "Pathfinder" },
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
              >((entry) => {
                const matches = (["en", "de"] as const).filter((lang) =>
                  entry[lang]?.toLowerCase().includes(q),
                );
                const exact = matches.find(
                  (lang) => entry[lang]?.toLowerCase() === q,
                );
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
                const matched =
                  exact ?? (matches.length === 2 ? "both" : matches[0]);
                return matched ? [{ ...entry, matched, exact: !!exact }] : [];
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
