import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculateCharacter } from "@mira/character-mechanics";
import { personalCharacter } from "@/app/characterAdapter";
import { characterResponse } from "./characterResponse";

const session = "a".repeat(64);
const headers = {
  "X-Mira-Basis": "d".repeat(64),
  "X-Mira-Damage-Key": "c".repeat(64),
  "X-Mira-Remaining-Ms": "1000",
  "X-Mira-Character": "b".repeat(64),
  "X-Mira-Number": "1",
  "X-Mira-Start": "c".repeat(64),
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
  it.each(["pending", "saved", "removed", "draft"] as const)(
    "tracks peer %s while the initial target is unresolved",
    async (state) => {
      const stop = characterAdapter.resources?.observe(() => {});
      try {
        const current = read(characterResponse());
        window.dispatchEvent(
          new StorageEvent("storage", {
            key:
              "mira:personal:" +
              session +
              ":slots:" +
              headers["X-Mira-Character"] +
              ":pool",
            oldValue:
              state === "removed" ? JSON.stringify({ state: "saved" }) : null,
            newValue: state === "removed" ? null : JSON.stringify({ state }),
          }),
        );
        if (state === "draft")
          await expect(current).resolves.toMatchObject({
            name: "Mira Thalwind",
          });
        else
          await expect(current).rejects.toMatchObject({
            reason: "unavailable",
          });
      } finally {
        stop?.();
      }
    },
  );
  it("keeps a successful read valid when a draft is discarded", async () => {
    localStorage.setItem("mira:access", session);
    try {
      await read(characterResponse());
      const work = {
        id: "draft",
        operation: "play",
        version: "v1",
        remaining: 2,
        state: "draft" as const,
        dice: { classId: "ranger", die: 10, input: "2" },
      };
      const resources = characterAdapter.resources;
      expect(resources?.replace(undefined, work)).toBe(true);
      const current = read(characterResponse());
      expect(resources?.replace(work, undefined)).toBe(true);
      await expect(current).resolves.toMatchObject({ name: "Mira Thalwind" });
    } finally {
      localStorage.clear();
    }
  });
  const name = { de: "Probe", en: "Sample" };
  const link = { key: "leap", cost: 2, name };
  const pool = {
    sourceId: "ranger",
    source: name,
    key: "focus",
    name,
    description: name,
    unit: "points",
    maximum: 5,
    minimum: 1,
    recovery: "long",
    links: [link],
  };
  it("preserves an unknown counter independently of another source", async () => {
    const dto = characterResponse();
    const counters = [
      pool,
      { ...pool, sourceId: "personal", unit: "uses", remaining: 4 },
    ];
    await expect(
      read({ ...dto, character: { ...dto.character, counters } }),
    ).resolves.toMatchObject({ counters });
  });
  it.each([
    [pool, pool],
    [{ ...pool, sourceId: "other" }],
    [{ ...pool, minimum: 6 }],
    [{ ...pool, remaining: 0 }],
    [{ ...pool, remaining: 6 }],
    [{ ...pool, remaining: null }],
    [{ ...pool, unit: "charges" }],
    [{ ...pool, links: [link, link] }],
    [{ ...pool, links: [{ ...link, cost: 0 }] }],
    [
      {
        ...pool,
        links: [{ ...link, itemId: "00000000-0000-4000-8000-000000000999" }],
      },
    ],
  ])("rejects an invalid counter %#", async (...counters) => {
    const dto = characterResponse();
    await expect(
      read({ ...dto, character: { ...dto.character, counters } }),
    ).rejects.toMatchObject({ reason: "contract" });
  });
  const die = { classId: "ranger", die: 10, remaining: 0 };
  it.each([
    [die, die],
    [{ ...die, remaining: -1 }],
    [{ ...die, die: 8 }],
    [{ ...die, classId: "other" }],
  ])("rejects ambiguous or invalid dice %#", async (...hitDice) => {
    const dto = characterResponse();
    await expect(
      read({ ...dto, character: { ...dto.character, hitDice } }),
    ).rejects.toMatchObject({ reason: "contract" });
  });
  it("keeps an exhausted supply and its recovery condition", async () => {
    const dto = characterResponse();
    const result = await read({
      ...dto,
      character: { ...dto.character, hitDice: [die], hitDiceRecovery: "long" },
    });
    expect(result).toMatchObject({ hitDice: [die], hitDiceRecovery: "long" });
  });
  it.each([
    [202, "ready"],
    [204, "confirmed"],
    [409, "rejected"],
    [503, "uncertain"],
  ] as const)(
    "maps receipt status %i after the authorized read",
    async (status, result) => {
      localStorage.setItem("mira:access", session);
      const work = {
        id: "original",
        rank: 1,
        remaining: 2,
        version: "version",
        operation: "evening",
        state: "pending" as const,
      };
      try {
        await read(characterResponse());
        const resources = characterAdapter.resources;
        expect(resources?.replace(undefined, work)).toBe(true);
        const send = vi.fn(async () => new Response(null, { status }));
        vi.stubGlobal("fetch", send);
        expect(
          await resources?.submit(work, true, new AbortController().signal),
        ).toBe(result);
        expect(send).toHaveBeenCalledWith(
          "/api/play",
          expect.objectContaining({
            headers: expect.objectContaining({
              "X-Mira-Request": "check-slot",
              "X-Mira-Start": "evening",
            }),
          }),
        );
        expect(resources?.replace(work, undefined)).toBe(true);
      } finally {
        localStorage.clear();
      }
    },
  );
  it("resolves a named pact source and keeps a stored zero", async () => {
    const dto = characterResponse();
    const result = await read({
      ...dto,
      character: {
        ...dto.character,
        slotBalances: [{ rank: 2, remaining: 0, pactSourceId: "ranger" }],
      },
      definitions: [
        ...dto.definitions.map((d) =>
          d.type !== "class"
            ? d
            : {
                ...d,
                data: {
                  ...d.data,
                  translations: { de: { name: "Wache" } },
                  casting: {
                    levelFrom: 1,
                    key: "pact",
                    featureId: "pact",
                    parameters: {
                      ability: "wisdom",
                      spellSlots: [{ levelFrom: 1, value: { 2: 1 } }],
                    },
                  },
                },
              },
        ),
        {
          type: "feature",
          edition: "2024",
          origin: "compendium",
          id: "pact",
          data: { mechanic: "pactMagic", recovery: "shortOrLong" },
        },
      ],
    });
    expect(result.input.casting).toMatchObject([
      { classId: "ranger", sourceId: "ranger", mechanic: "pactMagic" },
    ]);
    expect(result.slotBalances).toEqual([
      { rank: 2, remaining: 0, pactSourceId: "ranger" },
    ]);
  });
  it.each([
    [{ rank: 0, remaining: 0 }],
    [{ rank: 2, remaining: -1 }],
    [
      { rank: 1, remaining: 1 },
      { rank: 1, remaining: 0 },
    ],
    [{ rank: 1, remaining: 1, pactSourceId: "other" }],
  ])("rejects invalid slot balances %#", async (...slotBalances) => {
    const dto = characterResponse();
    await expect(
      read({ ...dto, character: { ...dto.character, slotBalances } }),
    ).rejects.toMatchObject({ reason: "contract" });
  });
  it("keeps item spells outside class selections and casting", async () => {
    const dto = characterResponse();
    const result = await read({
      ...dto,
      definitions: dto.definitions.map((d) =>
        d.id === "leather"
          ? {
              ...d,
              data: { ...d.data, spells: [{ key: "glow", spellId: "light" }] },
            }
          : d,
      ),
    });
    expect(result.spells).toEqual([]);
    expect(calculateCharacter(result.input).spellSlots).toEqual([]);
  });
  it("binds the proposal to the authorized read", async () => {
    expect((await read(characterResponse())).play).toEqual({
      operation: "c".repeat(64),
      number: 1,
      pending: false,
    });
  });
  it("preserves a newer submission while an earlier ordinary read is in flight", async () => {
    const key =
      "mira:personal:" + session + ":play:" + headers["X-Mira-Character"];
    const operation = "e".repeat(64);
    vi.stubGlobal("fetch", async () => {
      localStorage.setItem(key, operation);
      return Response.json(characterResponse(), { headers });
    });
    try {
      const result = await characterAdapter
        .read(new AbortController().signal)
        .catch((error: unknown) => error);
      expect(localStorage.getItem(key)).toBe(operation);
      expect(result).toMatchObject({ reason: "unavailable" });
    } finally {
      localStorage.removeItem(key);
    }
  });
  it("checks sealed peer corrections for this session and target even before the storage event", async () => {
    localStorage.setItem("mira:access", session);
    await read(characterResponse());
    const target = headers["X-Mira-Character"];
    const peer = (id: string) =>
      "mira:personal:" +
      session +
      ":correction:" +
      id +
      ":" +
      crypto.randomUUID();
    const key = peer(target);
    const sealed = crypto.randomUUID() + ":!opaque";
    localStorage.setItem(peer("9".repeat(64)), sealed);
    localStorage.setItem(peer(target), crypto.randomUUID() + ":ordinary");
    const observed = vi.fn();
    const stop = characterAdapter.observeCorrections?.(observed);
    try {
      expect(observed).toHaveBeenLastCalledWith(false);
      const send = vi.fn(async () => new Response(null, { status: 204 }));
      vi.stubGlobal("fetch", send);
      localStorage.setItem(key, sealed);
      const finish = () =>
        characterAdapter.savePlay?.(
          headers["X-Mira-Start"],
          new AbortController().signal,
          false,
          {
            transition: "e".repeat(64),
            status: "active",
            endedAt: Date.UTC(2026, 11, 29, 18),
          },
        );
      await finish();
      expect(send).not.toHaveBeenCalled();
      window.dispatchEvent(new StorageEvent("storage", { key }));
      expect(observed).toHaveBeenLastCalledWith(true);
      expect(localStorage.getItem(key)).toBe(sealed);
      localStorage.removeItem(key);
      window.dispatchEvent(new StorageEvent("storage", { key }));
      expect(observed).toHaveBeenLastCalledWith(false);
      await finish();
      expect(send).toHaveBeenCalledTimes(1);
    } finally {
      stop?.();
    }
  });
  it("never resubmits after a peer clears the original operation", async () => {
    const operation = headers["X-Mira-Start"];
    const key =
      "mira:personal:" + session + ":play:" + headers["X-Mira-Character"];
    localStorage.setItem("mira:access", session);
    localStorage.setItem(key, operation);
    try {
      await read(characterResponse());
      localStorage.removeItem(key);
      const send = vi.fn(async () => new Response(null, { status: 204 }));
      vi.stubGlobal("fetch", send);
      await characterAdapter.savePlay?.(
        operation,
        new AbortController().signal,
        true,
      );
      expect(send).not.toHaveBeenCalled();
    } finally {
      localStorage.removeItem(key);
      localStorage.removeItem("mira:access");
    }
  });
  it.each([
    ["d", true, false],
    ["e", false, false],
    ["f", false, true],
  ] as const)(
    "reconciles the recorded operation %s against the paused session",
    async (marker, pending, changed) => {
      const key =
        "mira:personal:" + session + ":play:" + headers["X-Mira-Character"];
      localStorage.setItem(key, marker.repeat(64));
      try {
        vi.stubGlobal("fetch", async () =>
          Response.json(
            {
              ...characterResponse(),
              timeline: {
                observedAt: Date.parse("2026-12-29T20:01:00Z"),
                boundaries: [Date.parse("2026-12-29T20:00:00Z")],
              },
            },
            {
              headers: {
                ...headers,
                "X-Mira-Started": "2026-12-29T19:00:00Z",
                "X-Mira-Last-Activity": "2026-12-29T19:00:00Z",
                "X-Mira-Play-Since": "2026-12-29T20:00:00Z",
                "X-Mira-Play-Status": "paused",
                "X-Mira-Played-Ms": "3600000",
                "X-Mira-Transition": "d".repeat(64),
                "X-Mira-Last-Transition": "e".repeat(64),
              },
            },
          ),
        );
        const play = (await characterAdapter.read(new AbortController().signal))
          .play;
        expect(play?.timing).toMatchObject({
          status: "paused",
          playedMs: 3600000,
        });
        expect(play?.pending).toBe(pending);
        expect(!!play?.changed).toBe(changed);
        expect(localStorage.getItem(key)).toBe(
          pending ? marker.repeat(64) : null,
        );
      } finally {
        localStorage.removeItem(key);
      }
    },
  );
  it("rejects incomplete active timing", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json(characterResponse(), {
        headers: { ...headers, "X-Mira-Started": "2026-12-29T19:00:00.000Z" },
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
  it("recognizes the exact confirmed finish without repeating a start", async () => {
    const key =
      "mira:personal:" + session + ":play:" + headers["X-Mira-Character"];
    const operation = "e".repeat(64),
      transition = "d".repeat(64);
    localStorage.setItem(key, `finish:${operation}:${transition}:5000`);
    try {
      const { play } = await read({
        ...characterResponse(),
        finished: {
          operation,
          transition,
          number: 1,
          startedAt: 1000,
          endedAt: 5000,
          playedMs: 3000,
          boundaries: [2000, 3000],
        },
      });
      expect(play?.finished?.playedMs).toBe(3000);
      expect(play?.pending).toBe(false);
      expect(play?.changed).toBeFalsy();
      expect(localStorage.getItem(key)).toBeNull();
    } finally {
      localStorage.removeItem(key);
    }
  });
  it.each([5000, 6000])(
    "checks a lost finish against the actual end %i even after another start",
    async (endedAt) => {
      const key =
        "mira:personal:" + session + ":play:" + headers["X-Mira-Character"];
      const operation = "e".repeat(64),
        transition = "d".repeat(64);
      localStorage.setItem(key, `finish:${operation}:${transition}:5000`);
      try {
        const { play } = await read({
          ...characterResponse(),
          checkedFinish: { operation, transition, number: 1, endedAt },
        });
        expect(play?.finishResult).toEqual({
          number: 1,
          chosen: 5000,
          endedAt,
          confirmed: endedAt === 5000,
        });
        expect(play?.changed).toBeFalsy();
        expect(play?.pending).toBe(false);
      } finally {
        localStorage.removeItem(key);
      }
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
