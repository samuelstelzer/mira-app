import { it, expect } from "vitest";
import { readCharacter, type CharacterReader } from "../character.ts";

const rules = {
  abilityScoreMaximum: "max",
  hitPoints: "hp",
  armorClass: "ac",
  initiative: "init",
};
function reader(overrides: Partial<CharacterReader> = {}): CharacterReader {
  const defs = new Map<string, [string, Record<string, unknown>]>([
    ["set", ["rule-set", { rules }]],
    ["max", ["rule", { mechanic: "abilityScoreMaximum", default: 20 }]],
    [
      "hp",
      [
        "rule",
        {
          mechanic: "hitPoints",
          ability: "constitution",
          firstLevel: "hitDieMaximum",
          gainMinimum: 1,
        },
      ],
    ],
    [
      "ac",
      [
        "rule",
        { mechanic: "armorClass", unarmored: { base: 10, modifiers: [] } },
      ],
    ],
    ["init", ["rule", { mechanic: "initiative", ability: "wisdom" }]],
    ["species", ["species", { speedFeet: 30 }]],
    ["class", ["class", { hitDie: 10 }]],
    ["background", ["background", { abilityScoreIncrease: [2, 1] }]],
  ]);
  return {
    selected: async () => ({ id: "set", revision: 1 }),
    find: async (_, id) => {
      const entry = defs.get(id);
      if (entry)
        return {
          identity: { id, type: entry[0], edition: null },
          data: entry[1],
          version: { namespace: "test", version: "C" },
        };
    },
    own: async () => undefined,
    character: async () => ({
      contextId: "ctx",
      name: "Anderer Name",
      origin: {
        creationRules: "2024",
        species: { speciesId: "species" },
        background: {
          backgroundId: "background",
          selections: { abilityScoreIncrease: { dexterity: 2, wisdom: 1 } },
        },
      },
      baseAbilities: {
        strength: 12,
        dexterity: 13,
        constitution: 14,
        intelligence: 10,
        wisdom: 13,
        charisma: 8,
      },
      levels: [
        { id: "1", classId: "class" },
        {
          id: "2",
          classId: "class",
          hitPointRoll: 3,
          hitPointRollAdjustment: 0,
        },
      ],
    }),
    items: async () => [],
    ...overrides,
  };
}
it("reads the configured character and resolves shared definitions once", async () => {
  const result = await readCharacter(reader());
  expect(result?.character.name).toBe("Anderer Name");
  expect(result?.definitions.filter((d) => d.id === "class")).toHaveLength(1);
  expect(result?.definitions.find((d) => d.id === "init")?.data.ability).toBe(
    "wisdom",
  );
});
it("distinguishes a missing character", async () => {
  expect(
    await readCharacter(reader({ character: async () => undefined })),
  ).toBeUndefined();
});
it.each(["set", "class", "init", "species", "max", "background"])(
  "rejects ambiguous %s",
  async (key) => {
    await expect(
      readCharacter(
        reader({
          own: async (contextId, id) =>
            id === key
              ? {
                  contextId,
                  id,
                  revision: 1,
                  type: "item",
                  references: [],
                  data: {},
                }
              : undefined,
        }),
      ),
    ).rejects.toThrow("Mehrdeutige Definition");
  },
);
it("rejects an incomplete rule set", async () => {
  const r = reader();
  await expect(
    readCharacter(
      reader({
        find: async (ctx, id) => (id === "hp" ? undefined : r.find(ctx, id)),
      }),
    ),
  ).rejects.toThrow("Pflichtdefinition fehlt");
});
it("rejects duplicate levels", async () => {
  const c = await reader().character("id");
  if (!c?.levels[1]) throw Error();
  c.levels[1].id = "1";
  await expect(
    readCharacter(reader({ character: async () => c })),
  ).rejects.toThrow("Doppelte ID");
});

it.each(["compendium", "homebrew"] as const)(
  "rejects an ambiguous item even with %s origin",
  async (origin) => {
    const base = reader();
    const r = reader({
      items: async () => [
        {
          id: "example",
          definitionId: "armor",
          origin,
          equipped: true,
          attuned: false,
          quantity: 1,
        },
      ],
      find: async (ctx, id) =>
        id === "armor"
          ? {
              identity: { id, type: "item", edition: null },
              data: {},
              version: { namespace: "test", version: "C" },
            }
          : base.find(ctx, id),
      own: async (contextId, id) =>
        id === "armor"
          ? {
              id,
              type: "item",
              contextId,
              revision: 1,
              data: {},
              references: [],
            }
          : undefined,
    });
    await expect(readCharacter(r)).rejects.toThrow("Mehrdeutige Definition");
  },
);
it("refuses a rule of a different mechanic", async () => {
  const base = reader();
  const r = reader({
    find: async (ctx, id) =>
      id === "init" ? base.find(ctx, "hp") : base.find(ctx, id),
  });
  await expect(readCharacter(r)).rejects.toThrow("Falsche Regel");
});
it("rejects a GR01-only selection for the overview", async () => {
  const base = reader();
  const r = reader({
    find: async (ctx, id) => {
      const def = await base.find(ctx, id);
      if (def && id === "set")
        def.data = { rules: { abilityScoreMaximum: "max" } };
      return def;
    },
  });
  await expect(readCharacter(r)).rejects.toThrow("Regelverweis fehlt");
});
it("rejects stacked equipment", async () => {
  await expect(
    readCharacter(
      reader({
        items: async () => [
          {
            id: "boots",
            definitionId: "boot",
            origin: "homebrew",
            equipped: true,
            attuned: false,
            quantity: 2,
          },
        ],
      }),
    ),
  ).rejects.toThrow("Ungültige Menge");
});
