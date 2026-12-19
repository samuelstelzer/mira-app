import Type from "typebox";
import { Value } from "typebox/value";
import {
  ItemDataSchema,
  SpellDataSchema,
  extractReferences,
} from "@mira/compendium-schema";

const uuid = Type.String({
  pattern: "^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$",
});
const closed = { additionalProperties: false };
const HomebrewMetadataSchema = Type.Object(
  {
    id: uuid,
    contextId: uuid,
    revision: Type.Number({ minimum: 1, multipleOf: 1 }),
    source: Type.Optional(
      Type.Object(
        {
          sourceDefinitionId: Type.String({ minLength: 1 }),
          contentHash: Type.String({ pattern: "^[0-9a-f]{64}$" }),
        },
        closed,
      ),
    ),
  },
  closed,
);
const HomebrewItemSchema = Type.Object(
  {
    ...HomebrewMetadataSchema.properties,
    type: Type.Literal("item"),
    data: ItemDataSchema,
  },
  closed,
);
const HomebrewSpellSchema = Type.Object(
  {
    ...HomebrewMetadataSchema.properties,
    type: Type.Literal("spell"),
    data: SpellDataSchema,
  },
  closed,
);

export function parseHomebrew(value: unknown) {
  if (Value.Check(HomebrewSpellSchema, value))
    return { ...value, references: [] };
  if (!Value.Check(HomebrewItemSchema, value))
    throw new Error("Ungültige eigene Definition");
  // Mehrere Gewährungen desselben Zaubers teilen sich eine Pflichtbeziehung.
  const references = new Map(
    extractReferences(value.data).map((ref) => [ref.targetId, ref]),
  );
  return { ...value, references: [...references.values()] };
}
