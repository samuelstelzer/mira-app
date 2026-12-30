import { beforeEach, describe, expect, it } from "vitest";
import {
  readStandardRules,
  readSpell,
  type RuleContextReader,
} from "../rule-context.ts";

describe("readSpell", () => {
  const version = { namespace: "demo", version: "Z" };
  const spell = {
    identity: { id: "hint:2024", type: "spell", edition: "2014" },
    version,
    data: {
      translations: { de: { name: "Licht" } },
      adaptation: { sourceId: "lost" },
      sources: [{ publicationId: "first" }, { publicationId: "second" }],
    },
  };
  function reader(secondType?: string) {
    return {
      own: async () => undefined,
      async find(context: string, id: string) {
        if (context !== "active") return;
        if (id === spell.identity.id) return spell;
        const type =
          id === "first"
            ? "publication"
            : id === "second"
              ? secondType
              : undefined;
        if (type)
          return {
            identity: { id, type, edition: null },
            version,
            data: { year: 2017 },
          };
      },
    };
  }
  it.each([
    [{ en: { revision: "B" } }, {}, true],
    [{ de: { revision: "A" } }, {}, false],
    [{ en: {} }, {}, false],
    [
      { en: { revision: "B" }, de: { revision: "A" } },
      { publishedTranslationDe: "Behalte ihn." },
      true,
    ],
    [
      { en: { revision: "B" }, de: {} },
      { publishedTranslationDe: "Behalte ihn." },
      false,
    ],
    [
      { en: { revision: "B" }, de: {} },
      { editorialTranslationDe: "Behalte ihn." },
      true,
    ],
  ] as const)(
    "checks the cited revisions %j for wording with %j",
    async (translations, translation, valid) => {
      const source = reader("publication");
      const result = readSpell(
        {
          ...source,
          async find(context, id) {
            const entry = await source.find(context, id);
            if (!entry) return;
            if (id === spell.identity.id)
              return {
                ...entry,
                data: {
                  sources: [
                    {
                      publicationId: "first",
                      material: {
                        kind: "original",
                        wordingEn: "Keep it.",
                        ...translation,
                      },
                    },
                  ],
                },
              };
            return { ...entry, data: { year: 2017, translations } };
          },
        },
        "active",
        spell.identity.id,
      );
      if (valid)
        await expect(result).resolves.toMatchObject({
          publications: [{ identity: { id: "first" } }],
        });
      else await expect(result).rejects.toThrow("Publikationsrevision fehlt");
    },
  );
  describe("given an opaque ID and unavailable optional provenance", () => {
    it("keeps the explicit edition and resolves all publications in citation order", async () => {
      const result = await readSpell(
        reader("publication"),
        "active",
        "hint:2024",
      );
      expect(result.spell).toEqual(spell);
      expect(result.publications.map((p) => p.identity.id)).toEqual([
        "first",
        "second",
      ]);
    });
  });
  describe.each([
    [null, "Ungültige Fundstellen"],
    [[{}], "Publikationsverweis fehlt"],
  ] as const)("given malformed sources %j", (sources, error) => {
    it("rejects malformed links instead of returning an uncited spell", async () => {
      const invalid = {
        ...reader(),
        find: async () => ({ ...spell, data: { sources } }),
      };
      await expect(readSpell(invalid, "active", "hint:2024")).rejects.toThrow(
        error,
      );
    });
  });
  describe.each([
    [undefined, "Pflichtdefinition fehlt"],
    ["spell", "Falscher Definitionstyp"],
  ] as const)("given an invalid second publication (%s)", (type, error) => {
    it("rejects the whole lookup", async () => {
      await expect(
        readSpell(reader(type), "active", "hint:2024"),
      ).rejects.toThrow(error);
    });
  });
});

function fixture({
  parameter = 23,
  mechanic = "abilityScoreMaximum",
  rules = { abilityScoreMaximum: "other" },
}: {
  parameter?: unknown;
  mechanic?: string;
  rules?: { abilityScoreMaximum?: string };
} = {}) {
  const version = { namespace: "demo", version: "Z" };
  return {
    selected: async () => ({ id: "opaque", revision: 4 }),
    own: async () => undefined,
    async find(context: string, id: string) {
      if (context !== "context") return;
      if (id === "opaque")
        return {
          identity: { id, type: "rule-set", edition: "2014" },
          version,
          data: {
            rules,
            adaptation: { sourceId: "missing" },
          },
        };
      if (id === "other")
        return {
          identity: { id, type: "rule", edition: null },
          version,
          data: { mechanic, default: parameter },
        };
    },
  };
}

describe("readStandardRules", () => {
  describe.each(["opaque", "other"])(
    "given a homebrew collision at %s",
    (key) => {
      let result: ReturnType<typeof readStandardRules>;
      beforeEach(() => {
        result = readStandardRules(
          {
            ...fixture(),
            own: async (contextId: string, id: string) =>
              id === key && contextId === "context"
                ? {
                    id,
                    contextId,
                    type: "item",
                    data: {},
                    revision: 1,
                    references: [],
                  }
                : undefined,
          },
          "context",
        );
      });
      it("rejects the ambiguous selection even across types", async () => {
        await expect(result).rejects.toThrow("Mehrdeutige Definition");
      });
    },
  );
  describe("given opaque IDs and a missing source", () => {
    let result: Awaited<ReturnType<typeof readStandardRules>>;

    beforeEach(async () => {
      result = await readStandardRules(fixture(), "context");
    });

    it("resolves the required rule independently of its source", () => {
      expect(result.ruleSet.identity.edition).toBe("2014");
      expect(result.abilityScoreMaximum.data.default).toBe(23);
      expect(result.ruleSet.data.adaptation).toEqual({ sourceId: "missing" });
    });
  });

  describe.each([
    {
      scenario: "no selected rule set",
      reader: () => ({ ...fixture(), selected: async () => undefined }),
      error: "Regelsatz fehlt",
    },
    {
      scenario: "a rule set without an ability maximum reference",
      reader: () => fixture({ rules: {} }),
      error: "GR01-Verweis fehlt",
    },
    {
      scenario: "an unavailable rule",
      reader(): RuleContextReader {
        const reader = fixture();
        return {
          ...reader,
          find: async (context, id) =>
            id === "other" ? undefined : reader.find(context, id),
        };
      },
      error: "Pflichtdefinition fehlt",
    },
    {
      scenario: "a different mechanic",
      reader: () => fixture({ parameter: 20, mechanic: "other" }),
      error: "Ungültige GR01",
    },
    {
      scenario: "a number represented as text",
      reader: () => fixture({ parameter: "20" }),
      error: "Ungültige GR01",
    },
  ])("given $scenario", ({ reader, error }) => {
    let result: ReturnType<typeof readStandardRules>;

    beforeEach(() => {
      result = readStandardRules(reader(), "context");
    });

    it("rejects the incomplete or invalid selection", async () => {
      await expect(result).rejects.toThrow(error);
    });
  });
});
