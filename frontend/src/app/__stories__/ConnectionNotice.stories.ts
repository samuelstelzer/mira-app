import type { Meta, StoryObj } from "@storybook/vue3-vite";
import ConnectionNotice from "@/app/ConnectionNotice.vue";
const meta = {
  title: "Konto/Verbindung",
  component: ConnectionNotice,
} satisfies Meta<typeof ConnectionNotice>;
export default meta;
export const Unterbrochen: StoryObj<typeof meta> = {};
