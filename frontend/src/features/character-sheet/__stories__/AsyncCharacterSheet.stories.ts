import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import { h, provide } from "vue";
import { mira } from "./mira";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import {
  CharacterReadError,
  type CharacterSource,
} from "@/features/character-sheet/ports/characterSource";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";

setup((app) => {
  app.use(createPinia()).use(PiniaColada);
});

const meta = {
  title: "Spielansicht/Abruf",
  component: AsyncCharacterSheet,
} satisfies Meta<typeof AsyncCharacterSheet>;

export default meta;

function scene(source: () => CharacterSource): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        provide(characterSourceKey, source());
        return () => h(AsyncCharacterSheet);
      },
    }),
  };
}

export const Trankstapel = scene(() => {
  const item = "00000000-0000-4000-8000-000000000311";
  const definitionId = "potion";
  const stacks = new Map([[item, 3]]);
  const name = {
    de: "Heiltrank der Wintersturmlichtungswächterin",
    en: "Healing potion of the Winterstorm Glade Warden",
  };
  const drafts = new Map<
    string,
    import("@/features/character-sheet/ports/characterSource").CountDraft
  >();
  return {
    async read() {
      return {
        ...mira,
        stackOptions: [
          { id: definitionId, origin: "homebrew", basis: "allowed", name },
        ],
        inventory: Array.from(stacks, ([id, quantity]) => ({
          id,
          quantity,
          basis: String(quantity),
          definitionId,
          name,
        })),
      };
    },
    counts: {
      load: () => [...drafts.values()],
      store(id, _, draft) {
        if (draft) drafts.set(id, draft);
        else drafts.delete(id);
      },
      observe: () => () => {},
      async submit(command) {
        const id = command.item === "new" ? crypto.randomUUID() : command.item;
        const total =
          "total" in command
            ? command.total
            : (stacks.get(id) ?? 0) + command.amount;
        if (total) stacks.set(id, total);
        else stacks.delete(id);
        return command.item === "new"
          ? { outcome: "saved", item: id }
          : "saved";
      },
    },
  };
});
export const Laden = scene(() => ({ read: () => new Promise(() => {}) }));
export const Verbindung: StoryObj<typeof meta> = {
  ...scene(() => {
    let first = true;
    return {
      async read() {
        const equipped = !first;
        first = false;
        return {
          ...mira,
          inventory: [...mira.inventory, { id: "plate", quantity: 1 }],
          input: {
            ...mira.input,
            baseAbilities: { ...mira.input.baseAbilities, dexterity: 15 },
            itemDefinitions: [
              ...mira.input.itemDefinitions,
              {
                id: "plate",
                armorClass: { base: 18, modifiers: [] },
                armorClassBonus: 3,
              },
            ],
            items: [
              ...mira.input.items.map((item) =>
                item.id === "armor" ? { ...item, equipped: !equipped } : item,
              ),
              { id: "plate", definitionId: "plate", equipped },
            ],
          },
        };
      },
    };
  }),
  parameters: { longLabels: true },
};
export const Aktualisierung = scene(() => {
  let reads = 0;
  return {
    async read() {
      reads++;
      if (reads === 1) return mira;
      if (reads === 2) throw new CharacterReadError("network");
      const [first, ...later] = mira.input.levels;
      return {
        ...mira,
        input: {
          ...mira.input,
          levels: [
            first,
            ...later.map((level) =>
              level.id === "l5" ? { ...level, hitPointRoll: 5 } : level,
            ),
          ],
        },
      };
    },
  };
});
export const FehlendeFigur = scene(() => ({
  async read() {
    throw new CharacterReadError("missing");
  },
}));
export const TechnischerFehler = scene(() => ({
  async read() {
    throw new CharacterReadError("unavailable");
  },
}));
export const UngueltigerBogen = scene(() => ({
  async read() {
    throw new CharacterReadError("integrity");
  },
}));
export const LangeBeschriftung: StoryObj<typeof meta> = {
  ...TechnischerFehler,
  parameters: { longLabels: true },
};
export const NeuerVersuch = scene(() => {
  let first = true;
  return {
    async read() {
      if (first) {
        first = false;
        throw new CharacterReadError("unavailable");
      }
      return mira;
    },
  };
});
