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
export const unavailable = Type.Object(
  { code: Type.Literal("catalogue_unavailable") },
  { additionalProperties: false },
);
