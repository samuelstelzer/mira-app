import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

  it("maps a shared set of definitions, selections and equipped instances without calculating", async () => {
    const dto = characterResponse();
    const result = await read(dto);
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
  it("omits missing and unknown media without losing character data", async () => {
    const dto = characterResponse();
    Reflect.deleteProperty(dto.character, "portraitId");
    dto.character.illustrationId = "00000000-0000-4000-8000-000000000999";
    const result = await read(dto);
    expect(result.input.levels).toHaveLength(5);
    expect(result.portraitUrl).toBeUndefined();
    expect(result.illustrationUrl).toBeUndefined();
  });
  it.each([
    [404, "character_missing", "missing"],
    [404, "other", "unavailable"],
    [503, "source_unavailable", "unavailable"],
    [500, "character_invalid", "contract"],
  ] as const)("maps %i %s", async (status, code, reason) => {
    await expect(read({ code }, status)).rejects.toMatchObject({ reason });
  });
  it("does not interpret an unrelated 404 as a missing character", async () => {
    await expect(
      read({ detail: "character_missing" }, 404),
    ).rejects.toMatchObject({ reason: "unavailable" });
  });
  it.each([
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
  ] as const)("rejects an invalid %s (%j)", async (path, value) => {
    const dto = characterResponse();
    const keys = path.split(".");
    const property = keys.pop();
    if (!property) throw Error();
    const parent = keys.reduce<object>(
      (entry, key) => Reflect.get(entry, key),
      dto,
    );
    Reflect.set(parent, property, value);
    await expect(read(dto)).rejects.toMatchObject({ reason: "contract" });
  });

  it.each([
    "guide",
    "ranger",
    "standard",
    "init",
    "improvement",
    "leather",
    "00000000-0000-4000-8000-000000000103",
  ])("rejects a missing definition %s", async (id) => {
    const dto = characterResponse();
    dto.definitions = dto.definitions.filter((entry) => entry.id !== id);
    await expect(read(dto)).rejects.toMatchObject({ reason: "contract" });
  });

  it("uses the supplied abort signal and always requests fresh data", async () => {
    const fetch = vi.fn(async () => Response.json(characterResponse()));
    vi.stubGlobal("fetch", fetch);
    const { signal } = new AbortController();
    await characterAdapter.read(signal);
    expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/character", {
      signal,
      cache: "no-store",
    });
  });

  describe("when the caller cancels the request", () => {
    let error: unknown;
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
    let error: unknown;
    beforeEach(async () => {
      vi.stubGlobal("fetch", async () => new Response("{"));
      error = await characterAdapter
        .read(new AbortController().signal)
        .catch((failure: unknown) => failure);
    });
    it("reports a contract violation", () => {
      expect(error).toMatchObject({ reason: "contract" });
    });
  });

  describe("when the network fails", () => {
    let error: unknown;
    beforeEach(async () => {
      vi.stubGlobal("fetch", async () => {
        throw new TypeError("offline");
      });
      error = await characterAdapter
        .read(new AbortController().signal)
        .catch((failure: unknown) => failure);
    });
    it("reports an unavailable source", () => {
      expect(error).toMatchObject({ reason: "unavailable" });
    });
  });
});
