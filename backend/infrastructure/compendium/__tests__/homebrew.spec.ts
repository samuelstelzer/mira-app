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
