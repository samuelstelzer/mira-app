import type { Meta, StoryObj } from "@storybook/vue3-vite";
import PartialSheet from "@/features/character-sheet/PartialSheet.vue";
const meta = {
  title: "Spielansicht/Teilstand",
  component: PartialSheet,
} satisfies Meta<typeof PartialSheet>;
export default meta;
export const Nera: StoryObj<typeof meta> = {
  args: {
    sheet: {
      kind: "partial",
      name: "Nera",
      edition: "2024",
      baseAbilities: { dexterity: 16 },
      modifiers: { dexterity: 3 },
      initiativeBonus: 3,
      armorClass: 13,
    },
  },
};
