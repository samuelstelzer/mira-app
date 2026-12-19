import Type from "typebox";
import { beforeEach, describe, expect, it } from "vitest";
import { collector, reference } from "./references.ts";

describe("reference collector", () => {
  const target = reference({
    expectedType: "spell",
    relationship: "grantSpell",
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
