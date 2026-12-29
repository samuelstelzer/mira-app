import type { Meta, StoryObj } from "@storybook/vue3-vite";
import AccountEntry from "@/app/AccountEntry.vue";
import { shallowRef } from "vue";
import type { CharacterDraftViewModel } from "@/features/character-sheet";
const meta = {
  title: "Konto/Einstieg",
  component: AccountEntry,
} satisfies Meta<typeof AccountEntry>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Leer: Story = {
  args: { state: "empty" },
  render: (args) => ({
    components: { AccountEntry },
    setup() {
      return { args, draft: shallowRef<CharacterDraftViewModel>() };
    },
    template:
      '<AccountEntry v-bind="args" :draft="draft" @edit="draft = $event" @discard="draft = undefined" />',
  }),
};
export const Mehrere: Story = { args: { state: "multiple" } };
export const Verweigert: Story = {
  name: "Nicht verfügbar",
  args: { state: "denied" },
};
export const Abgelaufen: Story = { args: { state: "expired" } };
