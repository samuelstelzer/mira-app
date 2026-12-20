import Type from "typebox";
import { Value } from "typebox/value";

type ReferenceField =
  | {
      expectedType: "rule";
      relationship:
        "abilityScoreMaximum" | "hitPoints" | "armorClass" | "initiative";
    }
  | { expectedType: "spell"; relationship: "grantSpell" };

export type EntryReference = ReferenceField & { targetId: string };

export function reference(field: ReferenceField) {
  return Type.String({ minLength: 1, "x-mira-reference": field });
}

type Collect = (value: unknown, result: EntryReference[]) => void;

// Inspect the entire schema up front, even for empty arrays and absent fields.
export function collector(schema: Type.TSchema): Collect {
  if (Type.IsString(schema)) {
    const field = (schema as { "x-mira-reference"?: ReferenceField })[
      "x-mira-reference"
    ];
    return (value, result) => {
      if (field && typeof value === "string")
        result.push({ ...field, targetId: value });
    };
  }
  if (Type.IsNumber(schema) || Type.IsLiteral(schema)) return () => {};
  if (Type.IsUnion(schema) && schema.anyOf.every(Type.IsLiteral))
    return () => {};
  if (Type.IsUnion(schema) && schema.anyOf.every(Type.IsObject)) {
    const variants = schema.anyOf.map((child) => ({
      child,
      collect: collector(child),
    }));
    return (value, result) => {
      const matching = variants.filter(({ child }) =>
        Value.Check(child, value),
      );
      const [variant, duplicate] = matching;
      if (!variant || duplicate)
        throw new TypeError("Ambiguous schema for reference extraction");
      variant.collect(value, result);
    };
  }
  if (Type.IsArray(schema)) {
    const collect = collector(schema.items);
    return (value, result) => {
      if (Array.isArray(value)) for (const item of value) collect(item, result);
    };
  }
  if (Type.IsObject(schema)) {
    if (
      ("additionalProperties" in schema &&
        typeof schema.additionalProperties === "object") ||
      "patternProperties" in schema
    ) {
      throw new TypeError("Unsupported schema for reference extraction");
    }
    const fields = Object.entries(schema.properties).map(
      ([key, child]) => [key, collector(child)] as const,
    );
    return (value, result) => {
      if (!value || typeof value !== "object") return;
      for (const [key, collect] of fields)
        collect(Reflect.get(value, key), result);
    };
  }
  throw new TypeError("Unsupported schema for reference extraction");
}
