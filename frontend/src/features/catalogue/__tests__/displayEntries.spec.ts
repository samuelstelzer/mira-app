import { describe, it, expect } from "vitest";
import { displayEntries } from "@/features/catalogue/displayEntries";

describe("displayEntries", () => {
  const entries = [
    { id: "b", de: "Segnen", en: "Bless" },
    { id: "a", de: "Segnen", en: "Bless" },
    { id: "c", de: null, en: "Cloud" },
    { id: "d", de: "Äther", en: null },
  ];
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
