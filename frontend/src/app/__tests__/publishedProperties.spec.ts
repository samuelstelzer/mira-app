import { describe, afterEach, it, expect, vi } from "vitest";
import { catalogueAdapter } from "@/app/catalogueAdapter";
describe("catalogueAdapter properties", () => {
  afterEach(() => vi.unstubAllGlobals());
  const signal = new AbortController().signal;
  const form = {
    name: { de: "Stab", en: "Staff" },
    weightKg: { value: 2 },
    costGoldPieces: { value: 5 },
  };
  const source = {
    publication: {
      year: 2024,
      translations: { en: { name: "Guide", abbreviation: "G" } },
    },
    locations: {
      de: { section: "Formen", page: 1 },
      en: { section: "Forms", page: 2 },
    },
  };
  const rule = {
    id: "test",
    category: "equipment",
    edition: "2024",
    de: "Fokus",
    en: "Focus",
    sources: [source],
    description: { de: "Einzeln", en: "Single" },
    forms: [form],
  };
  function read(data: unknown, from?: "catalogue") {
    vi.stubGlobal("fetch", async () => Response.json(data));
    return catalogueAdapter.read({ id: "test", from }, signal);
  }
  const profile = {
    hitPoints: {
      fixed: { value: 45 },
      roll: { count: 6, faces: 10, modifier: 12 },
    },
    initiative: { fixed: { value: 10 }, modifier: { value: 0 } },
  };
  const creature = { ...rule, category: "creature", profile };
  const clean = { ...creature, forms: undefined };
  it("reads a complete profile with an explicit roll and modifier", async () => {
    expect(await read(clean, "catalogue")).toEqual({
      kind: "rule",
      rule: clean,
    });
  });
  it("rejects a profile with equipment fields", async () => {
    await expect(read(creature, "catalogue")).rejects.toMatchObject({
      reason: "contract",
    });
  });
  it.each([
    { count: 0, faces: 6, modifier: 0 },
    { count: 6, faces: 7, modifier: 12 },
    { count: 1, faces: 4, modifier: 0.1 },
    { count: 1, faces: 20, modifier: 0, status: "unknown" },
  ])("rejects malformed roll %j", async (roll) => {
    await expect(
      read(
        {
          ...clean,
          profile: { ...profile, hitPoints: { ...profile.hitPoints, roll } },
        },
        "catalogue",
      ),
    ).rejects.toMatchObject({ reason: "contract" });
  });
  it("reads forms only through the catalogue", async () => {
    expect(await read(rule, "catalogue")).toEqual({ kind: "rule", rule });
  });
  it("rejects search access to forms", async () => {
    await expect(read(rule)).rejects.toMatchObject({ reason: "contract" });
  });
  it.each([
    { forms: [form, form] },
    { forms: [] },
    { forms: [{ ...form, weightKg: { value: -1 } }] },
    {
      forms: [{ ...form, costGoldPieces: { value: 2, status: "restricted" } }],
    },
    { forms: [{ ...form, costGoldPieces: { value: 0.1 } }] },
    { category: "spell" },
    { sources: [] },
    { rank: 1 },
  ])("rejects malformed or mixed equipment %#", async (change) => {
    await expect(
      read({ ...rule, ...change }, "catalogue"),
    ).rejects.toMatchObject({ reason: "contract" });
  });
});
