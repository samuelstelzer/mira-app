import Type from "typebox";
const text = Type.String({ pattern: "\\S" });
const searchCategory = Type.Union([
  Type.Literal("spell"),
  Type.Literal("class"),
]);
const category = Type.Union([
  ...searchCategory.anyOf,
  Type.Literal("equipment"),
  Type.Literal("creature"),
]);
export const categories = Type.Array(
  Type.Object(
    { id: category, count: Type.Integer({ minimum: 0 }) },
    { additionalProperties: false },
  ),
);
const optionalName = Type.Union([text, Type.Null()]);
const variant = {
  edition: text,
  conceptId: optionalName,
  source: optionalName,
};
const choice = { id: text, category, ...variant };
export const entries = Type.Array(
  Type.Union([
    Type.Object(
      { ...choice, de: text, en: optionalName },
      { additionalProperties: false },
    ),
    Type.Object(
      { ...choice, de: Type.Null(), en: text },
      { additionalProperties: false },
    ),
  ]),
);
const result = {
  id: text,
  category: searchCategory,
  exact: Type.Boolean(),
  ...variant,
};
const recordedName = Type.Object(
  {
    name: text,
    language: Type.Union([Type.Literal("de"), Type.Literal("en")]),
    kind: Type.Union([Type.Literal("alternative"), Type.Literal("historical")]),
  },
  { additionalProperties: false },
);
export const matches = Type.Array(
  Type.Union([
    Type.Object(
      { ...result, de: text, en: optionalName, matched: recordedName },
      { additionalProperties: false },
    ),
    Type.Object(
      { ...result, de: Type.Null(), en: text, matched: recordedName },
      { additionalProperties: false },
    ),
    Type.Object(
      { ...result, de: text, en: optionalName, matched: Type.Literal("de") },
      { additionalProperties: false },
    ),
    Type.Object(
      { ...result, de: optionalName, en: text, matched: Type.Literal("en") },
      { additionalProperties: false },
    ),
    Type.Object(
      { ...result, de: text, en: text, matched: Type.Literal("both") },
      { additionalProperties: false },
    ),
  ]),
);
export const invalidQuery = Type.Object(
  { code: Type.Literal("invalid_query") },
  { additionalProperties: false },
);
export const unavailable = Type.Object(
  { code: Type.Literal("catalogue_unavailable") },
  { additionalProperties: false },
);

function closed<P extends Type.TProperties>(properties: P) {
  return Type.Object(properties, { additionalProperties: false });
}
const positive = Type.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER });
const location = closed({
  page: Type.Optional(positive),
  section: Type.Optional(text),
  url: Type.Optional(text),
});
const title = closed({ name: text, abbreviation: text });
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

const noticeText = Type.Array(closed({ text, url: Type.Optional(text) }), {
  minItems: 1,
});
const source = closed({
  notice: Type.Optional(
    closed({
      rightsHolder: text,
      license: text,
      allowCollapse: Type.Optional(Type.Boolean()),
      de: noticeText,
      en: noticeText,
    }),
  ),
  notes: Type.Optional(
    Type.Array(
      closed({
        kind: Type.Union([
          Type.Literal("clarification"),
          Type.Literal("summary"),
          Type.Literal("conclusion"),
        ]),
        credit: text,
        de: text,
        en: text,
      }),
    ),
  ),
  publication: closed({
    year: positive,
    revision: Type.Optional(text),
    translations: Type.Object(
      { de: Type.Optional(title), en: Type.Optional(title) },
      { additionalProperties: false, minProperties: 1 },
    ),
  }),
  locations: closed({
    de: Type.Optional(location),
    en: Type.Optional(location),
  }),
});
const propertyGap = closed({
  status: Type.Union([...gap, Type.Literal("absent"), Type.Literal("varies")]),
});
const form = closed({
  name: closed({ de: text, en: text }),
  weightKg: Type.Union([
    closed({
      value: Type.Number({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }),
    }),
    propertyGap,
  ]),
  costGoldPieces: Type.Union([
    closed({
      value: Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }),
    }),
    propertyGap,
  ]),
});
const signedValue = Type.Integer({
  minimum: Number.MIN_SAFE_INTEGER,
  maximum: Number.MAX_SAFE_INTEGER,
});
const countValue = Type.Integer({
  minimum: 1,
  maximum: Number.MAX_SAFE_INTEGER,
});
const signedField = Type.Union([closed({ value: signedValue }), propertyGap]);
const creatureProfile = closed({
  hitPoints: closed({
    fixed: Type.Union([
      closed({
        value: Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }),
      }),
      propertyGap,
    ]),
    roll: Type.Union([
      closed({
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
  initiative: closed({ fixed: signedField, modifier: signedField }),
});
const readingLocation = closed({ section: text, page: positive });
const readingFields = {
  id: text,
  edition: text,
  de: text,
  en: text,
  description: closed({ de: text, en: text }),
  sources: Type.Array(
    closed({
      publication: source.properties.publication,
      locations: closed({ de: readingLocation, en: readingLocation }),
    }),
    { minItems: 1, maxItems: 1 },
  ),
};
export const publishedRule = Type.Union([
  closed({
    ...readingFields,
    category: Type.Literal("creature"),
    profile: Type.Optional(creatureProfile),
  }),
  closed({
    ...readingFields,
    category: Type.Literal("equipment"),
    forms: Type.Optional(Type.Array(form, { minItems: 1 })),
  }),
  closed({
    related: Type.Optional(
      Type.Array(
        closed({
          id: text,
          edition: text,
          de: optionalName,
          en: optionalName,
          source: optionalName,
        }),
      ),
    ),
    editorialCredit: Type.Optional(text),
    id: text,
    edition: text,
    category: searchCategory,
    de: optionalName,
    en: optionalName,
    rank: Type.Optional(Type.Integer({ minimum: 0, maximum: 9 })),
    hitDie: Type.Optional(positive),
    components: Type.Optional(spellComponents),
    description: Type.Optional(
      closed({ de: Type.Optional(text), en: Type.Optional(text) }),
    ),
    sources: Type.Array(source),
  }),
]);
export const ruleUnavailable = closed({
  code: Type.Literal("rule_unavailable"),
});
export const invalidRule = closed({ code: Type.Literal("invalid_rule") });
