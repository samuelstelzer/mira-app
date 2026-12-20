import Type from "typebox";
import { beforeEach, describe, expect, it } from "vitest";
import { collector, reference } from "./references.ts";

describe("reference collector", () => {
  const target = reference({
    expectedType: "spell",
    relationship: "grantSpell",
  });
  describe("given object variants with different reference fields", () => {
    const collect = collector(
      Type.Union([
        Type.Object({ spell: target }),
        Type.Object({ label: Type.String() }),
      ]),
    );
    it("collects only from the matching variant", () => {
      const result: Parameters<typeof collect>[1] = [];
      collect({ spell: "light" }, result);
      collect({ label: "light" }, result);
      expect(result).toEqual([
        {
          targetId: "light",
          expectedType: "spell",
          relationship: "grantSpell",
        },
      ]);
    });
    it("rejects ambiguous variants rather than silently dropping a link", () => {
      expect(() => collect({ spell: "light", label: "Light" }, [])).toThrow(
        "Ambiguous schema",
      );
    });
  });
  describe.each([
    ["union inside an array", Type.Array(Type.Union([target, Type.Null()]))],
    [
      "additional properties",
      Type.Object({}, { additionalProperties: target }),
    ],
    [
      "pattern properties",
      Type.Object({}, { patternProperties: { "^spell": target } }),
    ],
  ] as const)("given unsupported %s", (_, schema) => {
    let prepare: () => unknown;
    beforeEach(() => {
      prepare = () => collector(schema);
    });
    it("fails before any reference can be silently skipped", () => {
      expect(prepare).toThrow("Unsupported schema for reference extraction");
    });
  });
});
