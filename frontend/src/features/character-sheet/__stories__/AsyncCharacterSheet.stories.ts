import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import { h, provide } from "vue";
import mira from "../../../../../examples/mondwacht/mira.json";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import {
  CharacterReadError,
  characterSourceKey,
  type CharacterSource,
} from "@/features/character-sheet/characterSource";

setup((app) => {
  app.use(createPinia()).use(PiniaColada);
});

const meta = {
  title: "Spielansicht/Abruf",
  component: AsyncCharacterSheet,
} satisfies Meta<typeof AsyncCharacterSheet>;

export default meta;

function scene(source: () => CharacterSource): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        provide(characterSourceKey, source());
        return () => h(AsyncCharacterSheet);
      },
    }),
  };
}

export const Laden = scene(() => ({ read: () => new Promise(() => {}) }));
export const FehlendeFigur = scene(() => ({
  async read() {
    throw new CharacterReadError("missing");
  },
}));
export const TechnischerFehler = scene(() => ({
  async read() {
    throw new CharacterReadError("unavailable");
  },
}));
export const LangeBeschriftung: StoryObj<typeof meta> = {
  ...TechnischerFehler,
  parameters: { longLabels: true },
};
export const NeuerVersuch = scene(() => {
  let first = true;
  return {
    async read() {
      if (first) {
        first = false;
        throw new CharacterReadError("unavailable");
      }
      return mira;
    },
  };
});
