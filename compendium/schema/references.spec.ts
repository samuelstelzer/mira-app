import Type from "typebox";
import { beforeEach, describe, expect, it } from "vitest";
import { collector, reference, type EntryReference } from "./references.ts";

describe("reference collector", () => {
  const target = reference({
    expectedType: "spell",
    relationship: "grantSpell",
  });
  it("extracts a reference only from a known value beside a gap literal", () => {
    const collect = collector(
      Type.Union([Type.Object({ spell: target }), Type.Literal("unknown")]),
    );
    const result: EntryReference[] = [];
    collect("unknown", result);
    collect({ spell: "light" }, result);
    expect(result).toEqual([
      { targetId: "light", expectedType: "spell", relationship: "grantSpell" },
    ]);
  });
  it("skips an omitted optional union but follows its present target", () => {
    const collect = collector(
      Type.Object({
        source: Type.Optional(
          Type.Union([Type.Object({ spell: target }), Type.Literal("unknown")]),
        ),
      }),
    );
    const result: EntryReference[] = [];
    collect({}, result);
    collect({ source: "unknown" }, result);
    collect({ source: { spell: "light" } }, result);
    expect(result).toEqual([
      { targetId: "light", expectedType: "spell", relationship: "grantSpell" },
    ]);
  });
  describe("given an array with a default value", () => {
    let result: EntryReference[];
    beforeEach(() => {
      const collect = collector(
        Type.Array(target, { default: [], examples: [["darkness"]] }),
      );
      result = [];
      collect(["light"], result);
    });
    it("extracts the reference from the actual item", () => {
      expect(result).toEqual([
        {
          targetId: "light",
          expectedType: "spell",
          relationship: "grantSpell",
        },
      ]);
    });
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
    ["string intersection", Type.String({ allOf: [target] })],
    [
      "union intersection",
      Type.Union([Type.Literal("a"), Type.Literal("b")], { allOf: [target] }),
    ],
    ["prefix items", Type.Array(Type.String(), { prefixItems: [target] })],
    [
      "object intersection",
      Type.Object({}, { allOf: [Type.Object({ spell: target })] }),
    ],
    ["contains", Type.Array(Type.String(), { contains: target })],
    [
      "additional items",
      Type.Array(Type.String(), { additionalItems: target }),
    ],
    [
      "unevaluated items",
      Type.Array(Type.String(), { unevaluatedItems: target }),
    ],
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
