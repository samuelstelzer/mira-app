import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { mira } from "./mira";
import { nera } from "./nera";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";

const buildCharacterSheet = createSheetBuilder();
const overview = buildCharacterSheet(mira);
const meta = {
  title: "Spielansicht",
  component: CharacterSheet,
} satisfies Meta<typeof CharacterSheet>;

export default meta;

export const Mira: StoryObj<typeof meta> = { args: { character: overview } };
export const Unequipped: StoryObj<typeof meta> = {
  args: {
    character: buildCharacterSheet({
      ...mira,
      input: {
        ...mira.input,
        items: mira.input.items.map((item) =>
          item.id === "boots" ? { ...item, equipped: false } : item,
        ),
      },
    }),
  },
};
export const TwoPairs: StoryObj<typeof meta> = {
  args: {
    character: buildCharacterSheet({
      ...mira,
      flyingFeet: 60,
      input: {
        ...mira.input,
        items: [
          { id: "spare", definitionId: "moon-boots", equipped: false },
          ...mira.input.items,
        ],
      },
    }),
  },
};
export const Nera: StoryObj<typeof meta> = {
  args: { character: buildCharacterSheet(nera) },
};
export const LangeZaubernamen: StoryObj<typeof meta> = {
  args: {
    character: buildCharacterSheet({
      ...nera,
      spells: nera.spells?.map((spell) => ({
        ...spell,
        name: { de: "Sternenlicht der Wintersturmlichtung" },
        className: { de: "Wintersturmlichtungspfadfinderin" },
      })),
    }),
  },
};
export const OhneBilder: StoryObj<typeof meta> = {
  args: {
    character: buildCharacterSheet({ name: mira.name, input: mira.input }),
  },
};
export const Light = { ...Mira, parameters: { theme: "light" } };
export const Slow = {
  args: {
    character: buildCharacterSheet({
      ...mira,
      input: {
        ...mira.input,
        baseAbilities: { ...mira.input.baseAbilities, dexterity: 5 },
        species: { id: "stationary", speedFeet: 0 },
        items: [],
        itemDefinitions: [],
      },
    }),
  },
};
