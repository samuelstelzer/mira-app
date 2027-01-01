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
export const Material = example({
  ...base,
  id: "fire-mark",
  category: "spell",
  rank: 1,
  de: "Feuerzeichen",
  en: "Fire mark",
  sources: base.sources.map((source) => ({
    ...source,
    locations: {
      de: { section: "Feuer", page: 30 },
      en: { section: "Fire", page: 33 },
    },
  })),
  components: {
    verbal: "required",
    somatic: "required",
    material: {
      status: "required",
      name: { de: "Rubinstaub", en: "Ruby dust" },
      minimumValue: { goldPieces: 50 },
      consumption: "consumed",
    },
  },
});
export const Profil = example({
  ...base,
  id: "sentinel",
  category: "creature",
  de: "Riffwächter",
  en: "Reef sentinel",
  description: {
    de: "Er bewacht den Hafen (auch bei Ebbe).",
    en: "It guards the harbour (even at low tide).",
  },
  sources: base.sources.map((source) => ({
    ...source,
    locations: {
      de: { section: "Wächter der Küste", page: 24 },
      en: { section: "Coastal guardians", page: 29 },
    },
  })),
  profile: {
    hitPoints: {
      fixed: { value: 45 },
      roll: { count: 6, faces: 10, modifier: 12 },
    },
    initiative: { fixed: { value: 10 }, modifier: { value: 0 } },
  },
});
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
