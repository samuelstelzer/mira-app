import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { mira } from "./mira";
import { grantExample } from "./grantExample";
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
export const Quellenwechsel: StoryObj<typeof meta> = {
  args: { character: buildCharacterSheet(grantExample) },
};
export const Nera: StoryObj<typeof meta> = {
  args: { character: buildCharacterSheet(nera) },
};
export const DeutscheFundstelle: StoryObj<typeof meta> = {
  args: {
    page: { spellId: "light", classId: "ranger", grantKey: "guidingLight" },
    character: buildCharacterSheet({
      ...nera,
      spells: nera.spells?.map((spell) => ({
        ...spell,
        sources: spell.sources.map((source) =>
          source.material?.kind === "original"
            ? {
                ...source,
                material: {
                  kind: "original",
                  wordingEn: source.material.wordingEn,
                },
                locations: {
                  de: {
                    ...source.locations.de,
                    url: "https://example.test/17",
                  },
                },
              }
            : source,
        ),
      })),
    }),
  },
};
export const EnglischeFundstelle: StoryObj<typeof meta> = {
  args: {
    page: { spellId: "mist", classId: "ranger", grantKey: "mistCall" },
    character: buildCharacterSheet({
      ...nera,
      spells: nera.spells?.map((spell) => ({
        ...spell,
        sources: spell.sources.map((source) => ({
          ...source,
          locations: { en: source.locations.en },
        })),
      })),
    }),
  },
};
export const LangeZaubernamen: StoryObj<typeof meta> = {
  args: {
    character: buildCharacterSheet({
      ...nera,
      spells: nera.spells?.map((spell) => ({
        ...spell,
        name: { de: "Sternenlicht der Wintersturmlichtung" },
        sourceName: { de: "Wintersturmlichtungspfadfinderin" },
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
