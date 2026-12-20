import { beforeEach, describe, it, expect } from "vitest";
import { readHomebrew } from "../homebrew.ts";

type DefinitionReader = Parameters<typeof readHomebrew>[0];

describe("readHomebrew", () => {
  describe("given a shield ID also present in the selected package", () => {
    const shield = "116dd77d-4c0f-44de-ba89-24c1b3993501";
    let result: ReturnType<typeof readHomebrew>;
    beforeEach(() => {
      const reader: DefinitionReader = {
        async own(contextId, id) {
          if (contextId !== "A" || id !== shield) return;
          return {
            id,
            contextId,
            revision: 1,
            type: "item",
            data: { spells: [] },
            references: [],
          };
        },
        async find(contextId, id) {
          if (contextId !== "A" || id !== shield) return;
          return {
            identity: { id, type: "spell", edition: null },
            version: { namespace: "core", version: "A" },
            data: {},
          };
        },
      };
      result = readHomebrew(reader, "A", shield, "item");
    });
    it("rejects the ambiguous root regardless of type", async () => {
      await expect(result).rejects.toThrow("Mehrdeutige Definition");
    });
  });

  describe.each([
    {
      scenario: "a foreign indirect target",
      target: "foreign",
      error: "Pflichtdefinition fehlt",
    },
    {
      scenario: "a wrong indirect type",
      target: "wrong",
      error: "Falscher Definitionstyp",
    },
    {
      scenario: "an ambiguous target",
      target: "both",
      error: "Mehrdeutige Definition",
    },
    { scenario: "a cycle", target: "shield", error: "Zyklischer Verweis" },
  ])("given $scenario", ({ target, error }) => {
    let result: ReturnType<typeof readHomebrew>;
    beforeEach(() => {
      const reader: DefinitionReader = {
        async find(context, id) {
          if (context === "A" && id === "both")
            return {
              identity: { id, type: "spell", edition: null },
              version: { namespace: "core", version: "A" },
              data: {},
            };
          return undefined;
        },
        async own(context, id) {
          if (context !== "A" || id === "foreign") return;
          return {
            id,
            contextId: context,
            revision: 2,
            type: id === "middle" || id === "both" ? "spell" : "item",
            data: {},
            references: [
              {
                origin: "homebrew",
                targetId: id === "shield" ? "middle" : target,
                expectedType:
                  id === "shield"
                    ? "spell"
                    : target === "shield"
                      ? "item"
                      : "spell",
              },
            ],
          };
        },
      };
      result = readHomebrew(reader, "A", "shield", "item");
    });
    it("rejects the unresolved graph", async () => {
      await expect(result).rejects.toThrow(error);
    });
  });
});
