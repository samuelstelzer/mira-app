import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { characterAdapter } from "@/app/characterAdapter";

const character = {
  name: "Mira Thalwind",
  level: 5,
  maxHitPoints: 42,
  armorClass: 16,
  initiativeBonus: 3,
  speedFeet: 35,
  abilities: {
    strength: 12,
    dexterity: 16,
    constitution: 14,
    intelligence: 10,
    wisdom: 15,
    charisma: 8,
  },
};

function read(body: unknown, status = 200) {
  vi.stubGlobal("fetch", async () => Response.json(body, { status }));
  return characterAdapter.read(new AbortController().signal);
}

describe("characterAdapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe.each([
    [404, "character_missing", "missing"],
    [404, "other", "unavailable"],
    [503, "unavailable", "unavailable"],
  ] as const)("given HTTP %i with %s", (status, detail, reason) => {
    let error: unknown;
    beforeEach(async () => {
      error = await read({ detail }, status).catch(
        (failure: unknown) => failure,
      );
    });
    it("maps the error to the feature reason", () => {
      expect(error).toMatchObject({ reason });
    });
  });

  describe.each([
    { speedFeet: undefined },
    { speedFeet: "35" },
    { initiativeBonus: 0.5 },
    { armorClass: null },
    { maxHitPoints: null },
    { level: 1.5 },
    { name: null },
    { abilities: null },
    { abilities: { ...character.abilities, wisdom: undefined } },
    { abilities: { ...character.abilities, charisma: "8" } },
  ])("given invalid fields %j", (fields) => {
    let error: unknown;
    beforeEach(async () => {
      error = await read({ ...character, ...fields }).catch(
        (failure: unknown) => failure,
      );
    });
    it("reports a contract violation", () => {
      expect(error).toMatchObject({ reason: "contract" });
    });
  });

  describe("given an overview with extra private fields", () => {
    let result: Awaited<ReturnType<typeof read>>;
    beforeEach(async () => {
      result = await read({
        ...character,
        currentHitPoints: 31,
        privateNotes: "hidden",
        abilities: { ...character.abilities, secret: 1 },
      });
    });
    it("returns only overview fields", () => {
      expect(result).toEqual(character);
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
