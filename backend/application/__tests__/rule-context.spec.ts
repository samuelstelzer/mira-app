import { beforeEach, describe, expect, it } from "vitest";
import { readStandardRules, type RuleContextReader } from "../rule-context.ts";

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
