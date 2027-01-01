import type { Meta, StoryObj } from "@storybook/vue3-vite";
import CreationRecovery from "@/app/CreationRecovery.vue";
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

const draft = {
  name: "Nera " + "Morgenstern".repeat(12),
  dexterity: "16",
  rules: true,
};
export const Konflikt: Story = {
  args: {
    state: "empty",
    draft,
    saveState: "conflict",
    comparison: { name: draft.name, baseAbilities: { dexterity: 9 } },
  },
};
export const Nebenan: Story = {
  args: { state: "empty", draft, saveState: "peer", pending: true },
};
export const Aktualisierung: Story = {
  args: { state: "empty", draft, saveState: "refreshing" },
};
export const Unbestaetigt: Story = {
  args: { state: "empty", draft, saveState: "unknown" },
  render: (args) => ({
    components: { AccountEntry, CreationRecovery },
    setup() {
      return { args, checking: shallowRef(false) };
    },
    template:
      '<CreationRecovery :checking="checking" @retry="checking=true" /><AccountEntry v-bind="args" />',
  }),
};
export const Abgelehnt: Story = {
  args: { state: "empty", draft, saveState: "rules" },
};
