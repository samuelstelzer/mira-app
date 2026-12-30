import { beforeEach, describe, it, expect } from "vitest";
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
describe("readCharacter with class spells", () => {
  const choice = { grantKey: "dawn", spellId: "light", prepared: true };
  function withSpells(second = "dusk", spellId = "light") {
    const base = reader();
    return reader({
      async character(id) {
        const row = await base.character(id);
        if (!row) throw Error();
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
                de: { name: "Licht", description: "Full text" },
                en: { name: "Light" },
              },
            },
          };
        return base.find(context, id);
      },
    });
  }
  function withFeat(
    favoriteKey = "dawn",
    spellId = "light",
    acquisitionId = "acquired",
  ) {
    const base = withSpells();
    return reader({
      async character(id) {
        const row = await base.character(id);
        if (!row) throw Error();
        return {
          ...row,
          favoriteSpells: [
            {
              spellId,
              source: {
                type: "feat" as const,
                acquisitionId,
                grantKey: favoriteKey,
              },
            },
          ],
          levels: row.levels.map((l, i) =>
            i === 1
              ? {
                  ...l,
                  selections: {
                    feat: {
                      id: "acquired",
                      featId: "feat",
                      selections: { abilityScoreIncrease: { wisdom: 1 } },
                    },
                  },
                }
              : l,
          ),
        };
      },
      async find(ctx, id) {
        function definition(type: string, data: Record<string, unknown>) {
          return {
            identity: { id, type, edition: null },
            data,
            version: { namespace: "test", version: "F" },
          };
        }
        if (id === "feat")
          return definition("feat", {
            translations: { de: { name: "Morgen" } },
            abilityScoreIncrease: [1],
            spellGrant: {
              key: "dawn",
              ability: "charisma",
              spellId: "light",
              levelFrom: 4,
              rankMaximum: 4,
              usesPerLongRest: 1,
            },
          });
        if (id === "set")
          return definition("rule-set", {
            rules: { ...rules, proficiency: "prof" },
          });
        if (id === "prof")
          return definition("rule", {
            mechanic: "proficiency",
            progression: [{ levelFrom: 1, value: 2 }],
          });
        const def = await base.find(ctx, id);
        if (def && id === "light")
          return {
            ...def,
            data: {
              ...def.data,
              statistic: "attack",
              rankDice: { base: 2, perRank: 2, sides: 8, bonus: 2 },
            },
          };
        return def;
      },
    });
  }
  it("resolves one rule for shared selections, including a fixed feat spell", async () => {
    const result = await readCharacter(withFeat());
    expect(result?.definitions.filter((d) => d.type === "spell")).toMatchObject(
      [
        {
          id: "light",
          data: {
            statistic: "attack",
            rankDice: { base: 2, perRank: 2, sides: 8, bonus: 2 },
          },
        },
      ],
    );
    expect(result?.definitions).toContainEqual(
      expect.objectContaining({ id: "prof" }),
    );
    const source = withFeat();
    const row = await source.character("id");
    if (!row) throw Error();
    delete row.levels[0]?.selections;
    const featOnly = await readCharacter({
      ...source,
      character: async () => row,
    });
    expect(featOnly?.definitions).toContainEqual(
      expect.objectContaining({ id: "light" }),
    );
  });
  it.each([
    ["dusk", "light", "acquired"],
    ["dawn", "other", "acquired"],
    ["dawn", "light", "another"],
  ])("rejects orphan favorite %s %s %s", async (key, id, owner) => {
    await expect(readCharacter(withFeat(key, id, owner))).rejects.toThrow(
      "Favorit",
    );
  });
  it.each([undefined, 0])(
    "keeps a feat grant with partial rank %s readable",
    async (rank) => {
      const base = withFeat();
      const result = await readCharacter({
        ...base,
        async find(ctx, id) {
          const def = await base.find(ctx, id);
          if (!def || id !== "light") return def;
          return { ...def, data: { ...def.data, rank } };
        },
      });
      expect(result?.character.favoriteSpells).toHaveLength(1);
      expect(result?.definitions.find((d) => d.id === "light")?.data.rank).toBe(
        rank,
      );
    },
  );
  it("only sends display properties alongside the name", async () => {
    const source = withSpells();
    const properties = {
      castingTime: { de: "1 Aktion" },
      range: { de: "12 m" },
      area: "none",
      duration: { de: "Sofort" },
      concentration: false,
      ritual: "unknown",
      restrictions: "disputed",
      description: {
        de: "Ein Lichtstrahl trifft das Ziel.",
        en: "A beam strikes the target.",
      },
      conditions: "none",
      attackType: { de: "Fernkampf" },
      damageTypes: { de: "Licht" },
      healing: "none",
      formula: { de: "2W6", en: "2d6" },
      scaling: "unknown",
    };
    const result = await readCharacter({
      ...source,
      async find(context, id) {
        const entry = await source.find(context, id);
        if (entry && id === "light") entry.data.properties = properties;
        return entry;
      },
    });
    expect(
      result?.definitions.find((d) => d.id === "light")?.data.properties,
    ).toEqual(properties);
    expect(JSON.stringify(result)).not.toContain("Full text");
  });
  it("includes the permitted component wording but excludes unapproved full text", async () => {
    const source = withSpells();
    const components = {
      verbal: "required",
      somatic: "notRequired",
      material: { status: "restricted" },
      displayWording: { de: "Sprich das Wort." },
    };
    const snapshot = await readCharacter({
      ...source,
      async find(context, id) {
        const entry = await source.find(context, id);
        if (entry && id === "light") entry.data.components = components;
        return entry;
      },
    });
    expect(
      snapshot?.definitions.find((d) => d.id === "light")?.data.components,
    ).toEqual(components);
    expect(JSON.stringify(snapshot)).not.toContain("Full text");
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
    expect(result?.character.levels.map((l) => l.selections?.spells)).toEqual([
      [choice],
      [{ ...choice, grantKey: "dusk", prepared: false }],
    ]);
  });
  it("keeps a rankless spell and the cited publication once across grants", async () => {
    const source = withSpells();
    const citation = {
      publicationId: "atlas",
      translations: { de: { page: 17 } },
    };
    const book = {
      year: 2017,
      translations: { de: { name: "Nordsee", abbreviation: "NS" } },
    };
    const result = await readCharacter({
      ...source,
      async find(context, id) {
        if (id === "atlas")
          return {
            identity: { id, type: "publication", edition: null },
            version: { namespace: "trail", version: "B" },
            data: book,
          };
        const entry = await source.find(context, id);
        if (entry && id === "light")
          entry.data = {
            translations: { de: { name: "Licht" } },
            sources: [citation],
          };
        return entry;
      },
    });
    expect(result?.definitions.filter((d) => d.type === "publication")).toEqual(
      [{ id: "atlas", type: "publication", origin: "compendium", data: book }],
    );
    expect(
      result?.definitions.find((d) => d.id === "light")?.data,
    ).toStrictEqual({
      translations: { de: { name: "Licht" } },
      sources: [citation],
    });
  });
  it.each([
    ["dawn", "light", "Doppelte Zauberquelle"],
    ["dusk", "absent", "Pflichtdefinition fehlt"],
    ["dusk", "class", "Falscher Definitionstyp"],
  ])("rejects grant %s with target %s", async (key, id, error) => {
    await expect(readCharacter(withSpells(key, id))).rejects.toThrow(error);
  });
});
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
