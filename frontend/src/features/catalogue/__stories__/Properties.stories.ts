import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { h, provide } from "vue";
import AsyncPublishedRule from "@/features/catalogue/AsyncPublishedRule.vue";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import type { CatalogueData } from "@/features/catalogue/ports/catalogueSource";
setup((app) => {
  app.use(createPinia()).use(PiniaColada);
});
const meta = { title: "Katalog/Eigenschaften" } satisfies Meta;
export default meta;
type Rule = Extract<CatalogueData, { kind: "rule" }>["rule"];
function example(rule: Rule): StoryObj {
  return {
    render: () => ({
      setup() {
        provide(catalogueSourceKey, {
          read: async () => ({ kind: "rule", rule }),
        });
        return () => h(AsyncPublishedRule, { id: rule.id, catalogue: true });
      },
    }),
  };
}
const base = {
  edition: "2024",
  sources: [
    {
      publication: {
        year: 2024,
        revision: "1",
        translations: {
          de: { name: "Gezeitenbuch", abbreviation: "GB" },
          en: { name: "Tidebook", abbreviation: "TB" },
        },
      },
      locations: {
        de: { page: 12, section: "Fokusformen" },
        en: { page: 15, section: "Focus forms" },
      },
    },
  ],
};
export const Fokus = example({
  ...base,
  id: "focus",
  category: "equipment",
  de: "Gezeitenfokus",
  en: "Tidal focus",
  description: { de: "Einzeln (ohne Hülle).", en: "Single (without a case)." },
  forms: [
    {
      name: { de: "Kristall", en: "Crystal" },
      weightKg: { value: 0.5 },
      costGoldPieces: { value: 10 },
    },
    {
      name: { de: "Stab", en: "Staff" },
      weightKg: { value: 2 },
      costGoldPieces: { value: 5 },
    },
    {
      name: { de: "Muschel", en: "Shell" },
      weightKg: { status: "restricted" },
      costGoldPieces: { status: "unknown" },
    },
    {
      name: {
        de: "Perlmuttverzierter Leuchtturmschlüssel",
        en: "Mother-of-pearl lighthouse key",
      },
      weightKg: { status: "varies" },
      costGoldPieces: { status: "disputed" },
    },
  ],
});
