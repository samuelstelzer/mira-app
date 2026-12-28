import { beforeEach, describe, it, expect } from "vitest";
import { parseHomebrew } from "../homebrew.ts";

const grant = { key: "light", spellId: "opaque" };
const item = {
  id: "116dd77d-4c0f-44de-ba89-24c1b3993501",
  contextId: "477ea8a2-8732-49e4-a6a2-e33dc9cf21db",
  revision: 2,
  type: "item",
  data: { spells: [grant] },
};
describe("parseHomebrew", () => {
  describe("given a spell copied from a missing template", () => {
    const spell = {
      ...item,
      type: "spell",
      source: { sourceDefinitionId: "missing", contentHash: "a".repeat(64) },
      data: { translations: { de: { name: "Licht" } } },
    };
    it("accepts English-only names in the shared spell schema", () => {
      const data = { translations: { en: { name: "Light" } } };
      expect(parseHomebrew({ ...spell, data }).data).toEqual(data);
    });
    it("requires the cited publication independently of the template", () => {
      const parsed = parseHomebrew({
        ...spell,
        data: { ...spell.data, sources: [{ publicationId: "volume" }] },
      });
      expect(parsed.references).toEqual([
        {
          targetId: "volume",
          relationship: "citation",
          expectedType: "publication",
        },
      ]);
    });
    it("rejects citations without a publication ID", () => {
      expect(() =>
        parseHomebrew({
          ...spell,
          data: {
            ...spell.data,
            sources: [{ translations: { de: { page: 1 } } }],
          },
        }),
      ).toThrow("Ungültige eigene Definition");
    });
  });
  describe.each([
    ["nested data", { data: { data: item.data } }],
    ["duplicate keys", { data: { spells: [grant, grant] } }],
    ["invalid UUID", { id: "invalid" }],
    ["invalid revision", { revision: 0 }],
    ["incomplete source", { source: { sourceDefinitionId: "missing" } }],
  ])("given %s", (_, change) => {
    let parse: () => unknown;
    beforeEach(() => {
      parse = () => parseHomebrew({ ...item, ...change });
    });
    it("rejects the definition", () => {
      expect(parse).toThrow("Ungültige eigene Definition");
    });
  });
  describe("given two grants of the same spell", () => {
    let parsed: ReturnType<typeof parseHomebrew>;
    beforeEach(() => {
      parsed = parseHomebrew({
        ...item,
        data: { spells: [grant, { ...grant, key: "second" }] },
      });
    });
    it("derives one dependency", () => {
      expect(parsed.references).toEqual([
        {
          targetId: "opaque",
          relationship: "grantSpell",
          expectedType: "spell",
        },
      ]);
    });
  });
});
