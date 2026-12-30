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
// multipleOf uses a tolerance. Keep casting inputs exact across package and HTTP boundaries.
function safeCount(minimum: number, maximum = Number.MAX_SAFE_INTEGER) {
  return Type.Refine(Type.Number({ minimum, maximum }), Number.isSafeInteger);
}
const threshold = safeCount(1);
function increasing(rows: { levelFrom: number }[]) {
  return rows.every((row, i) => row.levelFrom > (rows[i - 1]?.levelFrom ?? 0));
}
const maximumSlots = safeCount(0);
const slotCapacity = closedObject({
  "1": Type.Optional(maximumSlots),
  "2": Type.Optional(maximumSlots),
  "3": Type.Optional(maximumSlots),
  "4": Type.Optional(maximumSlots),
  "5": Type.Optional(maximumSlots),
  "6": Type.Optional(maximumSlots),
  "7": Type.Optional(maximumSlots),
  "8": Type.Optional(maximumSlots),
  "9": Type.Optional(maximumSlots),
});
const classCasting = closedObject({
  ability: ability,
  spellSlots: Type.Refine(
    Type.Array(closedObject({ levelFrom: threshold, value: slotCapacity }), {
      minItems: 1,
    }),
    increasing,
  ),
});
const featGrant = closedObject({
  key: Type.String({ pattern: "^[a-z][a-zA-Z0-9]*$" }),
  spellId: reference({ expectedType: "spell", relationship: "grantSpell" }),
  ability: ability,
  levelFrom: threshold,
  rankMaximum: safeCount(1, 9),
  usesPerLongRest: Type.Literal(1),
  slotAlternative: Type.Optional(Type.Literal(true)),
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
    closedObject({
      mechanic: Type.Literal("proficiency"),
      progression: Type.Refine(
        Type.Array(closedObject({ levelFrom: threshold, value: threshold }), {
          minItems: 1,
        }),
        (rows) => rows[0]?.levelFrom === 1 && increasing(rows),
      ),
    }),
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
        proficiency: Type.Optional(
          reference({ expectedType: "rule", relationship: "proficiency" }),
        ),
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
      ({ hitPoints, armorClass, initiative, proficiency }) => {
        // Minimal packages contain only the ability maximum rule. The overview requires all three additional rules together.
        const count = [hitPoints, armorClass, initiative].filter(
          Boolean,
        ).length;
        return (!proficiency && count === 0) || count === 3;
      },
    ),
  }),
});

const claimText = Type.String({ pattern: "\\S" });
const publicationTitle = closedObject({
  name: nonEmptyString,
  abbreviation: nonEmptyString,
  revision: Type.Optional(claimText),
});
const PublicationEntrySchema = closedObject({
  ...EntryMetadataSchema.properties,
  type: Type.Literal("publication"),
  data: closedObject({
    year: positive,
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
const editorialText = closedObject({
  de: claimText,
  en: Type.Optional(claimText),
});
const materialEvidence = closedObject({
  kind: Type.Union([Type.Literal("original"), Type.Literal("correction")]),
  wordingEn: claimText,
  publishedTranslationDe: Type.Optional(claimText),
  clarificationEn: Type.Optional(claimText),
  editorialTranslationDe: Type.Optional(claimText),
  summary: Type.Optional(editorialText),
  conclusion: Type.Optional(editorialText),
});
const citation = closedObject({
  material: Type.Optional(materialEvidence),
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

const visibleText = Type.String({ pattern: "\\S" });
const propertyLabel = closedObject({
  de: visibleText,
  en: Type.Optional(visibleText),
});
const propertyText = Type.Union([propertyLabel, Type.Literal("none"), ...gap]);
const flag = Type.Union([Type.Literal(true), Type.Literal(false), ...gap]);
const spellProperties = closedObject({
  castingTime: propertyText,
  range: propertyText,
  area: propertyText,
  duration: propertyText,
  concentration: flag,
  ritual: flag,
  restrictions: propertyText,
  description: propertyText,
  conditions: propertyText,
  attackType: propertyText,
  damageTypes: propertyText,
  healing: propertyText,
  formula: propertyText,
  scaling: propertyText,
  table: Type.Optional(
    closedObject({
      caption: propertyLabel,
      labelHeading: propertyLabel,
      valueHeading: propertyLabel,
      rows: Type.Array(
        closedObject({ label: propertyLabel, value: propertyLabel }),
        { minItems: 1 },
      ),
    }),
  ),
});

const SpellEntrySchema = closedObject({
  ...EntryMetadataSchema.properties,
  type: Type.Literal("spell"),
  data: closedObject({
    rankDice: Type.Optional(
      closedObject({
        base: safeCount(1, Math.floor(Number.MAX_SAFE_INTEGER / 9)),
        perRank: safeCount(1, Math.floor(Number.MAX_SAFE_INTEGER / 9)),
        sides: safeCount(2),
        bonus: safeCount(Number.MIN_SAFE_INTEGER),
      }),
    ),
    statistic: Type.Optional(
      Type.Union([Type.Literal("attack"), Type.Literal("save")]),
    ),
    rank: Type.Optional(safeCount(0, 9)),
    school: Type.Optional(
      closedObject({ de: nonEmptyString, en: Type.Optional(nonEmptyString) }),
    ),
    sources: Type.Optional(Type.Array(citation)),
    components: Type.Optional(spellComponents),
    properties: Type.Optional(spellProperties),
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
  armorClass: Type.Optional(armorClass),
  armorClassBonus: Type.Optional(integer),
  speedBonusFeet: Type.Optional(integer),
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

function characterEntry<const T extends string, P extends Type.TProperties>(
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
  characterEntry("species", {
    speedFeet: Type.Number({ minimum: 0, multipleOf: 1 }),
  }),
  characterEntry("class", {
    hitDie: positive,
    spellcasting: Type.Optional(classCasting),
    translations: Type.Optional(
      closedObject({
        de: closedObject({ name: nonEmptyString }),
        en: Type.Optional(closedObject({ name: nonEmptyString })),
      }),
    ),
  }),
  characterEntry("background", { abilityScoreIncrease }),
  characterEntry("feat", {
    abilityScoreIncrease,
    translations: Type.Optional(
      closedObject({
        de: closedObject({ name: claimText }),
        en: Type.Optional(closedObject({ name: claimText })),
      }),
    ),
    spellGrant: Type.Optional(featGrant),
  }),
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
