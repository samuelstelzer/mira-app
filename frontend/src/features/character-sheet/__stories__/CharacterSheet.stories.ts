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
const swords = [
  "00000000-0000-4000-8000-000000000201",
  "00000000-0000-4000-8000-000000000202",
];
export const Inventar: StoryObj<typeof meta> = {
  args: {
    character: buildCharacterSheet({
      ...mira,
      inventory: swords.map((id) => ({
        id,
        quantity: 1,
        name: {
          de: "Langschwert der Wintersturmlichtungswächterin",
          en: "Longsword of the Winterstorm Glade Warden",
        },
      })),
      input: {
        ...mira.input,
        items: swords.map((id) => ({
          id,
          definitionId: "blade",
          equipped: false,
        })),
        itemDefinitions: [{ id: "blade" }],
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
    character: buildCharacterSheet({
      name: mira.name,
      input: mira.input,
      inventory: mira.inventory,
    }),
  },
};
export const Light = { ...Mira, parameters: { theme: "light" } };
export const Slow = {
  args: {
    character: buildCharacterSheet({
      ...mira,
      inventory: [],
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
