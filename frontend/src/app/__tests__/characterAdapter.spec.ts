import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculateCharacter } from "@mira/character-mechanics";
import { characterAdapter } from "@/app/characterAdapter";
import { characterResponse } from "./characterResponse";

function read(body: unknown, status = 200) {
  vi.stubGlobal("fetch", async () => Response.json(body, { status }));
  return characterAdapter.read(new AbortController().signal);
}

describe("characterAdapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  let result: Awaited<ReturnType<typeof read>>;
  let error: unknown;
  describe("given a class spell", () => {
    const grant = { grantKey: "dawn", spellId: "opaque", prepared: false };
    const translations = {
      de: { name: "Sternenlicht" },
      en: { name: "Starlight" },
    };
    function withSpell(grants: unknown[], rank: unknown = 1) {
      const { character, items, definitions } = characterResponse();
      const levels = character.levels.map((row, i) =>
        i === 1 ? { ...row, selections: { spells: grants } } : row,
      );
      return {
        character: { ...character, levels },
        items,
        definitions: [
          ...definitions.map((d) =>
            d.type === "class"
              ? {
                  ...d,
                  data: {
                    ...d.data,
                    translations: { de: { name: "Waldläuferin" } },
                  },
                }
              : d,
          ),
          {
            id: "opaque",
            origin: "compendium",
            type: "spell",
            edition: "2014",
            data: { rank, translations },
          },
        ],
      };
    }
    it.each([
      [{}, true],
      [{ base: 0 }, false],
      [{ base: 1 + Number.EPSILON }, false],
      [{ perRank: 2.0000000000000004 }, false],
      [{ sides: 2.0000000000000004 }, false],
      [{ bonus: -1.0000000000000002 }, false],
      [{ perRank: 0 }, false],
      [{ sides: 1 }, false],
      [{ base: Number.MAX_SAFE_INTEGER }, false],
      [{ roll: true }, false],
    ] as const)("validates structured dice %j", async (change, valid) => {
      const dto = withTalent({ slotAlternative: true });
      const rankDice = {
        ...{ base: 2, perRank: 2, sides: 8, bonus: 2 },
        ...change,
      };
      const promise = read({
        ...dto,
        definitions: dto.definitions.map((d) =>
          d.type === "spell" ? { ...d, data: { ...d.data, rankDice } } : d,
        ),
      });
      if (!valid)
        await expect(promise).rejects.toMatchObject({ reason: "contract" });
      else
        expect((await promise).input.casting?.grants).toMatchObject([
          { rankDice },
          { rankDice, slotAlternative: true },
        ]);
    });
    const acquisitionId = "00000000-0000-4000-8000-000000000106";
    function withTalent(
      change: Record<string, unknown> = {},
      source: Record<string, unknown> = {},
    ) {
      const response = withSpell([grant]);
      return {
        ...response,
        character: {
          ...response.character,
          favoriteSpells: [
            {
              spellId: grant.spellId,
              source: {
                type: "feat",
                acquisitionId,
                grantKey: grant.grantKey,
                ...source,
              },
            },
          ],
        },
        definitions: [
          ...response.definitions.map((d) => {
            if (d.type === "class")
              return {
                ...d,
                data: {
                  ...d.data,
                  spellcasting: {
                    ability: "wisdom",
                    spellSlots: [{ levelFrom: 2, value: { 1: 2 } }],
                  },
                },
              };
            if (d.type === "feat")
              return {
                ...d,
                data: {
                  ...d.data,
                  translations,
                  spellGrant: {
                    key: grant.grantKey,
                    spellId: grant.spellId,
                    levelFrom: 4,
                    rankMaximum: 4,
                    ability: "charisma",
                    usesPerLongRest: 1,
                    ...change,
                  },
                },
              };
            if (d.type === "rule-set")
              return {
                ...d,
                data: {
                  rules: {
                    ...characterResponse().definitions.find(
                      (r) => r.type === "rule-set",
                    )?.data.rules,
                    proficiency: "prof",
                  },
                },
              };
            if (d.type === "spell")
              return { ...d, data: { ...d.data, statistic: "attack" } };
            return d;
          }),
          {
            id: "prof",
            origin: "compendium",
            type: "rule",
            data: {
              mechanic: "proficiency",
              progression: [{ levelFrom: 1, value: 3 }],
            },
          },
        ],
      };
    }
    it("resolves a favorite on its acquisition only, even after reordering", async () => {
      const dto = withTalent();
      dto.definitions.reverse();
      const snapshot = await read(dto);
      expect(snapshot.spells).toMatchObject([
        { classId: "ranger", favorite: false, prepared: false },
        { acquisitionId, favorite: true, prepared: true },
      ]);
      expect(snapshot.input.casting?.grants).toMatchObject([
        { ability: "wisdom", statistic: "attack" },
        { ability: "charisma", statistic: "attack" },
      ]);
    });
    it.each([
      { key: "wrong" },
      { ability: "luck" },
      { spellId: "unknown" },
      { usesPerLongRest: 0 },
      { slotAlternative: 0 },
      { rankMaximum: 10 },
      { levelFrom: 0 },
      { cost: 0 },
    ])("rejects malformed or mismatched grant %j", async (change) => {
      await expect(read(withTalent(change))).rejects.toMatchObject({
        reason: "contract",
      });
    });
    it.each([
      { classId: "ranger" },
      { acquisitionId: "00000000-0000-4000-8000-000000000107" },
      { grantKey: "dusk" },
    ])("rejects ambiguous or unknown favorite %j", async (change) => {
      await expect(read(withTalent({}, change))).rejects.toMatchObject({
        reason: "contract",
      });
    });
    it.each([0, undefined])(
      "keeps the acquisition, favorite and rank %s",
      async (rank) => {
        const dto = withTalent();
        const result = await read({
          ...dto,
          definitions: dto.definitions.map((d) =>
            d.type === "spell" ? { ...d, data: { ...d.data, rank } } : d,
          ),
        });
        expect(result.spells?.[1]).toMatchObject({
          acquisitionId,
          favorite: true,
          rank,
        });
        expect(result.input.casting?.grants[1]?.rank).toBe(rank);
      },
    );
    it("rejects blank feat names", async () => {
      const dto = withTalent();
      await expect(
        read({
          ...dto,
          definitions: dto.definitions.map((d) =>
            d.type === "feat"
              ? {
                  ...d,
                  data: { ...d.data, translations: { de: { name: " " } } },
                }
              : d,
          ),
        }),
      ).rejects.toMatchObject({ reason: "contract" });
    });
    const table = {
      caption: { de: "Schaden", en: "Damage" },
      labelHeading: { de: "Rang", en: "Rank" },
      valueHeading: { de: "Würfel", en: "Dice" },
      rows: [{ label: { de: "1", en: "1" }, value: { de: "2W6", en: "2d6" } }],
    };
    const properties = {
      castingTime: { de: "1 Aktion" },
      range: { de: "12 m" },
      area: "none",
      duration: { de: "Sofort" },
      concentration: false,
      ritual: "unknown",
      restrictions: "disputed",
      description: "restricted",
      conditions: "none",
      attackType: { de: "Fernkampf" },
      damageTypes: { de: "Licht" },
      healing: "none",
      formula: { de: "2W6", en: "2d6" },
      scaling: "unknown",
      table,
    };
    function withProperties(value: unknown) {
      const response = withSpell([grant]);
      return {
        ...response,
        definitions: response.definitions.map((d) =>
          d.type === "spell"
            ? { ...d, data: { ...d.data, properties: value } }
            : d,
        ),
      };
    }
    it("keeps a negative flag separate from missing and restricted evidence", async () => {
      expect(
        (await read(withProperties(properties))).spells?.[0]?.properties,
      ).toStrictEqual(properties);
    });
    it.each([
      { concentration: 0 },
      { ritual: "false" },
      { area: { de: "" } },
      { description: { status: "restricted", de: "Hidden" } },
      { range: { de: "   " } },
      { table: { ...table, caption: { de: "Rang", en: "\t" } } },
      {
        table: {
          ...table,
          rows: [{ label: { de: "1" }, value: { de: "   " } }],
        },
      },
      { table: { ...table, rows: [] } },
      {
        table: {
          ...table,
          rows: [...table.rows, { ...table.rows[0], internal: "Secret" }],
        },
      },
      { table: { ...table, rows: [{ label: { de: "1" } }] } },
      { table: { ...table, caption: { de: "Wert", en: "" } } },
      { execute: true },
    ])("rejects malformed property evidence %j", async (change) => {
      await expect(
        read(withProperties({ ...properties, ...change })),
      ).rejects.toMatchObject({ reason: "contract" });
    });
    const material = {
      status: "required",
      name: { de: "Salz" },
      consumption: "unknown",
      minimumValue: { status: "unknown" },
    };
    const components = {
      verbal: "required",
      somatic: "notRequired",
      material,
      displayWording: { de: "Streue Salz." },
    };
    function withComponents(value: unknown) {
      const response = withSpell([grant]);
      return {
        ...response,
        definitions: response.definitions.map((d) =>
          d.type === "spell"
            ? { ...d, data: { ...d.data, components: value } }
            : d,
        ),
      };
    }
    it.each([
      { status: "unknown" },
      { status: "disputed" },
      { status: "restricted" },
      { status: "notRequired" },
      { goldPieces: 5 },
    ])("preserves the exact component minimum %j", async (minimumValue) => {
      const input = { ...components, material: { ...material, minimumValue } };
      expect(
        (await read(withComponents(input))).spells?.[0]?.components,
      ).toEqual(input);
    });
    it.each(["unknown", "notRequired", "restricted", "disputed"])(
      "preserves a material status of %s without inventing details",
      async (status) => {
        const input = {
          verbal: "required",
          somatic: "notRequired",
          material: { status },
        };
        expect(
          (await read(withComponents(input))).spells?.[0]?.components,
        ).toStrictEqual(input);
      },
    );
    it.each([
      { somatic: 0 },
      { verbal: "optional" },
      { displayWording: { de: "" } },
      { material: { status: "restricted", name: { de: "Salz" } } },
      {
        material: {
          ...material,
          minimumValue: { status: "restricted", goldPieces: 5 },
        },
      },
      { material: { ...material, minimumValue: { goldPieces: 0 } } },
      { material: { ...material, consumption: "none" } },
    ])("rejects malformed or undisplayable claims %j", async (change) => {
      await expect(
        read(withComponents({ ...components, ...change })),
      ).rejects.toMatchObject({ reason: "contract" });
    });
    const publication = {
      id: "atlas",
      type: "publication",
      origin: "compendium",
      data: {
        year: 2017,
        translations: { en: { name: "North", abbreviation: "N" } },
      },
    };
    function minimal(target: string, page: number) {
      const response = withSpell([grant]);
      return {
        ...response,
        definitions: [
          ...response.definitions.map((d) =>
            d.type === "spell"
              ? {
                  ...d,
                  data: {
                    translations,
                    sources: [
                      { publicationId: target, translations: { en: { page } } },
                    ],
                  },
                }
              : d,
          ),
          publication,
        ],
      };
    }
    const evidence = {
      kind: "correction",
      wordingEn: "Spend the sand.",
      clarificationEn: "A pinch is enough.",
      editorialTranslationDe: "Verbrauche den Sand.",
      summary: { de: "Eine Prise.", en: "One pinch." },
      conclusion: { de: "Eine Prise je Anwendung.", en: "One pinch per use." },
    };
    function withEvidence(
      material: unknown,
      revision: unknown,
      german?: { revision?: string },
    ) {
      const response = minimal("atlas", 42);
      return {
        ...response,
        definitions: response.definitions.map((d) => {
          if (d.type === "spell")
            return {
              ...d,
              data: {
                translations,
                sources: [
                  {
                    publicationId: "atlas",
                    material,
                    translations: { en: { section: "Sand" } },
                  },
                ],
              },
            };
          if (d.id === "atlas")
            return {
              ...publication,
              data: {
                year: 2017,
                translations: {
                  en: { ...publication.data.translations.en, revision },
                  ...(german
                    ? { de: { name: "Norden", abbreviation: "N", ...german } }
                    : {}),
                },
              },
            };
          return d;
        }),
      };
    }
    it("keeps the published German wording on its own revision", async () => {
      const material = {
        ...evidence,
        publishedTranslationDe: "Nimm den Sand.",
      };
      const snapshot = await read(
        withEvidence(material, "B", { revision: "A" }),
      );
      expect(snapshot.spells?.[0]?.sources[0]).toMatchObject({
        material,
        publication: {
          translations: { de: { revision: "A" }, en: { revision: "B" } },
        },
      });
      await expect(read(withEvidence(material, "B", {}))).rejects.toMatchObject(
        { reason: "contract" },
      );
    });
    it("keeps statements tied to the cited revision when the page is absent", async () => {
      const snapshot = await read(withEvidence(evidence, "B"));
      expect(snapshot.spells?.[0]?.sources).toEqual([
        {
          material: evidence,
          locations: { en: { section: "Sand" } },
          publication: {
            year: 2017,
            translations: {
              en: { name: "North", abbreviation: "N", revision: "B" },
            },
          },
        },
      ]);
    });
    it.each([
      [evidence, ""],
      [evidence, undefined],
      [{ ...evidence, kind: "summary" }, "A"],
      [{ ...evidence, wordingEn: "" }, "A"],
      [{ ...evidence, publishedTranslationDe: "Fehlt" }, "A"],
      [{ ...evidence, summary: { de: "" } }, "A"],
      [{ ...evidence, internal: "Secret" }, "A"],
    ] as const)(
      "rejects an unsupported origin %j",
      async (material, revision) => {
        await expect(
          read(withEvidence(material, revision)),
        ).rejects.toMatchObject({ reason: "contract" });
      },
    );
    it("resolves the location and book without inventing a rank", async () => {
      const sheet = await read(minimal("atlas", 42));
      expect(sheet.spells?.[0]?.rank).toBeUndefined();
      expect(sheet.spells?.[0]?.sources).toEqual([
        { publication: publication.data, locations: { en: { page: 42 } } },
      ]);
    });
    it.each([
      ["absent", 1],
      ["ranger", 1],
      ["atlas", 0],
    ] as const)(
      "rejects a broken citation %s at page %i",
      async (target, page) => {
        await expect(read(minimal(target, page))).rejects.toMatchObject({
          reason: "contract",
        });
      },
    );
    it("resolves the selected grant separately from calculation inputs", async () => {
      const sheet = await read(withSpell([grant]));
      expect(sheet.spells).toEqual([
        {
          ...grant,
          classId: "ranger",
          sourceName: { de: "Waldläuferin" },
          favorite: false,
          name: { de: "Sternenlicht", en: "Starlight" },
          edition: "2014",
          rank: 1,
          sources: [],
        },
      ]);
      expect(sheet.input.levels[1]).not.toHaveProperty("spells");
    });
    it.each([
      [[grant, grant], 1],
      [[{ ...grant, spellId: "absent" }], 1],
      [[{ ...grant, spellId: "guide" }], 1],
      [[{ ...grant, prepared: 0 }], 1],
      [[{ ...grant, grantKey: "bad key" }], 1],
      [[grant], -1],
      [[grant], 10],
      [[grant], 1.2],
    ] as const)("rejects invalid grant or rank %#", async (grants, rank) => {
      await expect(read(withSpell([...grants], rank))).rejects.toMatchObject({
        reason: "contract",
      });
    });
  });
  describe("given a complete response", () => {
    const dto = characterResponse();
    beforeEach(async () => {
      result = await read(dto);
    });
    it("maps a shared set of definitions, selections and equipped instances without calculating", () => {
      expect(result.name).toBe("Mira Thalwind");
      expect(result.input).toEqual({
        baseAbilities: dto.character.baseAbilities,
        creationRules: "2024",
        species: { id: "half-elf", speedFeet: 30 },
        background: {
          id: "guide",
          abilityScoreIncrease: { dexterity: 2, wisdom: 1 },
        },
        classes: [{ id: "ranger", hitDie: 10 }],
        levels: dto.character.levels.map(({ selections, ...level }) =>
          selections
            ? {
                ...level,
                feat: {
                  id: "00000000-0000-4000-8000-000000000106",
                  featId: "improvement",
                  abilityScoreIncrease: { dexterity: 1, wisdom: 1 },
                },
              }
            : level,
        ),
        rules: {
          abilityScoreMaximum: { id: "max", default: 20 },
          hitPoints: {
            id: "hp",
            firstLevel: "hitDieMaximum",
            ability: "constitution",
            gainMinimum: 1,
          },
          armorClass: {
            id: "ac",
            unarmored: { base: 10, modifiers: [{ ability: "dexterity" }] },
          },
          initiative: { id: "init", ability: "wisdom" },
        },
        items: dto.items.map(({ id, definitionId, equipped }) => ({
          id,
          definitionId,
          equipped,
        })),
        itemDefinitions: [
          {
            id: "leather",
            armorClass: { base: 12, modifiers: [{ ability: "dexterity" }] },
            armorClassBonus: 1,
          },
          { id: "00000000-0000-4000-8000-000000000103", speedBonusFeet: 5 },
        ],
      });
      expect(result.portraitUrl).toContain("mira.png");
      expect(result.illustrationUrl).toContain("reise.png");
    });
  });
  describe("given missing and unknown media", () => {
    beforeEach(async () => {
      const dto = characterResponse();
      Reflect.deleteProperty(dto.character, "portraitId");
      dto.character.illustrationId = "00000000-0000-4000-8000-000000000999";
      result = await read(dto);
    });
    it("keeps the character without media", () => {
      expect(result.input.levels).toHaveLength(5);
      expect(result.portraitUrl).toBeUndefined();
      expect(result.illustrationUrl).toBeUndefined();
    });
  });
  describe.each([
    [404, "character_missing", "missing"],
    [404, "other", "unavailable"],
    [503, "source_unavailable", "unavailable"],
    [500, "character_invalid", "integrity"],
  ] as const)("given %i %s", (status, code, reason) => {
    beforeEach(async () => {
      error = await read({ code }, status).catch((e: unknown) => e);
    });
    it("preserves the cause", () => expect(error).toMatchObject({ reason }));
  });
  describe("given a 404 with a different body", () => {
    beforeEach(async () => {
      error = await read({ detail: "character_missing" }, 404).catch(
        (e: unknown) => e,
      );
    });
    it("reports a technical failure", () =>
      expect(error).toMatchObject({ reason: "unavailable" }));
  });
  describe.each([
    ["character.levels.1.hitPointRoll", null],
    ["definitions.10.data.speedBonusFeet", 1 + Number.EPSILON],
    ["character.baseAbilities.strength", Number.MAX_SAFE_INTEGER + 1],
    ["definitions.10.data.speedBonusFeet", Number.MIN_SAFE_INTEGER - 1],
    ["definitions.9.data.speedBonusFeet", 5],
    ["definitions.10.edition", "2024"],
    ["definitions.9.data.armorClass", undefined],
    ["character.name", ""],
    ["character.portraitId", "mira.png"],
    ["character.baseAbilities.strength", 0],
    ["character.baseAbilities.wisdom", undefined],
    ["character.baseAbilities.charisma", "8"],
    ["character.origin.creationRules", 2014],
    ["character.origin.species.speciesId", "unavailable"],
    ["character.origin.background.backgroundId", "half-elf"],
    ["character.origin.background.selections.abilityScoreIncrease", {}],
    ["character.levels", []],
    ["character.levels.0.hitPointRoll", 10],
    ["character.levels.0.hitPointRollAdjustment", 0],
    ["character.levels.1.hitPointRoll", undefined],
    ["character.levels.1.hitPointRollAdjustment", undefined],
    ["character.levels.2.hitPointRollAdjustment", null],
    ["character.levels.2.hitPointRollAdjustment", -1],
    ["character.levels.2.hitPointRoll", 2.5],
    ["character.levels.2.classId", "guide"],
    ["character.levels.3.selections.feat.featId", "missing"],
    [
      "character.levels.3.selections.feat.selections.abilityScoreIncrease.wisdom",
      false,
    ],
    ["character.levels.4.id", "00000000-0000-4000-8000-000000000111"],
    ["character.maxHitPoints", 42],
    ["items.0.id", "00000000-0000-4000-8000-000000000105"],
    ["items.0.quantity", 2],
    ["items.0.attuned", undefined],
    ["items.0.definitionId", "max"],
    ["items.1.origin", "compendium"],
    ["items.1.equipped", 1],
    ["definitions.0.data.rules.initiative", "hp"],
    ["definitions.1.id", "init"],
    ["definitions.2.data.firstLevel", "other"],
    ["definitions.3.data.unarmored.modifiers.0.ability", "missing"],
    ["definitions.4.data.ability", undefined],
    ["definitions.5.data.speedFeet", null],
    ["definitions.6.data.abilityScoreIncrease", [2, 0]],
    ["definitions.7.data.hitDie", "10"],
    ["definitions.8.edition", undefined],
    ["definitions.9.data.armorClass.modifiers.0.maximum", 1.5],
    ["definitions.10.data.speedBonusFeet", null],
  ] as const)("given an invalid %s (%j)", (path, value) => {
    beforeEach(async () => {
      const dto = characterResponse();
      const keys = path.split(".");
      const property = keys.pop();
      if (!property) throw Error();
      const parent = keys.reduce<object>(
        (entry, key) => Reflect.get(entry, key),
        dto,
      );
      Reflect.set(parent, property, value);
      error = await read(dto).catch((e: unknown) => e);
    });
    it("reports a contract violation", () =>
      expect(error).toMatchObject({ reason: "contract" }));
  });

  describe.each([
    "guide",
    "ranger",
    "standard",
    "init",
    "improvement",
    "leather",
    "00000000-0000-4000-8000-000000000103",
  ])("given a missing definition %s", (id) => {
    beforeEach(async () => {
      const dto = characterResponse();
      dto.definitions = dto.definitions.filter((entry) => entry.id !== id);
      error = await read(dto).catch((e: unknown) => e);
    });
    it("reports a contract violation", () =>
      expect(error).toMatchObject({ reason: "contract" }));
  });

  describe("when sending the request", () => {
    const fetch = vi.fn(async () => Response.json(characterResponse()));
    const { signal } = new AbortController();
    beforeEach(async () => {
      vi.stubGlobal("fetch", fetch);
      await characterAdapter.read(signal);
    });
    it("uses the supplied abort signal and always requests fresh data", () => {
      expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/character", {
        signal,
        cache: "no-store",
      });
    });
  });
  describe("given safe integer limits", () => {
    beforeEach(async () => {
      const dto = characterResponse();
      dto.character.baseAbilities.strength = Number.MAX_SAFE_INTEGER;
      Reflect.set(
        dto.definitions[10]?.data ?? {},
        "speedBonusFeet",
        Number.MIN_SAFE_INTEGER,
      );
      result = await read(dto);
    });
    it("accepts both limits", () => {
      expect(result.input.baseAbilities.strength).toBe(Number.MAX_SAFE_INTEGER);
      expect(result.input.itemDefinitions[1]?.speedBonusFeet).toBe(
        Number.MIN_SAFE_INTEGER,
      );
    });
  });
  describe.each(["homebrew armor", "published boots"] as const)(
    "given %s",
    (variant) => {
      let stats: ReturnType<typeof calculateCharacter>;
      beforeEach(async () => {
        const dto = characterResponse();
        const armor = variant === "homebrew armor";
        const index = armor ? 0 : 1;
        const metadata = armor
          ? { id: "00000000-0000-4000-8000-000000000109", origin: "homebrew" }
          : { id: "boots", origin: "compendium", edition: "2024" };
        const { id, origin } = metadata;
        const items = dto.items.map((item, i) =>
          i === index ? { ...item, origin, definitionId: id } : item,
        );
        const definitions = dto.definitions.map((def, i) =>
          i === 9 + index ? { ...metadata, type: "item", data: def.data } : def,
        );
        result = await read({ ...dto, items, definitions });
        stats = calculateCharacter(result.input);
      });
      it("preserves the active equipment effects", () => {
        expect(stats.armorClass.value).toBe(16);
        expect(stats.speedFeet.value).toBe(35);
      });
    },
  );

  describe("when the caller cancels the request", () => {
    const cancellation = new Error("cancelled");
    beforeEach(async () => {
      const controller = new AbortController();
      vi.stubGlobal("fetch", async () => {
        throw cancellation;
      });
      const request = characterAdapter.read(controller.signal);
      controller.abort();
      error = await request.catch((failure: unknown) => failure);
    });
    it("preserves the cancellation instead of reporting an outage", () => {
      expect(error).toBe(cancellation);
    });
  });

  describe("given malformed JSON in a successful response", () => {
    beforeEach(async () => {
      vi.stubGlobal("fetch", async () => new Response("{"));
      error = await characterAdapter
        .read(new AbortController().signal)
        .catch((failure: unknown) => failure);
    });
    it("reports a decoding error", () => {
      expect(error).toMatchObject({ reason: "decode" });
    });
  });

  describe("when the network fails", () => {
    beforeEach(async () => {
      vi.stubGlobal("fetch", async () => {
        throw new TypeError("offline");
      });
      error = await characterAdapter
        .read(new AbortController().signal)
        .catch((failure: unknown) => failure);
    });
    it("reports a network failure", () => {
      expect(error).toMatchObject({ reason: "network" });
    });
  });
});
