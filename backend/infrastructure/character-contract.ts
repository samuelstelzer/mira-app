import Type from "typebox";
import { Value } from "typebox/value";

function closed<P extends Type.TProperties>(properties: P) {
  return Type.Object(properties, { additionalProperties: false });
}
const text = Type.String({ minLength: 1 });
const uuid = Type.String({
  pattern: "^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$",
});
function integer(minimum = Number.MIN_SAFE_INTEGER) {
  return Type.Integer({
    minimum,
    maximum: Number.MAX_SAFE_INTEGER,
  });
}
const number = integer();
const positive = integer(1);
const nonnegative = integer(0);
const abilities = {
  strength: positive,
  dexterity: positive,
  constitution: positive,
  intelligence: positive,
  wisdom: positive,
  charisma: positive,
};
const ability = Type.Union(
  Object.keys(abilities).map((key) => Type.Literal(key)),
);
const selections = closed({
  abilityScoreIncrease: Type.Object(
    {
      strength: Type.Optional(positive),
      dexterity: Type.Optional(positive),
      constitution: Type.Optional(positive),
      intelligence: Type.Optional(positive),
      wisdom: Type.Optional(positive),
      charisma: Type.Optional(positive),
    },
    { additionalProperties: false, minProperties: 1 },
  ),
});
const level = {
  id: uuid,
  classId: text,
  selections: Type.Optional(
    Type.Object(
      {
        feat: Type.Optional(closed({ id: uuid, featId: text, selections })),
        spells: Type.Optional(
          Type.Array(
            closed({
              grantKey: Type.String({ pattern: "^[a-z][a-zA-Z0-9]*$" }),
              spellId: text,
              prepared: Type.Boolean(),
            }),
            { minItems: 1 },
          ),
        ),
      },
      { additionalProperties: false, minProperties: 1 },
    ),
  ),
};
const first = closed(level);
const subsequent = closed({
  ...level,
  hitPointRoll: positive,
  hitPointRollAdjustment: nonnegative,
});

const grantKey = Type.String({ pattern: "^[a-z][a-zA-Z0-9]*$" });
const favorite = closed({
  spellId: text,
  source: Type.Union([
    closed({ type: Type.Literal("class"), classId: text, grantKey }),
    closed({ type: Type.Literal("feat"), acquisitionId: uuid, grantKey }),
  ]),
});
const character = closed({
  favoriteSpells: Type.Optional(Type.Array(favorite)),
  name: text,
  portraitId: Type.Optional(uuid),
  illustrationId: Type.Optional(uuid),
  baseAbilities: closed(abilities),
  origin: closed({
    creationRules: Type.Literal("2024"),
    species: closed({ speciesId: text }),
    background: closed({ backgroundId: text, selections }),
  }),
  // Type.Array infers only items. The first entry has its own shape.
  levels: Type.Unsafe<
    [Type.Static<typeof first>, ...Type.Static<typeof subsequent>[]]
  >(Type.Array(subsequent, { prefixItems: [first], minItems: 1 })),
});
export function parseCharacter(value: unknown) {
  if (!Value.Check(character, value))
    throw new Error("Ungültiges Charakterdokument");
  return value;
}

const item = closed({
  id: uuid,
  definitionId: text,
  origin: Type.Union([Type.Literal("compendium"), Type.Literal("homebrew")]),
  quantity: Type.Literal(1),
  equipped: Type.Boolean(),
  attuned: Type.Boolean(),
});
const armorClass = closed({
  base: number,
  modifiers: Type.Array(closed({ ability, maximum: Type.Optional(number) })),
});
const increase = closed({
  abilityScoreIncrease: Type.Array(positive, { minItems: 1 }),
});
const published = { id: text, origin: Type.Literal("compendium") };
const variant = { ...published, edition: text };
const itemData = Type.Union([
  closed({
    spells: Type.Array(text, { maxItems: 0 }),
    armorClass,
    armorClassBonus: Type.Optional(number),
  }),
  closed({ spells: Type.Array(text, { maxItems: 0 }), speedBonusFeet: number }),
]);
const names = closed({
  de: closed({ name: text }),
  en: Type.Optional(closed({ name: text })),
});
const location = closed({
  page: Type.Optional(positive),
  section: Type.Optional(text),
  url: Type.Optional(text),
});
const claimText = Type.String({ pattern: "\\S" });
const editorialText = closed({ de: claimText, en: Type.Optional(claimText) });
const materialEvidence = closed({
  kind: Type.Union([Type.Literal("original"), Type.Literal("correction")]),
  wordingEn: claimText,
  publishedTranslationDe: Type.Optional(claimText),
  clarificationEn: Type.Optional(claimText),
  editorialTranslationDe: Type.Optional(claimText),
  summary: Type.Optional(editorialText),
  conclusion: Type.Optional(editorialText),
});
const citation = closed({
  material: Type.Optional(materialEvidence),
  publicationId: text,
  translations: Type.Optional(
    closed({ de: Type.Optional(location), en: Type.Optional(location) }),
  ),
});
const title = closed({
  name: text,
  abbreviation: text,
  revision: Type.Optional(claimText),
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
const withoutValue = closed({
  status: Type.Union([Type.Literal("notRequired"), ...gap]),
});
const componentText = closed({ de: text, en: Type.Optional(text) });
const spellComponents = closed({
  verbal: requirement,
  somatic: requirement,
  material: Type.Union([
    withoutValue,
    closed({
      status: Type.Literal("required"),
      name: componentText,
      minimumValue: Type.Union([
        withoutValue,
        closed({ goldPieces: positive }),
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
const propertyLabel = closed({
  de: visibleText,
  en: Type.Optional(visibleText),
});
const propertyText = Type.Union([propertyLabel, Type.Literal("none"), ...gap]);
const flag = Type.Union([Type.Boolean(), ...gap]);
const spellProperties = closed({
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
    closed({
      caption: propertyLabel,
      labelHeading: propertyLabel,
      valueHeading: propertyLabel,
      rows: Type.Array(closed({ label: propertyLabel, value: propertyLabel }), {
        minItems: 1,
      }),
    }),
  ),
});

const slotCapacity = closed({
  "1": Type.Optional(nonnegative),
  "2": Type.Optional(nonnegative),
  "3": Type.Optional(nonnegative),
  "4": Type.Optional(nonnegative),
  "5": Type.Optional(nonnegative),
  "6": Type.Optional(nonnegative),
  "7": Type.Optional(nonnegative),
  "8": Type.Optional(nonnegative),
  "9": Type.Optional(nonnegative),
});
function increasing(rows: { levelFrom: number }[]) {
  return rows.every((row, i) => row.levelFrom > (rows[i - 1]?.levelFrom ?? 0));
}
const classCasting = closed({
  ability: ability,
  spellSlots: Type.Refine(
    Type.Array(closed({ levelFrom: positive, value: slotCapacity }), {
      minItems: 1,
    }),
    increasing,
  ),
});
const featGrant = closed({
  key: Type.String({ pattern: "^[a-z][a-zA-Z0-9]*$" }),
  spellId: text,
  ability: ability,
  levelFrom: positive,
  rankMaximum: Type.Integer({ minimum: 1, maximum: 9 }),
  usesPerLongRest: Type.Literal(1),
  slotAlternative: Type.Optional(Type.Literal(true)),
});
const definition = Type.Union([
  closed({
    ...variant,
    type: Type.Literal("rule-set"),
    data: closed({
      rules: closed({
        abilityScoreMaximum: text,
        hitPoints: text,
        armorClass: text,
        initiative: text,
        proficiency: Type.Optional(text),
      }),
    }),
  }),
  closed({
    ...published,
    type: Type.Literal("rule"),
    data: Type.Union([
      closed({
        mechanic: Type.Literal("abilityScoreMaximum"),
        default: positive,
      }),
      closed({
        mechanic: Type.Literal("hitPoints"),
        ability,
        firstLevel: Type.Literal("hitDieMaximum"),
        gainMinimum: positive,
      }),
      closed({ mechanic: Type.Literal("armorClass"), unarmored: armorClass }),
      closed({ mechanic: Type.Literal("initiative"), ability }),
      closed({
        mechanic: Type.Literal("proficiency"),
        progression: Type.Refine(
          Type.Array(closed({ levelFrom: positive, value: positive }), {
            minItems: 1,
          }),
          (rows) => rows[0]?.levelFrom === 1 && increasing(rows),
        ),
      }),
    ]),
  }),
  closed({
    ...variant,
    type: Type.Literal("species"),
    data: closed({ speedFeet: nonnegative }),
  }),
  closed({
    ...variant,
    type: Type.Literal("class"),
    data: closed({
      hitDie: positive,
      translations: Type.Optional(names),
      spellcasting: Type.Optional(classCasting),
    }),
  }),
  closed({
    ...variant,
    type: Type.Literal("spell"),
    data: closed({
      rankDice: Type.Optional(
        closed({
          base: Type.Integer({
            minimum: 1,
            maximum: Math.floor(Number.MAX_SAFE_INTEGER / 9),
          }),
          perRank: Type.Integer({
            minimum: 1,
            maximum: Math.floor(Number.MAX_SAFE_INTEGER / 9),
          }),
          sides: integer(2),
          bonus: number,
        }),
      ),
      statistic: Type.Optional(
        Type.Union([Type.Literal("attack"), Type.Literal("save")]),
      ),
      rank: Type.Optional(Type.Integer({ minimum: 0, maximum: 9 })),
      school: Type.Optional(closed({ de: text, en: Type.Optional(text) })),
      sources: Type.Optional(Type.Array(citation)),
      components: Type.Optional(spellComponents),
      properties: Type.Optional(spellProperties),
      translations: names,
    }),
  }),
  closed({
    ...published,
    edition: Type.Optional(text),
    type: Type.Literal("publication"),
    data: closed({
      year: positive,
      translations: Type.Object(
        { de: Type.Optional(title), en: Type.Optional(title) },
        { minProperties: 1, additionalProperties: false },
      ),
    }),
  }),
  closed({ ...variant, type: Type.Literal("background"), data: increase }),
  closed({
    ...variant,
    type: Type.Literal("feat"),
    data: closed({
      ...increase.properties,
      translations: Type.Optional(
        closed({
          de: closed({ name: claimText }),
          en: Type.Optional(closed({ name: claimText })),
        }),
      ),
      spellGrant: Type.Optional(featGrant),
    }),
  }),
  closed({
    ...variant,
    type: Type.Literal("item"),
    data: itemData,
  }),
  closed({
    id: uuid,
    origin: Type.Literal("homebrew"),
    type: Type.Literal("item"),
    data: itemData,
  }),
]);
export const overview = closed({
  character,
  items: Type.Array(item),
  definitions: Type.Array(definition, { minItems: 1 }),
});
export function validateOverview(value: unknown) {
  if (!Value.Check(overview, value))
    throw new Error("Ungültige Berechnungsgrundlagen");
}

function failure(code: string) {
  return closed({ code: Type.Literal(code) });
}
export const responses = {
  200: overview,
  404: failure("character_missing"),
  500: failure("character_invalid"),
  503: failure("source_unavailable"),
};
