import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculateCharacter } from "@mira/character-mechanics";
import { createSheetTab, personalCharacter } from "@/app/characterAdapter";
import { characterResponse } from "./characterResponse";

const session = "a".repeat(64);
const headers = {
  "X-Mira-Basis": "d".repeat(64),
  "X-Mira-Damage-Key": "c".repeat(64),
  "X-Mira-Remaining-Ms": "1000",
  "X-Mira-Character": "b".repeat(64),
};
let characterAdapter: ReturnType<typeof personalCharacter>;
function readAny(body: unknown, status = 200) {
  vi.stubGlobal("fetch", async () => Response.json(body, { status, headers }));
  return characterAdapter.read(new AbortController().signal);
}

async function read(body: unknown, status = 200) {
  const sheet = await readAny(body, status);
  if (!("input" in sheet)) throw Error("Expected complete sheet");
  return sheet;
}
describe("characterAdapter", () => {
  beforeEach(() => {
    characterAdapter = personalCharacter({ session, notify: () => {} });
  });
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  it("reads the API limit of 120 Unicode characters for a personal armor source", async () => {
    const dto = characterResponse();
    const armorAdjustment = {
      kind: "modifier",
      value: -1,
      source: "a".repeat(119) + "🛡",
    };
    Object.assign(dto.character, { armorAdjustment });
    expect((await read(dto)).input.armorAdjustment).toEqual(armorAdjustment);
    armorAdjustment.source += "x";
    await expect(read(dto)).rejects.toMatchObject({ reason: "contract" });
  });
  it.each(["", "malformed"])(
    "rejects a missing or invalid correction basis %s",
    async (basis) => {
      const responseHeaders = new Headers(headers);
      if (basis) responseHeaders.set("X-Mira-Basis", basis);
      else responseHeaders.delete("X-Mira-Basis");
      vi.stubGlobal("fetch", async () =>
        Response.json(characterResponse(), { headers: responseHeaders }),
      );
      await expect(
        characterAdapter.read(new AbortController().signal),
      ).rejects.toMatchObject({ reason: "contract" });
    },
  );
  it.each(["counts", "correction", "newer"])(
    "protects the entire target after a denied write (%s)",
    async (mode) => {
      vi.stubGlobal("navigator", {
        onLine: true,
        locks: {
          request: async (
            _: string,
            options: unknown,
            run: (lock: object) => Promise<void>,
          ) => run({}),
        },
      });
      const tab = createSheetTab();
      const target = headers["X-Mira-Character"];
      const notify = vi.fn();
      const source = tab.character({ session, target, notify });
      localStorage.setItem("mira:access", session);
      const signal = new AbortController().signal;
      vi.stubGlobal("fetch", async () =>
        Response.json(characterResponse(), {
          headers: { ...headers, "X-Mira-Count-Key": "a".repeat(64) },
        }),
      );
      try {
        await source.read(signal);
        if (!source.correction || !source.counts)
          throw Error("Missing adapters");
        const item = "potion",
          basis = "f".repeat(64),
          operation = crypto.randomUUID();
        await source.counts.store(item, undefined, {
          item,
          basis,
          input: "3",
          before: 2,
        });
        const prefix = "mira:personal:" + session + ":";
        const correction = prefix + "correction:" + target + ":peer";
        const count = prefix + "counts:" + target + ":" + item;
        const unrelated = prefix + "counts:other:armor";
        localStorage.setItem(correction, crypto.randomUUID() + ":draft");
        localStorage.setItem(unrelated, "sealed:keep");
        vi.stubGlobal("fetch", async () => {
          if (mode === "newer") localStorage.setItem(count, "sealed:newer");
          return Response.json({ code: "character_missing" }, { status: 404 });
        });
        if (mode === "counts")
          await expect(
            source.counts.submit({ item, basis, operation, total: 3 }, signal),
          ).rejects.toThrow("Access lost");
        else
          expect(
            await source.correction.submit({
              operation,
              basis,
              change: { kind: "scores", baseAbilities: {} },
            }),
          ).toBe("blocked");
        expect(localStorage.getItem(correction)).toBeNull();
        expect(localStorage.getItem(count)).toBe(
          mode === "newer" ? "sealed:newer" : null,
        );
        expect(localStorage.getItem(unrelated)).toBe("sealed:keep");
        expect(notify).toHaveBeenLastCalledWith(
          mode === "newer"
            ? { kind: "recheck", references: [target], excluded: [] }
            : { kind: "denied", reference: target },
        );
      } finally {
        tab.release();
      }
    },
  );
  it.each([200, 204, 404])(
    "protects a new draft while rechecking an older exclusion (%s)",
    async (status) => {
      const target = "d".repeat(64);
      const key = "mira:personal:" + session + ":damage:" + target + ":tab";
      localStorage.setItem("mira:access", session);
      localStorage.setItem(key, crypto.randomUUID() + ":first");
      const newer = crypto.randomUUID() + ":second";
      const notify = vi.fn();
      const source = personalCharacter({
        session,
        target: status === 404 ? target : undefined,
        notify,
      });
      vi.stubGlobal("fetch", async () => {
        localStorage.setItem(key, newer);
        if (status === 200)
          return Response.json(characterResponse(), { headers });
        return status === 204
          ? new Response(null, { status, headers })
          : Response.json({ code: "character_missing" }, { status });
      });
      await expect(
        source.read(new AbortController().signal),
      ).rejects.toMatchObject({ reason: "unavailable" });
      expect(localStorage.getItem(key)).toBe(newer);
      expect(notify).toHaveBeenCalledWith({
        kind: "recheck",
        references: [target],
        excluded: [],
        sole:
          status === 200
            ? headers["X-Mira-Character"]
            : status === 204
              ? null
              : undefined,
      });
    },
  );
  it.each([true, false])(
    "removes an older excluded draft despite a new reservation (same target %s)",
    async (sameTarget) => {
      const old = "c".repeat(64);
      const recent = sameTarget ? old : "d".repeat(64);
      const prefix = "mira:personal:" + session + ":damage:";
      const first = prefix + old + ":first";
      const second = prefix + recent + ":second";
      const newer = crypto.randomUUID() + ":new";
      localStorage.setItem("mira:access", session);
      localStorage.setItem(first, crypto.randomUUID() + ":old");
      const notify = vi.fn();
      const source = personalCharacter({ session, notify });
      vi.stubGlobal("fetch", async () => {
        localStorage.setItem(second, newer);
        return new Response(null, { status: 204, headers });
      });
      await expect(
        source.read(new AbortController().signal),
      ).rejects.toMatchObject({ reason: "unavailable" });
      expect(localStorage.getItem(first)).toBeNull();
      expect(localStorage.getItem(second)).toBe(newer);
      expect(notify).toHaveBeenCalledWith({
        kind: "recheck",
        references: [recent],
        excluded: sameTarget ? [] : [old],
        sole: null,
      });
    },
  );
  it.each([204, 200, 409])(
    "removes only excluded targets on untargeted entry %s",
    async (status) => {
      const notify = vi.fn();
      const source = personalCharacter({ session, notify });
      const prefix = "mira:personal:" + session + ":damage:";
      localStorage.setItem("mira:access", session);
      const first = prefix + headers["X-Mira-Character"] + ":tab";
      const second = prefix + "d".repeat(64) + ":peer";
      localStorage.setItem(first, "protected");
      localStorage.setItem(second, "protected");
      const armor = second.replace(":damage:", ":counts:");
      localStorage.setItem(armor, "sealed:armor");
      vi.stubGlobal("fetch", async () =>
        status === 204
          ? new Response(null, { status, headers })
          : Response.json(
              status === 200
                ? characterResponse()
                : { code: "selection_unavailable" },
              { status, headers },
            ),
      );
      const request = source.read(new AbortController().signal);
      if (status === 200) await request;
      else await expect(request).rejects.toMatchObject({ reason: "missing" });
      expect(localStorage.getItem(first)).toBe(
        status === 204 ? null : "protected",
      );
      expect(localStorage.getItem(second)).toBe(
        status === 409 ? "protected" : null,
      );
      expect(localStorage.getItem(armor)).toBe(
        status === 409 ? "sealed:armor" : null,
      );
    },
  );
  it("rejects a successful sheet response without its protected draft key", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json(characterResponse(), {
        headers: {
          "X-Mira-Basis": "d".repeat(64),
          "X-Mira-Remaining-Ms": "1000",
          "X-Mira-Character": "b".repeat(64),
        },
      }),
    );
    await expect(
      characterAdapter.read(new AbortController().signal),
    ).rejects.toMatchObject({ reason: "contract" });
  });
  it("preserves confirmed zero, expiry and explicitly unknown level gains", async () => {
    const dto = characterResponse();
    const health = { current: 0, temporary: 9, temporaryExpiry: "longRest" };
    Object.assign(dto.character, { health, hitPointBonus: { perLevel: 2 } });
    Object.assign(dto.character.levels[1] ?? {}, {
      hitPointRoll: "unknown",
      hitPointRollAdjustment: "unknown",
    });
    const { input } = await read(dto);
    expect(input.health).toEqual(health);
    expect(input.hitPointBonus).toEqual({ perLevel: 2 });
    expect(calculateCharacter(input).maxHitPoints).toBeUndefined();
  });
  it("retains a partial sheet and the selected initiative source", async () => {
    const definitions = characterResponse().definitions.filter((d) =>
      ["rule", "rule-set"].includes(d.type),
    );
    const character = {
      kind: "partial",
      name: "Nera",
      baseAbilities: { dexterity: 16 },
    };
    await expect(
      readAny({ character, items: [], definitions }),
    ).resolves.toMatchObject({ ...character, initiative: "wisdom" });
  });
  it("reads inventory with unknown abilities on a regular first save", async () => {
    const { items, definitions } = characterResponse();
    const sheet = await readAny({
      character: { kind: "partial", name: "Nera", baseAbilities: {} },
      items,
      definitions: definitions.filter((d) =>
        ["rule", "rule-set", "item"].includes(d.type),
      ),
    });
    expect(sheet.inventory).toHaveLength(items.length);
  });
  const option = {
    id: "ration",
    basis: "b".repeat(64),
    origin: "compendium",
    edition: "2024",
    translations: { de: { name: "Rationen" } },
  };
  it("keeps copy options apart from stacks and owned definitions", async () => {
    const sword = {
      ...option,
      id: "sword",
      translations: { de: { name: "Langschwert" } },
    };
    const sheet = await read({ ...characterResponse(), copyOptions: [sword] });
    expect(sheet.itemOptions).toEqual([
      {
        id: "sword",
        origin: "compendium",
        edition: "2024",
        basis: option.basis,
        name: { de: "Langschwert" },
        stackable: false,
      },
    ]);
    expect(sheet.input.itemDefinitions).not.toContainEqual(
      expect.objectContaining({ id: "sword" }),
    );
  });
  it("rejects one definition offered as both stack and individual", async () => {
    await expect(
      read({
        ...characterResponse(),
        stackOptions: [option],
        copyOptions: [option],
      }),
    ).rejects.toMatchObject({ reason: "contract" });
  });
  it("keeps available stack definitions outside the calculation inputs", async () => {
    const dto = characterResponse();
    const sheet = await read({ ...dto, stackOptions: [option] });
    expect(sheet.itemOptions).toEqual([
      {
        id: "ration",
        stackable: true,
        basis: option.basis,
        origin: "compendium",
        edition: "2024",
        name: { de: "Rationen" },
      },
    ]);
    expect(sheet.input.itemDefinitions).not.toContainEqual(
      expect.objectContaining({ id: "ration" }),
    );
  });
  it.each([
    [option, option],
    [{ ...option, basis: "bad" }],
    [{ ...option, edition: undefined }],
    [{ ...option, origin: "homebrew" }],
  ])(
    "rejects malformed or ambiguous stack options %#",
    async (...stackOptions) => {
      await expect(
        read({ ...characterResponse(), stackOptions }),
      ).rejects.toMatchObject({ reason: "contract" });
    },
  );
  it("discards a late positive response without revoking a possibly extended session", async () => {
    vi.useFakeTimers();
    const notify = vi.fn();
    vi.stubGlobal("fetch", async () => {
      vi.advanceTimersByTime(1001);
      return Response.json(characterResponse(), { headers });
    });
    const source = personalCharacter({ session, notify });
    await expect(
      source.read(new AbortController().signal),
    ).rejects.toMatchObject({ reason: "unavailable" });
    expect(notify).not.toHaveBeenCalled();
  });

  it.each([
    [204, undefined, "empty"],
    [409, { code: "selection_unavailable" }, "multiple"],
    [401, { code: "session_changed" }, "expired"],
  ] as const)(
    "distinguishes entry status %s from a load failure",
    async (status, body, expected) => {
      vi.stubGlobal(
        "fetch",
        async () =>
          new Response(JSON.stringify(body), {
            status,
            headers: { "X-Mira-Remaining-Ms": "1000" },
          }),
      );
      const notify = vi.fn();
      const source = personalCharacter({ session: "a".repeat(64), notify });
      await expect(
        source.read(new AbortController().signal),
      ).rejects.toMatchObject({ reason: "missing" });
      expect(notify.mock.calls[0]?.[0].kind).toBe(expected);
    },
  );
  it.each([
    [true, 3, "a".repeat(64), true],
    [false, 2, undefined, false],
    [true, 3, undefined, false],
    [true, 0, "a".repeat(64), false],
    [true, 2147483648, "a".repeat(64), false],
    [false, 1, "a".repeat(64), false],
  ] as const)(
    "checks stack definition and basis %#",
    async (stackable, quantity, basis, valid) => {
      const dto = characterResponse();
      const result = read({
        ...dto,
        items: [
          {
            ...dto.items[0],
            definitionId: "potion",
            origin: "compendium",
            quantity,
            basis,
            equipped: false,
            attuned: false,
          },
        ],
        definitions: [
          ...dto.definitions.filter((d) => d.type !== "item"),
          {
            id: "potion",
            type: "item",
            origin: "compendium",
            edition: "2024",
            data: {
              spells: [],
              stackable,
              translations: { de: { name: "Trank" } },
            },
          },
        ],
      });
      if (valid)
        await expect(result).resolves.toMatchObject({
          inventory: [{ quantity, basis }],
        });
      else await expect(result).rejects.toMatchObject({ reason: "contract" });
    },
  );
  it.each([
    ["2014", "Langschwert", "Longsword"],
    ["2024", "Kurzschwert", "Longsword"],
    ["2024", "Langschwert", "Shortsword"],
    ["2024", "Langschwert", undefined],
  ])(
    "rejects a conflicting label for the owned option %s %s %s",
    async (edition, de, en) => {
      const dto = characterResponse();
      const id = "sword";
      const data = {
        spells: [],
        translations: {
          de: { name: "Langschwert" },
          en: { name: "Longsword" },
        },
      };
      await expect(
        read({
          ...dto,
          items: [
            {
              ...dto.items[0],
              definitionId: id,
              origin: "compendium",
              equipped: false,
              attuned: false,
              quantity: 1,
            },
          ],
          definitions: [
            ...dto.definitions.filter((d) => d.type !== "item"),
            { id, type: "item", origin: "compendium", edition: "2024", data },
          ],
          copyOptions: [
            {
              ...option,
              id,
              edition,
              translations: {
                de: { name: de },
                ...(en ? { en: { name: en } } : {}),
              },
            },
          ],
        }),
      ).rejects.toMatchObject({ reason: "contract" });
    },
  );
  it("keeps copy identity, names and quantities separate from calculation inputs", async () => {
    const dto = characterResponse();
    const definitionId = "sword";
    const items = ["1", "2"].map((n) => ({
      id: "00000000-0000-4000-8000-00000000020" + n,
      origin: "compendium",
      definitionId,
      quantity: 1,
      equipped: false,
      attuned: false,
    }));
    const data = {
      spells: [],
      translations: { de: { name: "Langschwert" }, en: { name: "Longsword" } },
    };
    const sheet = await read({
      ...dto,
      items,
      definitions: [
        ...dto.definitions.filter((d) => d.type !== "item"),
        {
          id: definitionId,
          type: "item",
          origin: "compendium",
          edition: "2024",
          data,
        },
      ],
    });
    expect(sheet.inventory).toEqual(
      items.map(({ id }) => ({
        id,
        definitionId,
        quantity: 1,
        name: { de: "Langschwert", en: "Longsword" },
      })),
    );
    expect(sheet.input.itemDefinitions).toEqual([{ id: "sword" }]);
  });
  it("rejects two equipped suits even when they share a definition", async () => {
    const dto = characterResponse();
    const [armor] = dto.items;
    if (!armor) throw Error();
    dto.items.push({ ...armor, id: "00000000-0000-4000-8000-000000000199" });
    await expect(read(dto)).rejects.toMatchObject({ reason: "contract" });
  });
  it("rejects an unrelated definition in a personal response", async () => {
    const dto = characterResponse();
    const extra = dto.definitions[7];
    if (!extra) throw Error();
    dto.definitions.push({ ...extra, id: "unused" });
    await expect(read(dto)).rejects.toMatchObject({ reason: "contract" });
  });
  let result: Awaited<ReturnType<typeof read>>;
  let error: unknown;
  describe("given a d6 level between d10 levels", () => {
    function multiclass(hitPointRoll: number) {
      const dto = characterResponse();
      const level = dto.character.levels[1];
      if (!level) throw Error();
      level.classId = "mage";
      level.hitPointRoll = hitPointRoll;
      dto.definitions.push({
        id: "mage",
        type: "class",
        origin: "compendium",
        edition: "2024",
        data: { hitDie: 6 },
      });
      return dto;
    }
    it("keeps a maximum roll of six", async () => {
      const sheet = await read(multiclass(6));
      expect(sheet.input.levels[1]?.hitPointRoll).toBe(6);
    });
    it("rejects a roll of seven", async () => {
      await expect(read(multiclass(7))).rejects.toMatchObject({
        reason: "contract",
      });
    });
  });
  describe("given a class spell", () => {
    const grant = { grantKey: "dawn", spellId: "opaque", prepared: false };
    const translations = {
      de: { name: "Sternenlicht" },
      en: { name: "Starlight" },
    };
    function withSpell(
      grants: unknown[],
      rank: unknown = 1,
      labels: unknown = translations,
    ) {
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
            data: { rank, translations: labels },
          },
        ],
      };
    }
    it("keeps English-only spell names without inventing a translation", async () => {
      const sheet = await read(withSpell([grant], 1, { en: translations.en }));
      expect(sheet.spells?.[0]?.name).toEqual({ en: "Starlight" });
    });
    it("resolves the selected grant separately from calculation inputs", async () => {
      const sheet = await read(withSpell([grant]));
      expect(sheet.spells).toEqual([
        {
          ...grant,
          classId: "ranger",
          className: { de: "Waldläuferin" },
          name: { de: "Sternenlicht", en: "Starlight" },
          edition: "2014",
          rank: 1,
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
    [404, "other", "contract"],
    [503, "character_missing", "contract"],
    [500, "source_unavailable", "contract"],
    [503, "source_unavailable", "unavailable"],
    [502, "gateway_error", "unavailable"],
    [504, "timeout", "unavailable"],
    [200, "character_missing", "contract"],
    [403, "character_missing", "contract"],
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
    it("rejects the unexpected response without confirming absence", () =>
      expect(error).toMatchObject({ reason: "contract" }));
  });
  describe.each([
    ["character.levels.1.hitPointRoll", null],
    ["definitions.10.data.speedBonusFeet", 1 + Number.EPSILON],
    ["character.baseAbilities.strength", Number.MAX_SAFE_INTEGER + 1],
    ["definitions.10.data.speedBonusFeet", Number.MIN_SAFE_INTEGER - 1],
    ["definitions.9.data.speedBonusFeet", 5],
    ["definitions.10.edition", "2024"],
    ["definitions.9.data.armorClass", null],
    ["definitions.9.data", { spells: [], armorClassBonus: 1.5 }],
    [
      "definitions.9.data",
      { spells: [], armorClassBonus: 2, speedBonusFeet: 5 },
    ],
    ["definitions.9.data", { spells: [], armorClassBonus: 2, stackable: true }],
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
    ["character.levels.2.hitPointRoll", 11],
    ["character.levels.2.classId", "guide"],
    ["character.levels.3.selections.feat.featId", "missing"],
    [
      "character.levels.3.selections.feat.selections.abilityScoreIncrease.wisdom",
      false,
    ],
    ["character.levels.4.id", "00000000-0000-4000-8000-000000000111"],
    ["character.health", { current: -1 }],
    ["character.health", { temporary: 0.1 }],
    ["character.health", { temporaryExpiry: "today" }],
    ["character.health", { bloodied: true }],
    ["character.hitPointBonus", { once: -1 }],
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
    ["definitions.10.data", { spells: [] }],
    ["definitions.10.data", { spells: [], translations: { de: { name: "" } } }],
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
    const fetch = vi.fn(async () =>
      Response.json(characterResponse(), { headers }),
    );
    const { signal } = new AbortController();
    beforeEach(async () => {
      vi.stubGlobal("fetch", fetch);
      await characterAdapter.read(signal);
    });
    it("uses the supplied abort signal and always requests fresh data", () => {
      expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/character", {
        signal,
        cache: "no-store",
        mode: "same-origin",
        redirect: "error",
        headers: { "X-Mira-Session": session },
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
