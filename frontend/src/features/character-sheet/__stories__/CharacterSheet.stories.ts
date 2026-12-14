import type { Meta, StoryObj } from "@storybook/vue3-vite";
import mira from "../../../../../examples/mondwacht/mira.json";
import CharacterSheet from "../CharacterSheet.vue";

const meta = {
  title: "Spielansicht",
  component: CharacterSheet,
} satisfies Meta<typeof CharacterSheet>;

export default meta;

function state(
  currentHitPoints: number | null,
  maxHitPoints = mira.maxHitPoints,
): StoryObj<typeof meta> {
  return {
    args: {
      character: {
        name: mira.name,
        level: mira.level,
        currentHitPoints,
        maxHitPoints,
      },
    },
  };
}

export const Mira = state(mira.currentHitPoints);
export const Pergament = { ...Mira, parameters: { light: true } };
export const Unknown = state(null);
export const Empty = state(0);
export const Full = state(42);
export const Half = state(21);
export const BelowHalf = state(20);
export const OddMaximum = state(21, 43);
