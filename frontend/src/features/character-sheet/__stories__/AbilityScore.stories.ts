import type { Meta, StoryObj } from "@storybook/vue3-vite";
import AbilityScore from "@/features/character-sheet/AbilityScore.vue";
import { abilityNames } from "@/features/character-sheet/characterSource";

const meta = {
  title: "Charakterbogen/Attribut",
  component: AbilityScore,
  decorators: [() => ({ template: "<dl><story /></dl>" })],
  argTypes: { name: { control: "select", options: abilityNames } },
} satisfies Meta<typeof AbilityScore>;

export default meta;

export const Positive: StoryObj<typeof meta> = {
  args: { name: "dexterity", score: 16 },
};
export const Neutral: StoryObj<typeof meta> = {
  args: { name: "intelligence", score: 10 },
};
export const Negative: StoryObj<typeof meta> = {
  args: { name: "charisma", score: 8 },
};
