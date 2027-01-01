import { describe, expect, it } from "vitest";
import { extractReferences, isEntry } from "./index.ts";
describe("published entry schema", () => {
  const evidence = {
    translations: {
      de: { name: "Fokus", description: "Nur einzeln." },
      en: { name: "Focus", description: "Single only." },
    },
    sources: [
      {
        publicationId: "guide",
        translations: {
          de: { section: "Formen", page: 12 },
          en: { section: "Forms", page: 15 },
        },
      },
    ],
  };
  const profile = {
    hitPoints: {
      fixed: { value: 45 },
      roll: { count: 6, faces: 10, modifier: 12 },
    },
    initiative: { fixed: { value: 10 }, modifier: { value: 0 } },
  };
  const creature = {
    id: "sentinel",
    type: "creature",
    edition: "2024",
    data: { ...evidence, profile },
  };
  it("validates the complete published roll without computing either alternative", () => {
    expect(isEntry(creature)).toBe(true);
  });
  it("accepts a description without profile fields", () => {
    expect(isEntry({ ...creature, data: evidence })).toBe(true);
  });
  it.each([
    { count: 1, faces: 3, modifier: 12 },
    { count: 0, faces: 10, modifier: 1 },
    { count: 1, faces: 10 },
    { status: "restricted", count: 2 },
  ])("rejects malformed roll %j", (roll) => {
    expect(
      isEntry({
        ...creature,
        data: {
          ...evidence,
          profile: { ...profile, hitPoints: { ...profile.hitPoints, roll } },
        },
      }),
    ).toBe(false);
  });
  const form = {
    name: { de: "Stab", en: "Staff" },
    weightKg: { value: 2 },
    costGoldPieces: { status: "unknown" },
  };
  function equipment(forms: unknown) {
    return {
      id: "focus",
      type: "equipment",
      edition: "2024",
      data: { ...evidence, forms },
    };
  }
  it("keeps a form tied to a single bilingual citation", () => {
    const entry = equipment([form]);
    if (!isEntry(entry)) throw Error("Expected equipment");
    expect(extractReferences(entry)).toEqual([
      {
        relationship: "citation",
        expectedType: "publication",
        targetId: "guide",
      },
    ]);
  });
  it("accepts a description without forms", () => {
    expect(isEntry({ ...equipment([form]), data: evidence })).toBe(true);
  });
  it.each([
    { sources: [] },
    { sources: [...evidence.sources, ...evidence.sources] },
  ])("rejects invalid source count %#", ({ sources }) => {
    const entry = equipment([form]);
    expect(isEntry({ ...entry, data: { ...entry.data, sources } })).toBe(false);
  });
  it.each(
    [
      [],
      [form, form],
      [{ ...form, weightKg: { value: -1 } }],
      [{ ...form, costGoldPieces: { status: "restricted", value: 5 } }],
      [{ ...form, costGoldPieces: { value: 1.2 } }],
    ].map((forms) => ({ forms })),
  )("rejects ambiguous forms or unsafe fields $forms", ({ forms }) => {
    expect(isEntry(equipment(forms))).toBe(false);
  });
});
