import Type from "typebox";
const text = Type.String({ pattern: "\\S" });
const category = Type.Union([Type.Literal("spell"), Type.Literal("class")]);
export const categories = Type.Array(
  Type.Object(
    { id: category, count: Type.Integer({ minimum: 0 }) },
    { additionalProperties: false },
  ),
);
export const entries = Type.Array(
  Type.Union([
    Type.Object(
      { id: text, de: text, en: Type.Union([text, Type.Null()]) },
      { additionalProperties: false },
    ),
    Type.Object(
      { id: text, de: Type.Null(), en: text },
      { additionalProperties: false },
    ),
  ]),
);
const optionalName = Type.Union([text, Type.Null()]);
const result = {
  id: text,
  category,
  exact: Type.Boolean(),
  edition: text,
  conceptId: optionalName,
  source: optionalName,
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
