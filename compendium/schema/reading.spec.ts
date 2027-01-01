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
