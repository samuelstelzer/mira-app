import Type from "typebox";
import { Value } from "typebox/value";
import { collector, reference, type EntryReference } from "./references.ts";

function closedObject<P extends Type.TProperties>(properties: P) {
  return Type.Object(properties, { additionalProperties: false });
}

const nonEmptyString = Type.String({ minLength: 1 });
const CollectionManifestSchema = closedObject({
  namespace: nonEmptyString,
  version: Type.String({ pattern: "\\S" }),
  schemaVersion: Type.Number({
    minimum: 1,
    multipleOf: 1,
    maximum: 2_147_483_647,
  }),
});
export type CollectionManifest = Type.Static<typeof CollectionManifestSchema>;

export function isCollectionManifest(
  value: unknown,
): value is CollectionManifest {
  return Value.Check(CollectionManifestSchema, value);
}

const EntryMetadataSchema = closedObject({
  id: nonEmptyString,
  edition: Type.Optional(nonEmptyString),
});

const RuleEntrySchema = closedObject({
  ...EntryMetadataSchema.properties,
  type: Type.Literal("rule"),
  data: closedObject({
    mechanic: Type.Literal("abilityScoreMaximum"),
    default: Type.Number(),
  }),
});

const RuleSetEntrySchema = closedObject({
  ...EntryMetadataSchema.properties,
  edition: nonEmptyString,
  type: Type.Literal("rule-set"),
  data: closedObject({
    rules: closedObject({
      abilityScoreMaximum: reference({
        expectedType: "rule",
        relationship: "abilityScoreMaximum",
      }),
    }),
  }),
});

const SpellEntrySchema = closedObject({
  ...EntryMetadataSchema.properties,
  type: Type.Literal("spell"),
  data: closedObject({
    translations: closedObject({
      de: closedObject({
        name: nonEmptyString,
        description: Type.Optional(Type.String()),
      }),
      en: Type.Optional(
        closedObject({
          name: Type.Optional(nonEmptyString),
          description: Type.Optional(Type.String()),
        }),
      ),
    }),
  }),
});

export const SpellDataSchema = SpellEntrySchema.properties.data;

const SpellGrantSchema = closedObject({
  key: Type.String({ pattern: "^[a-z][a-zA-Z0-9]*$" }),
  spellId: reference({ expectedType: "spell", relationship: "grantSpell" }),
});

export const ItemDataSchema = closedObject({
  spells: Type.Refine(
    Type.Array(SpellGrantSchema),
    (grants) =>
      new Set(grants.map((grant) => grant.key)).size === grants.length,
  ),
});
const ItemEntrySchema = closedObject({
  ...EntryMetadataSchema.properties,
  type: Type.Literal("item"),
  data: ItemDataSchema,
});

const EntrySchema = Type.Union([
  RuleEntrySchema,
  RuleSetEntrySchema,
  SpellEntrySchema,
  ItemEntrySchema,
]);
export type Entry = Type.Static<typeof EntrySchema>;
export type EntryType = Entry["type"];

export function isEntry(value: unknown): value is Entry {
  return Value.Check(EntrySchema, value);
}

export type { EntryReference };
export type ItemData = Type.Static<typeof ItemDataSchema>;
const collectItem = collector(ItemDataSchema);
const collectors = new Map(
  EntrySchema.anyOf.map(
    (schema) => [schema.properties.type.const, collector(schema)] as const,
  ),
);

// PK2 excludes package metadata even when the caller passes a non-literal object.
type ReferenceSource = (Entry | ItemData) & {
  contentHash?: never;
  schemaVersion?: never;
};

/** Pass an entry checked by isEntry or standalone data checked against ItemDataSchema. */
export function extractReferences(value: ReferenceSource): EntryReference[] {
  const collect = "type" in value ? collectors.get(value.type) : collectItem;
  if (!collect) throw new TypeError("Unknown entry type");
  const result: EntryReference[] = [];
  collect(value, result);
  return result;
}
