import type { Meta, StoryObj } from "@storybook/vue3-vite";
import mira from "../../../../../examples/mondwacht/mira.json";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";

const meta = {
  title: "Spielansicht",
  component: CharacterSheet,
} satisfies Meta<typeof CharacterSheet>;

export default meta;

function state(currentHitPoints: number | null): StoryObj<typeof meta> {
  return {
    args: {
      character: {
        name: mira.name,
        level: mira.level,
        currentHitPoints,
        maxHitPoints: mira.maxHitPoints,
      },
    },
  };
}

export const Mira = state(mira.currentHitPoints);
export const Pergament = { ...Mira, parameters: { light: true } };
export const Unknown = state(null);
export const Empty = state(0);
export const Full = state(42);
