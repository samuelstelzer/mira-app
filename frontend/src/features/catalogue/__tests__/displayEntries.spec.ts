import { describe, it, expect } from "vitest";
import { displayEntries } from "@/features/catalogue/displayEntries";

describe("displayEntries", () => {
  const entries = [
    { id: "b", de: "Segnen", en: "Bless" },
    { id: "a", de: "Segnen", en: "Bless" },
    { id: "c", de: null, en: "Cloud" },
    { id: "d", de: "Äther", en: null },
  ];
  it("explains an exact historical name even in the current language", () => {
    const matched = {
      name: "Silver Shelter",
      language: "en",
      kind: "historical",
    } as const;
    const rows = displayEntries(
      [
        {
          id: "partial",
          de: null,
          en: "A Silver Shelter",
          matched: "en",
          exact: false,
        },
        { id: "ward", de: "Mondschutz", en: "Moon Ward", matched, exact: true },
      ],
      "en",
    );
    expect(rows[0]).toMatchObject({ name: "Moon Ward", reason: matched });
  });
  it("prioritizes whole names and displays why an entry matched", () => {
    const partial = {
      category: "spell",
      matched: "en",
      exact: false,
      de: "Ein Segen",
      en: "A Blessing",
    } as const;
    const matches = [
      { ...partial, id: "z" },
      { ...partial, id: "b", de: "Segnen", en: "Bless", exact: true },
      { ...partial, id: "a" },
    ];
    const rows = displayEntries(matches, "de");
    expect(rows.map((row) => row.id)).toEqual(["b", "a", "z"]);
    expect(rows[0]?.reason).toEqual({ name: "Bless", language: "en" });
    expect(displayEntries(matches, "en")[0]?.reason).toBeUndefined();
  });
  it.each([
    ["de", ["d", "c", "a", "b"], "c", "en"],
    ["en", ["d", "a", "b", "c"], "d", "de"],
  ] as const)(
    "uses the displayed %s name and an identity tie-breaker",
    (locale, ids, fallback, language) => {
      const rows = displayEntries(entries, locale);
      expect(rows.map((row) => row.id)).toEqual(ids);
      expect(rows.find((row) => row.id === fallback)?.language).toBe(language);
    },
  );
});
