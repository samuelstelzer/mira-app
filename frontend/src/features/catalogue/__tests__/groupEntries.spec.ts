import { describe, expect, it } from "vitest";
import { groupEntries } from "@/features/catalogue/groupEntries";

describe("groupEntries", () => {
  const ward = {
    category: "spell",
    conceptId: "ward",
    de: "Mondschutz",
    en: "Moon Ward",
    exact: true,
    matched: "en",
  } as const;
  it("orders whole groups by their strongest displayed match and keeps partial choices with their concept", () => {
    const entries = [
      { ...ward, id: "a", de: "Abend", exact: false },
      { ...ward, id: "z", conceptId: null, de: "Aal", exact: false },
      { ...ward, id: "b" },
      { ...ward, id: "c", conceptId: "another", de: "Hort" },
    ];
    expect(
      groupEntries(entries, "de").map((group) =>
        group.choices.map((row) => row.id),
      ),
    ).toEqual([["c"], ["b", "a"], ["z"]]);
  });
  it("groups only explicit relationships of the same kind and breaks identical ties by identity", () => {
    const entries = [
      { ...ward, id: "d", category: "class" as const },
      { ...ward, id: "c" },
      { ...ward, id: "b" },
      { ...ward, id: "ward", conceptId: null },
      { ...ward, id: "a", conceptId: null },
    ];
    expect(
      groupEntries(entries, "en").map((group) =>
        group.choices.map((row) => row.id),
      ),
    ).toEqual([["a"], ["b", "c"], ["d"], ["ward"]]);
  });
  it("keeps differing match reasons on their choices even under a shared name", () => {
    const matches = [
      { ...ward, id: "a" },
      { ...ward, id: "b", en: "Winter Ward" },
    ];
    const [german] = groupEntries(matches, "de");
    expect(german?.shared?.name).toBe("Mondschutz");
    expect(german?.sharedReason).toBeUndefined();
    expect(german?.choices.map((row) => row.reason?.name)).toEqual([
      "Moon Ward",
      "Winter Ward",
    ]);
    const [english] = groupEntries(matches, "en");
    expect(english?.shared).toBeUndefined();
    expect(english?.choices.map((row) => row.name)).toEqual([
      "Moon Ward",
      "Winter Ward",
    ]);
  });
});
