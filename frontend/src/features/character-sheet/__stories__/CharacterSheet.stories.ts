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
export const Zauberplaetze: StoryObj<typeof meta> = {
  args: {
    character: {
      ...buildCharacterSheet(nera),
      spellSlots: [
        {
          key: "shared",
          pool: "shared",
          sources: [
            {
              id: "mage",
              name: {
                de: "Wintersturmlichtungsmagierin",
                en: "Winterglade spellcaster",
              },
              edition: "2024",
              recovery: "long",
            },
            {
              id: "ranger",
              name: { de: "Waldläufer", en: "Ranger" },
              edition: "2024",
              recovery: "long",
            },
          ],
          ranks: [
            { rank: 1, remaining: 0, maximum: 4 },
            { rank: 2, remaining: null, maximum: 2 },
          ],
        },
        {
          key: "pact",
          pool: "pact",
          sources: [
            {
              id: "pact",
              name: { de: "Hexenmeister", en: "Warlock" },
              edition: "2024",
              recovery: "shortOrLong",
            },
          ],
          ranks: [{ rank: 2, remaining: 1, maximum: 1 }],
        },
      ],
    },
  },
};
export const PlatzAusgeben: StoryObj<typeof meta> = {
  args: {
    ...Zauberplaetze.args,
    slotActive: true,
    previews: [
      {
        id: "draft",
        state: "draft",
        rank: 2,
        pactSourceId: "pact",
        sameSession: true,
        remaining: 1,
      },
    ],
  },
};
export const MitPlatzFortsetzen: StoryObj<typeof meta> = {
  args: {
    ...PlatzAusgeben.args,
    previews: PlatzAusgeben.args?.previews?.map((draft) => ({
      ...draft,
      activate: "resume",
      evening: 12,
    })),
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

export const Trefferwuerfel: StoryObj<typeof meta> = {
  args: {
    playActive: true,
    character: {
      ...overview,
      hitDice: [
        {
          classId: "ranger",
          source: {
            name: {
              de: "Wintersturmlichtungswaldläuferin",
              en: "Winterglade ranger",
            },
            edition: "2024",
          },
          die: 10,
          maximum: 3,
          remaining: null,
          recovery: "long",
        },
        {
          classId: "warlock",
          source: {
            name: { de: "Hexenmeister", en: "Warlock" },
            edition: "2024",
          },
          die: 8,
          maximum: 2,
          remaining: 2,
          recovery: "long",
        },
      ],
    },
    previews: [
      {
        id: "one",
        dice: { classId: "warlock", die: 8, input: "1" },
        remaining: 2,
        sameSession: true,
        state: "draft",
      },
    ],
  },
};

export const Zaehler: StoryObj<typeof meta> = {
  args: {
    playActive: true,
    character: {
      ...overview,
      counters: [
        {
          key: "focus",
          sourceId: "ranger",
          source: {
            de: "Wintersturmlichtungswaldläuferin",
            en: "Winterglade ranger",
          },
          name: { de: "Fokus", en: "Focus" },
          description: {
            de: "Für drei Techniken.",
            en: "For three techniques.",
          },
          unit: "points",
          minimum: 1,
          remaining: 3,
          maximum: 5,
          recovery: "shortOrLong",
          links: [
            {
              key: "leap",
              name: { de: "Weitsprung", en: "Long jump" },
              cost: 2,
            },
          ],
        },
        {
          key: "echo",
          sourceId: "grove",
          source: { de: "Hain", en: "Grove" },
          name: { de: "Nachhall", en: "Echo" },
          description: { de: "Für den Waldruf.", en: "For the forest call." },
          unit: "uses",
          maximum: 4,
          recovery: "long",
          links: [],
        },
      ],
    },
    previews: [
      {
        id: "one",
        counter: {
          sourceId: "ranger",
          key: "focus",
          input: "2",
          linkKey: "leap",
        },
        remaining: 3,
        sameSession: true,
        state: "draft",
      },
    ],
  },
};

export const Kostenwahl: StoryObj<typeof meta> = {
  args: {
    character: {
      ...buildCharacterSheet({
        ...mira,
        counters: [
          {
            sourceId: "example:feat:star-step:2024",
            key: "freeUse",
            unit: "uses",
            maximum: 1,
            remaining: 1,
            recovery: "long",
            source: {
              de: "Talent · Sternenschritt der Wintersturmlichtung",
              en: "Feat · Star Step of the Winterstorm Glade",
            },
            name: { de: "Gratisanwendung", en: "Free use" },
            description: {
              de: "Einmal je langer Rast oder mit einem gemeinsamen Zauberplatz des 1. Grades.",
              en: "Once per long rest or with one shared rank 1 spell slot.",
            },
            links: [
              {
                key: "step",
                cost: 1,
                name: { de: "Sternenschritt", en: "Star Step" },
              },
            ],
          },
        ],
      }),
      spellSlots: [
        {
          pool: "shared",
          key: "shared",
          sources: [
            {
              id: "mage",
              name: { de: "Magier", en: "Wizard" },
              edition: "2024",
              recovery: "long",
            },
          ],
          ranks: [{ rank: 1, remaining: 1, maximum: 4 }],
        },
      ],
    },
    playActive: true,
    slotActive: true,
    previews: [
      {
        feat: "example:feat:star-step:2024",
        counter: {
          sourceId: "example:feat:star-step:2024",
          key: "freeUse",
          linkKey: "step",
          input: "1",
        },
        remaining: 1,
        sameSession: true,
        id: "draft",
        state: "draft",
      },
    ],
  },
};
