import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import { h, provide } from "vue";
import { mira } from "./mira";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import {
  CharacterReadError,
  type CharacterSource,
  type CountDraft,
  type EquipmentDraft,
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

export const Schaden = scene(() => ({
  async read() {
    return {
      ...mira,
      name: "Araminta von der unvergänglichen Dämmerwacht",
      input: {
        ...mira.input,
        health: { current: 35, temporary: 5 },
        hitPointBonus: { once: 8, perLevel: 2 },
      },
    };
  },
}));
export const Trefferpunkte = scene(() => ({
  async read() {
    return {
      ...mira,
      input: {
        ...mira.input,
        health: { current: 29, temporary: 9 },
        hitPointBonus: { once: 8, perLevel: 2 },
      },
    };
  },
}));
export const Luecken = scene(() => ({
  async read() {
    const [first, ...rest] = mira.input.levels;
    return {
      ...mira,
      input: {
        ...mira.input,
        health: { current: 0 },
        levels: [
          first,
          ...rest.map((row) => ({ ...row, hitPointRoll: "unknown" as const })),
        ],
      },
    };
  },
}));
export const Stiefel = scene(() => equipment(false));
export const Ruestung = scene(() => equipment(true));
function equipment(armor: boolean): CharacterSource {
  const name = {
    de: "Siebenmeilenstiefel der Wintersturmlichtungswächterin",
    en: "Seven-league boots of the Winterstorm Glade Warden",
  };
  const items = armor
    ? [
        {
          id: "armor-000104",
          definitionId: "leather",
          equipped: false,
          name: { de: "Beschlagene Lederrüstung +1", en: "+1 studded leather" },
        },
        {
          id: "armor-000105",
          definitionId: "plate",
          equipped: true,
          name: { de: "Platte", en: "Plate" },
        },
        {
          id: "armor-000106",
          definitionId: "shield",
          equipped: false,
          name: {
            de: "Schild der Wintersturmlichtungswächterin",
            en: "Shield of the Winterstorm Glade Warden",
          },
        },
      ]
    : ["pair-000105", "pair-000106"].map((id) => ({
        id,
        name,
        definitionId: "moon-boots",
        equipped: false,
      }));
  let version = 1;
  let draft: EquipmentDraft | undefined;
  return {
    async read() {
      return {
        ...mira,
        inventory: items.map(({ id, name }) => ({
          id,
          name,
          quantity: 1,
          attuned: false,
          equipmentBasis: String(version),
        })),
        input: {
          ...mira.input,
          itemDefinitions: armor
            ? [
                ...mira.input.itemDefinitions,
                { id: "plate", armorClass: { base: 18, modifiers: [] } },
                { id: "shield", armorClassBonus: 2 },
              ]
            : mira.input.itemDefinitions,
          items: items.map(({ id, definitionId, equipped }) => ({
            id,
            definitionId,
            equipped,
          })),
        },
      };
    },
    equipment: {
      load: () => (draft ? [draft] : []),
      store(_, __, next) {
        draft = next;
      },
      observe: () => () => {},
      async submit(command) {
        const pair = items.find((i) => i.id === command.item);
        if (!pair) return "unavailable";
        if (command.basis !== String(version)) return "conflict";
        pair.equipped = command.equipped;
        version++;
        return "saved";
      },
    },
  };
}

export const Einzelstuecke = scene(() => {
  const name = {
    de: "Langschwert der Wintersturmlichtungswächterin",
    en: "Longsword of the Winterstorm Glade Warden",
  };
  const itemOptions = ["2014", "2024", undefined].map((edition) => ({
    id: edition ?? "local",
    basis: edition ?? "local",
    edition,
    stackable: false,
    origin: edition ? ("compendium" as const) : ("homebrew" as const),
    name,
  }));
  const inventory: Awaited<ReturnType<CharacterSource["read"]>>["inventory"] =
    [];
  const drafts = new Map<string, CountDraft>();
  return {
    async read() {
      return { ...mira, itemOptions, inventory: [...inventory] };
    },
    counts: {
      load: () => [...drafts.values()],
      store(key, _, draft) {
        if (draft) drafts.set(key, draft);
        else drafts.delete(key);
      },
      observe: () => () => {},
      async submit(command) {
        if (
          !("amount" in command) ||
          command.amount !== 1 ||
          command.item !== "new"
        )
          return "invalid";
        const id = crypto.randomUUID();
        inventory.push({
          id,
          quantity: 1,
          definitionId: command.definitionId,
          name,
        });
        return { outcome: "saved", item: id };
      },
    },
  };
});

export const Trankstapel = scene(() => {
  const item = "00000000-0000-4000-8000-000000000311";
  const definitionId = "potion";
  const stacks = new Map([[item, 3]]);
  const name = {
    de: "Heiltrank der Wintersturmlichtungswächterin",
    en: "Healing potion of the Winterstorm Glade Warden",
  };
  const drafts = new Map<string, CountDraft>();
  return {
    async read() {
      return {
        ...mira,
        itemOptions: [
          {
            id: definitionId,
            stackable: true,
            origin: "homebrew",
            basis: "allowed",
            name,
          },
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
