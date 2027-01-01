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

const ability = Type.Union([
  Type.Literal("strength"),
  Type.Literal("dexterity"),
  Type.Literal("constitution"),
  Type.Literal("intelligence"),
  Type.Literal("wisdom"),
  Type.Literal("charisma"),
]);
const integer = Type.Number({ multipleOf: 1 });
const positive = Type.Number({ multipleOf: 1, minimum: 1 });
const armorClass = closedObject({
  base: integer,
  modifiers: Type.Array(
    closedObject({ ability, maximum: Type.Optional(integer) }),
  ),
});
const RuleEntrySchema = closedObject({
  ...EntryMetadataSchema.properties,
  type: Type.Literal("rule"),
  data: Type.Union([
    closedObject({
      mechanic: Type.Literal("abilityScoreMaximum"),
      default: Type.Number(),
    }),
    closedObject({
      mechanic: Type.Literal("hitPoints"),
      ability,
      firstLevel: Type.Literal("hitDieMaximum"),
      gainMinimum: positive,
    }),
    closedObject({
      mechanic: Type.Literal("armorClass"),
      unarmored: armorClass,
    }),
    closedObject({ mechanic: Type.Literal("initiative"), ability }),
  ]),
});

const RuleSetEntrySchema = closedObject({
  ...EntryMetadataSchema.properties,
  edition: nonEmptyString,
  type: Type.Literal("rule-set"),
  data: closedObject({
    rules: Type.Refine(
      closedObject({
        abilityScoreMaximum: reference({
          expectedType: "rule",
          relationship: "abilityScoreMaximum",
        }),
        hitPoints: Type.Optional(
          reference({ expectedType: "rule", relationship: "hitPoints" }),
        ),
        armorClass: Type.Optional(
          reference({ expectedType: "rule", relationship: "armorClass" }),
        ),
        initiative: Type.Optional(
          reference({ expectedType: "rule", relationship: "initiative" }),
        ),
      }),
      ({ hitPoints, armorClass, initiative }) => {
        // Minimal packages contain only the ability maximum rule. The overview requires all three additional rules together.
        const count = [hitPoints, armorClass, initiative].filter(
          Boolean,
        ).length;
        return count === 0 || count === 3;
      },
    ),
  }),
});

const publicationTitle = closedObject({
  name: nonEmptyString,
  abbreviation: nonEmptyString,
});
const PublicationEntrySchema = closedObject({
  ...EntryMetadataSchema.properties,
  type: Type.Literal("publication"),
  data: closedObject({
    year: positive,
    revision: Type.Optional(Type.String({ pattern: "\\S" })),
    translations: Type.Refine(
      closedObject({
        de: Type.Optional(publicationTitle),
        en: Type.Optional(publicationTitle),
      }),
      ({ de, en }) => Boolean(de || en),
    ),
  }),
});
const location = closedObject({
  page: Type.Optional(positive),
  section: Type.Optional(nonEmptyString),
  url: Type.Optional(nonEmptyString),
});
const recordedName = closedObject({
  name: Type.String({ pattern: "\\S" }),
  language: Type.Union([Type.Literal("de"), Type.Literal("en")]),
  kind: Type.Union([Type.Literal("alternative"), Type.Literal("historical")]),
  access: Type.Union([Type.Literal("public"), Type.Literal("restricted")]),
});
const noteText = Type.String({ pattern: "\\S" });
const noticeText = Type.Array(
  closedObject({ text: noteText, url: Type.Optional(noteText) }),
  { minItems: 1 },
);
const citation = closedObject({
  notice: Type.Optional(
    closedObject({
      rightsHolder: noteText,
      license: noteText,
      allowCollapse: Type.Optional(Type.Boolean()),
      de: noticeText,
      en: noticeText,
    }),
  ),
  notes: Type.Optional(
    Type.Array(
      closedObject({
        kind: Type.Union([
          Type.Literal("clarification"),
          Type.Literal("summary"),
          Type.Literal("conclusion"),
        ]),
        credit: noteText,
        de: noteText,
        en: noteText,
      }),
    ),
  ),
  recordedNames: Type.Optional(Type.Array(recordedName)),
  publicationId: reference({
    expectedType: "publication",
    relationship: "citation",
  }),
  translations: Type.Optional(
    closedObject({
      de: Type.Optional(location),
      en: Type.Optional(location),
    }),
  ),
});

const gap = [
  Type.Literal("unknown"),
  Type.Literal("disputed"),
  Type.Literal("restricted"),
];
const requirement = Type.Union([
  Type.Literal("required"),
  Type.Literal("notRequired"),
  ...gap,
]);
const withoutValue = closedObject({
  status: Type.Union([Type.Literal("notRequired"), ...gap]),
});
const componentText = closedObject({
  de: nonEmptyString,
  en: Type.Optional(nonEmptyString),
});
const spellComponents = closedObject({
  verbal: requirement,
  somatic: requirement,
  material: Type.Union([
    withoutValue,
    closedObject({
      status: Type.Literal("required"),
      name: componentText,
      minimumValue: Type.Union([
        withoutValue,
        closedObject({
          goldPieces: Type.Number({
            minimum: 1,
            multipleOf: 1,
            maximum: Number.MAX_SAFE_INTEGER,
          }),
        }),
      ]),
      consumption: Type.Union([
        Type.Literal("consumed"),
        Type.Literal("retained"),
        ...gap,
      ]),
    }),
  ]),
  displayWording: Type.Optional(componentText),
});

const spellTranslation = closedObject({
  name: Type.Optional(Type.String({ pattern: "\\S" })),
  description: Type.Optional(Type.String()),
});
const SpellEntrySchema = closedObject({
  ...EntryMetadataSchema.properties,
  type: Type.Literal("spell"),
  data: closedObject({
    components: Type.Optional(spellComponents),
    reviewedTranslation: Type.Optional(
      closedObject({
        text: Type.String({ pattern: "\\S" }),
        credit: Type.String({ pattern: "\\S" }),
      }),
    ),
    conceptId: Type.Optional(Type.String({ pattern: "\\S" })),
    rank: Type.Optional(Type.Number({ minimum: 0, maximum: 9, multipleOf: 1 })),
    sources: Type.Optional(Type.Array(citation)),
    translations: Type.Refine(
      closedObject({
        de: Type.Optional(spellTranslation),
        en: Type.Optional(spellTranslation),
      }),
      ({ de, en }) => Boolean(de?.name || en?.name),
    ),
  }),
});

export const SpellDataSchema = SpellEntrySchema.properties.data;

const SpellGrantSchema = closedObject({
  key: Type.String({ pattern: "^[a-z][a-zA-Z0-9]*$" }),
  spellId: reference({ expectedType: "spell", relationship: "grantSpell" }),
});

export const ItemDataSchema = closedObject({
  armorClass: Type.Optional(armorClass),
  armorClassBonus: Type.Optional(integer),
  speedBonusFeet: Type.Optional(integer),
  constitutionBonus: Type.Optional(positive),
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

const propertyGap = closedObject({
  status: Type.Union([...gap, Type.Literal("absent"), Type.Literal("varies")]),
});
const signedValue = Type.Number({
  multipleOf: 1,
  minimum: Number.MIN_SAFE_INTEGER,
  maximum: Number.MAX_SAFE_INTEGER,
});
const countValue = Type.Number({
  multipleOf: 1,
  minimum: 1,
  maximum: Number.MAX_SAFE_INTEGER,
});
const signedField = Type.Union([
  closedObject({ value: signedValue }),
  propertyGap,
]);
const creatureProfile = closedObject({
  hitPoints: closedObject({
    fixed: Type.Union([
      closedObject({
        value: Type.Number({
          multipleOf: 1,
          minimum: 0,
          maximum: Number.MAX_SAFE_INTEGER,
        }),
      }),
      propertyGap,
    ]),
    roll: Type.Union([
      closedObject({
        count: countValue,
        faces: Type.Union([
          Type.Literal(4),
          Type.Literal(6),
          Type.Literal(8),
          Type.Literal(10),
          Type.Literal(12),
          Type.Literal(20),
          Type.Literal(100),
        ]),
        modifier: signedValue,
      }),
      propertyGap,
    ]),
  }),
  initiative: closedObject({ fixed: signedField, modifier: signedField }),
});
const readingLocation = closedObject({ section: noteText, page: positive });
const readingTranslation = closedObject({
  name: noteText,
  description: noteText,
});
const readingEvidence = {
  sources: Type.Array(
    closedObject({
      publicationId: reference({
        expectedType: "publication",
        relationship: "citation",
      }),
      translations: closedObject({ de: readingLocation, en: readingLocation }),
    }),
    { minItems: 1, maxItems: 1 },
  ),
  translations: closedObject({
    de: readingTranslation,
    en: readingTranslation,
  }),
};
const form = closedObject({
  name: closedObject({ de: noteText, en: noteText }),
  weightKg: Type.Union([
    closedObject({
      value: Type.Number({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }),
    }),
    propertyGap,
  ]),
  costGoldPieces: Type.Union([
    closedObject({
      value: Type.Number({
        minimum: 0,
        maximum: Number.MAX_SAFE_INTEGER,
        multipleOf: 1,
      }),
    }),
    propertyGap,
  ]),
});
const forms = Type.Refine(Type.Array(form, { minItems: 1 }), (rows) =>
  (["de", "en"] as const).every(
    (lang) =>
      new Set(rows.map((row) => row.name[lang].trim())).size === rows.length,
  ),
);

function editionEntry<const T extends string, P extends Type.TProperties>(
  type: T,
  properties: P,
) {
  return closedObject({
    ...EntryMetadataSchema.properties,
    edition: nonEmptyString,
    type: Type.Literal(type),
    data: closedObject(properties),
  });
}
const abilityScoreIncrease = Type.Array(positive, { minItems: 1 });
const EntrySchema = Type.Union([
  editionEntry("creature", {
    ...readingEvidence,
    profile: Type.Optional(creatureProfile),
  }),
  editionEntry("equipment", {
    ...readingEvidence,
    forms: Type.Optional(forms),
  }),
  editionEntry("species", {
    speedFeet: Type.Number({ minimum: 0, multipleOf: 1 }),
  }),
  editionEntry("class", {
    hitDie: positive,
    translations: Type.Optional(
      closedObject({
        de: closedObject({ name: nonEmptyString }),
        en: Type.Optional(closedObject({ name: nonEmptyString })),
      }),
    ),
  }),
  editionEntry("background", { abilityScoreIncrease }),
  editionEntry("feat", { abilityScoreIncrease }),
  RuleEntrySchema,
  RuleSetEntrySchema,
  PublicationEntrySchema,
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

// The entry contract excludes package metadata even when the caller passes a non-literal object.
type ReferenceSource = (Entry | ItemData) & {
  contentHash?: never;
  schemaVersion?: never;
};

/**
 * Pass an entry checked by isEntry, standalone data checked against ItemDataSchema,
 * or a validated Homebrew item or spell using the corresponding shared data schema.
 * Homebrew template provenance is outside the entry's required references.
 */
export function extractReferences(value: ReferenceSource): EntryReference[] {
  const collect = "type" in value ? collectors.get(value.type) : collectItem;
  if (!collect) throw new TypeError("Unknown entry type");
  const result: EntryReference[] = [];
  collect(value, result);
  return result;
}
