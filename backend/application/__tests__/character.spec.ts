import { beforeEach, describe, it, expect } from "vitest";
import {
  resolveEntry,
  readCharacter,
  type CharacterReader,
} from "../character.ts";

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
    ["mage", ["class", { hitDie: 6 }]],
    [
      "class",
      ["class", { hitDie: 10, translations: { de: { name: "Pfadfinderin" } } }],
    ],
    [
      "leather",
      [
        "item",
        {
          spells: [],
          armorClass: { base: 12, modifiers: [{ ability: "dexterity" }] },
          armorClassBonus: 1,
        },
      ],
    ],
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
describe("readCharacter with historical hit point rolls", () => {
  async function history(hitPointRoll: number) {
    const row = await reader().character();
    if (!row || "kind" in row) throw Error();
    row.levels.push(
      { id: "3", classId: "mage", hitPointRoll, hitPointRollAdjustment: 0 },
      {
        id: "4",
        classId: "class",
        hitPointRoll: 10,
        hitPointRollAdjustment: 0,
      },
    );
    return readCharacter(reader({ character: async () => row }));
  }
  it.each([1, 6])(
    "keeps a d6 roll of %i followed by a d10 maximum",
    async (roll) => {
      const result = await history(roll);
      if (!result || "kind" in result.character) throw Error();
      expect(result.character.levels.map((l) => l.hitPointRoll)).toEqual([
        undefined,
        3,
        roll,
        10,
      ]);
    },
  );
  it("rejects a seven on the d6 level between d10 levels", async () => {
    await expect(history(7)).rejects.toThrow("Ungültiger Trefferwurf");
  });
});
describe("reading a partial character", () => {
  const partial = {
    kind: "partial" as const,
    name: "Nera",
    baseAbilities: { dexterity: 16 },
  };
  const character = async () => ({ ...partial, contextId: "ctx" });
  it("returns only the input and the selected rules", async () => {
    const snapshot = await readCharacter(reader({ character }));
    expect(snapshot?.character).toEqual(partial);
    expect(snapshot?.definitions.map((d) => d.id)).toEqual([
      "set",
      "max",
      "hp",
      "ac",
      "init",
    ]);
  });
  it("cannot use an unresolved class in a partial history", async () => {
    await expect(
      readCharacter(
        reader({
          character: async () => ({
            ...(await character()),
            levels: [{ id: "entry", classId: "missing" }],
          }),
        }),
      ),
    ).rejects.toThrow();
  });
  it("still requires the selected set", async () => {
    await expect(
      readCharacter(reader({ character, selected: async () => undefined })),
    ).rejects.toThrow("Regelsatz fehlt");
  });
});
describe("readCharacter with class spells", () => {
  const choice = { grantKey: "dawn", spellId: "light", prepared: true };
  function withSpells(second = "dusk", spellId = "light", englishOnly = false) {
    const base = reader();
    return reader({
      async character() {
        const row = await base.character();
        if (!row || "kind" in row) throw Error();
        return {
          ...row,
          levels: row.levels.map((level, index) => ({
            ...level,
            selections: {
              spells: [
                index === 0
                  ? choice
                  : { grantKey: second, spellId, prepared: false },
              ],
            },
          })),
        };
      },
      async find(context, id) {
        if (context === "ctx" && id === "light")
          return {
            identity: { id, type: "spell", edition: "2014" },
            version: { namespace: "trail", version: "A" },
            data: {
              rank: 1,
              translations: {
                de: englishOnly
                  ? { description: "Text" }
                  : { name: "Licht", description: "Full text" },
                en: { name: "Light" },
              },
            },
          };
        return base.find(context, id);
      },
    });
  }
  it("preserves an English name without synthesizing a German one", async () => {
    const result = await readCharacter(withSpells("dusk", "light", true));
    expect(
      result?.definitions.find((d) => d.type === "spell")?.data.translations,
    ).toEqual({ en: { name: "Light" } });
  });
  it("shares one selected variant across separately prepared grants", async () => {
    const result = await readCharacter(withSpells());
    expect(result?.definitions.filter((d) => d.type === "spell")).toEqual([
      {
        id: "light",
        type: "spell",
        origin: "compendium",
        edition: "2014",
        data: {
          rank: 1,
          translations: { de: { name: "Licht" }, en: { name: "Light" } },
        },
      },
    ]);
    if (!result || "kind" in result.character) throw Error();
    expect(result.character.levels.map((l) => l.selections?.spells)).toEqual([
      [choice],
      [{ ...choice, grantKey: "dusk", prepared: false }],
    ]);
  });
  it.each([
    ["dawn", "light", "Doppelte Zauberquelle"],
    ["dusk", "absent", "Pflichtdefinition fehlt"],
    ["dusk", "class", "Falscher Definitionstyp"],
  ])("rejects grant %s with target %s", async (key, id, error) => {
    await expect(readCharacter(withSpells(key, id))).rejects.toThrow(error);
  });
});
describe("resolveEntry", () => {
  it.each([
    [[], undefined, "empty"],
    [["sam", "nera"], undefined, "multiple"],
    [["sam", "nera"], "nera", "nera"],
    [["sam"], undefined, "sam"],
    [["sam"], "jo", "denied"],
    [[], "unknown", "denied"],
  ] as const)(
    "given %j and target %s returns %s",
    (owned, target, expected) => {
      expect(resolveEntry(owned, target)).toBe(expected);
    },
  );
});

it("reads the selected character and resolves shared definitions once", async () => {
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
  const c = await reader().character();
  if (!c || "kind" in c || !c.levels[1]) throw Error();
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
it("rejects a selection with only the ability maximum rule for the overview", async () => {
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
describe("readCharacter with two copies", () => {
  const sword = {
    id: "first",
    definitionId: "blade",
    origin: "homebrew",
    equipped: false,
    attuned: false,
    quantity: 1,
  } as const;
  const source = reader({
    items: async () => [sword, { ...sword, id: "second" }],
    own: async (contextId, id) =>
      id === "blade"
        ? {
            contextId,
            id,
            revision: 1,
            type: "item",
            references: [],
            data: { spells: [], translations: { de: { name: "Langschwert" } } },
          }
        : undefined,
  });
  it("accepts multiple units only with an explicit stackable definition", async () => {
    const stack = { ...sword, quantity: 3 };
    await expect(
      readCharacter({
        ...source,
        items: async () => [stack],
        own: async (ctx, id) => {
          const def = await source.own(ctx, id);
          return def && { ...def, data: { ...def.data, stackable: true } };
        },
      }),
    ).resolves.toMatchObject({ items: [stack] });
  });
  it("keeps owned copies on a saved partial character and still requires their definition", async () => {
    const character = async () => ({
      kind: "partial" as const,
      name: "Sera",
      contextId: "ctx",
      baseAbilities: {},
    });
    await expect(
      readCharacter({ ...source, character }),
    ).resolves.toMatchObject({ items: await source.items() });
    await expect(
      readCharacter({ ...source, character, own: async () => undefined }),
    ).rejects.toThrow();
  });
  it("resolves the shared Homebrew definition once", async () => {
    let calls = 0;
    const result = await readCharacter({
      ...source,
      own: async (ctx, id) => {
        if (id === "blade") calls++;
        return source.own(ctx, id);
      },
    });
    expect(result?.items.map((i) => i.id)).toEqual(["first", "second"]);
    expect(result?.definitions.filter((d) => d.type === "item")).toHaveLength(
      1,
    );
    expect(calls).toBe(1);
  });
  it("rejects a conflicting definition identity", async () => {
    await expect(
      readCharacter({
        ...source,
        own: async (ctx, id) => {
          const def = await source.own(ctx, id);
          return def && { ...def, id: "other" };
        },
      }),
    ).rejects.toThrow("Abweichende Definition");
  });
  it.each([
    [{ ...sword, id: "second", origin: "compendium" }, "Falscher Ursprung"],
    [sword, "Doppelte ID"],
    [
      { ...sword, id: "second", definitionId: "missing" },
      "Pflichtdefinition fehlt",
    ],
  ] as const)(
    "rejects an inconsistent second copy %#",
    async (other, error) => {
      await expect(
        readCharacter({ ...source, items: async () => [sword, other] }),
      ).rejects.toThrow(error);
    },
  );
});
describe("equipped armor", () => {
  const leather = {
    id: "armor",
    definitionId: "leather",
    origin: "compendium",
    quantity: 1,
    attuned: false,
    equipped: true,
  } as const;
  const plate = {
    ...leather,
    id: "second",
    definitionId: "plate",
    origin: "homebrew",
  } as const;
  const source = reader({
    own: async (contextId, id) =>
      id === "plate"
        ? {
            id,
            contextId,
            revision: 1,
            type: "item",
            data: { spells: [], armorClass: { base: 18, modifiers: [] } },
            references: [],
          }
        : undefined,
  });
  describe.each([
    ["leather first", [leather, plate]],
    ["plate first", [plate, leather]],
    ["two instances of the same armor", [leather, { ...leather, id: "other" }]],
  ] as const)("given %s", (_, items) => {
    let result: ReturnType<typeof readCharacter>;
    beforeEach(() => {
      result = readCharacter({ ...source, items: async () => [...items] });
    });
    it("rejects multiple equipped armors", async () => {
      await expect(result).rejects.toThrow("Mehrere angelegte Rüstungen");
    });
  });
  describe("given an unequipped plate", () => {
    const items = [leather, { ...plate, equipped: false }];
    let result: Awaited<ReturnType<typeof readCharacter>>;
    beforeEach(async () => {
      result = await readCharacter({
        ...source,
        items: async () => items,
      });
    });
    it("keeps the spare armor in the inventory", () => {
      expect(result?.items).toEqual(items);
    });
  });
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
