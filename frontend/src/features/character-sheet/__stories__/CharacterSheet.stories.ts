import type { Meta, StoryObj } from "@storybook/vue3-vite";
import mira from "../../../../../examples/mondwacht/mira.json";
import CharacterSheet from "../CharacterSheet.vue";

const meta = {
  title: "Spielansicht",
  component: CharacterSheet,
} satisfies Meta<typeof CharacterSheet>;

export default meta;

export const Mira: StoryObj<typeof meta> = {
  args: {
    character: {
      name: mira.name,
      level: mira.level,
      currentHitPoints: mira.currentHitPoints,
      maxHitPoints: mira.maxHitPoints,
    },
  },
};
