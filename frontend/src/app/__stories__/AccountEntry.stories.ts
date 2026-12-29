import type { Meta, StoryObj } from "@storybook/vue3-vite";
import AccountEntry from "@/app/AccountEntry.vue";
const meta = {
  title: "Konto/Einstieg",
  component: AccountEntry,
} satisfies Meta<typeof AccountEntry>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Leer: Story = { args: { state: "empty" } };
export const Mehrere: Story = { args: { state: "multiple" } };
export const Verweigert: Story = {
  name: "Nicht verfügbar",
  args: { state: "denied" },
};
export const Abgelaufen: Story = { args: { state: "expired" } };
