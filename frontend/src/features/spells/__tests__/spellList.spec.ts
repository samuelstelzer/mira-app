import { describe, it, expect } from "vitest";
import { mapSpellList } from "@/features/spells/spellListMapper";
import { visibleSpells } from "@/features/spells/visibleSpells";

const grant = {
  spellId: "light",
  grantKey: "dawn",
  classId: "path",
  name: { de: "Licht", en: "Light" },
  className: { de: "Pfadfinderin" },
  rank: 1,
  edition: "2014",
  prepared: true,
};
describe("mapSpellList", () => {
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
  it("ignores the fallback indicator when matching a spell name", () => {
    const rows = mapSpellList([{ ...grant, name: { en: "Light" } }]);
    expect(visibleSpells(rows, "de", "en", false)).toEqual([]);
  });
  it("marks an English-only spell in the German sheet", () => {
    const [spell] = visibleSpells(
      mapSpellList([{ ...grant, name: { en: "Light" } }]),
      "de",
      "light",
      false,
    );
    expect(spell?.name).toBe("Light (EN)");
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
