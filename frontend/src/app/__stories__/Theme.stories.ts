import type { Meta, StoryObj } from "@storybook/vue3-vite";
import ThemeOverview from "./ThemeOverview.vue";

const meta = {
  title: "Design/Theme",
  component: ThemeOverview,
} satisfies Meta<typeof ThemeOverview>;

export default meta;
export const Overview: StoryObj<typeof meta> = { name: "Übersicht" };
