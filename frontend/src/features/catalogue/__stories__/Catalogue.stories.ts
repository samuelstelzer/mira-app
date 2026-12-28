import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import { h, provide, ref } from "vue";
import AsyncCatalogue from "@/features/catalogue/AsyncCatalogue.vue";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import {
  CatalogueReadError,
  type CatalogueSource,
  type Category,
} from "@/features/catalogue/ports/catalogueSource";

setup((app) => {
  app.use(createPinia()).use(PiniaColada);
});
const meta = { title: "Katalog", component: AsyncCatalogue } satisfies Meta<
  typeof AsyncCatalogue
>;
export default meta;
const spells = [
  { id: "bless", de: "Segnen", en: "Bless" },
  { id: "beacon", de: null, en: "Beacon" },
  {
    id: "oath",
    de: "Schwur der Wächterinnen des versunkenen Sternenobservatoriums",
    en: "Oath of the Keepers of the Sunken Astronomical Observatory",
  },
];
function scene(
  mode: "ready" | "loading" | "empty" | "retry" | "single",
): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        const category = ref<Category>();
        const restore = ref<{ category: Category; top: number }>();
        let failed = false;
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
                      ? [{ id: "spell", count: 3 }]
                      : [
                          { id: "spell", count: 3 },
                          { id: "class", count: 0 },
                        ],
              };
            if (mode === "retry" && !failed) {
              failed = true;
              throw new CatalogueReadError("network");
            }
            return {
              kind: "entries",
              entries: target === "spell" ? spells : [],
            };
          },
        };
        provide(catalogueSourceKey, source);
        return () =>
          h(AsyncCatalogue, {
            key: category.value ?? "overview",
            category: category.value,
            restore: category.value ? undefined : restore.value,
            onOpen: (id: Category) => {
              restore.value = { category: id, top: scrollY };
              category.value = id;
            },
            onBack: () => {
              category.value = undefined;
            },
          });
      },
    }),
  };
}
export const Kategorien = scene("ready");
export const NurZauber = scene("single");
export const Leer = scene("empty");
export const Laden = scene("loading");
export const Wiederholen = scene("retry");
