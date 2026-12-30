import { describe, it, expect } from "vitest";
import { mapSpellList } from "@/features/spells/spellListMapper";
import { visibleSpells } from "@/features/spells/visibleSpells";

const grant = {
  spellId: "light",
  grantKey: "dawn",
  classId: "path",
  name: { de: "Licht", en: "Light" },
  sourceName: { de: "Pfadfinderin" },
  rank: 1,
  sources: [],
  edition: "2014",
  prepared: true,
};
describe("mapSpellList", () => {
  it("keeps a feat acquisition separate from class and sibling even with the same grant key", () => {
    const { classId, ...spell } = grant;
    const a = { ...spell, acquisitionId: classId };
    const b = { ...spell, acquisitionId: "another" };
    const keys = mapSpellList([grant, a, b]).map((row) => row.key);
    expect(new Set(keys).size).toBe(3);
    expect(mapSpellList([b, a, grant]).map((row) => row.key)).toEqual(
      [...keys].reverse(),
    );
  });
  it("uses only the variant and concrete grant for stable selection", () => {
    const extended = {
      ...grant,
      name: { de: "Neu" },
      prepared: false,
      other: 42,
    };
    const [base, changed] = mapSpellList([grant, extended]);
    expect(changed?.key).toBe(base?.key);
    expect(changed).not.toHaveProperty("other");
  });
  it.each([{ classId: "other" }, { spellId: "other" }, { grantKey: "other" }])(
    "distinguishes a different source or variant %j",
    (change) => {
      const [a, b] = mapSpellList([grant, { ...grant, ...change }]);
      expect(a?.key).not.toBe(b?.key);
    },
  );
});
describe("visibleSpells", () => {
  it("sorts unranked entries after known ranks, including zero", () => {
    const spells = mapSpellList([
      { ...grant, rank: undefined, name: { de: "A" } },
      grant,
      { ...grant, rank: 0, name: { de: "B" } },
    ]);
    expect(visibleSpells(spells, "de", "", false).map((s) => s.name)).toEqual([
      "B",
      "Licht",
      "A",
    ]);
  });
  const rows = mapSpellList([
    {
      ...grant,
      spellId: "path",
      grantKey: "path",
      rank: 2,
      name: { de: "Abendlicht" },
      prepared: false,
    },
    grant,
    { ...grant, spellId: "magic", grantKey: "magic", name: { de: "Funken" } },
  ]);
  it.each([
    ["de", "", false, ["Funken", "Licht", "Abendlicht"]],
    ["de", " LICHT ", true, ["Licht"]],
    ["de", "Abend", true, []],
    ["de", "Pfadfinderin", false, []],
    ["en", "light", false, ["Light"]],
    ["en", "funk", true, ["Funken"]],
  ] as const)(
    "filters by localized name and preparation %#",
    (language, query, prepared, expected) => {
      expect(
        visibleSpells(rows, language, query, prepared).map((row) => row.name),
      ).toEqual(expected);
    },
  );
});
