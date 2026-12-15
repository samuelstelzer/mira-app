import type { Meta, StoryObj } from "@storybook/vue3-vite";
import mira from "../../../../../examples/mondwacht/mira.json";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";

const meta = {
  title: "Spielansicht",
  component: CharacterSheet,
} satisfies Meta<typeof CharacterSheet>;

export default meta;

export const Mira: StoryObj<typeof meta> = { args: { character: mira } };
export const Light = { ...Mira, parameters: { theme: "light" } };
export const Slow = {
  args: { character: { ...mira, initiativeBonus: -1, speedFeet: 0 } },
};
