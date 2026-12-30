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
  (Object.keys(abilities) as (keyof typeof abilities)[]).map((key) =>
    Type.Literal(key),
  ),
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

const character = closed({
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
  localName: Type.Optional(text),
  definitionId: text,
  origin: Type.Union([Type.Literal("compendium"), Type.Literal("homebrew")]),
  quantity: Type.Integer({ minimum: 1, maximum: 2147483647 }),
  basis: Type.Optional(Type.String({ pattern: "^[a-f0-9]{64}$" })),
  equipmentBasis: Type.Optional(Type.String({ pattern: "^[a-f0-9]{64}$" })),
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
const names = closed({
  de: closed({ name: text }),
  en: Type.Optional(closed({ name: text })),
});
const noSpells = Type.Array(text, { maxItems: 0 });
export const plainItemData = closed({
  spells: noSpells,
  translations: names,
  stackable: Type.Optional(Type.Boolean()),
});
const itemData = Type.Union([
  plainItemData,
  closed({
    spells: noSpells,
    translations: Type.Optional(names),
    armorClassBonus: number,
  }),
  closed({
    spells: noSpells,
    translations: Type.Optional(names),
    armorClass,
    armorClassBonus: Type.Optional(number),
  }),
  closed({
    spells: noSpells,
    translations: Type.Optional(names),
    speedBonusFeet: number,
  }),
]);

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
    data: closed({ hitDie: positive, translations: Type.Optional(names) }),
  }),
  closed({
    ...variant,
    type: Type.Literal("spell"),
    data: closed({
      rank: Type.Integer({ minimum: 0, maximum: 9 }),
      translations: names,
    }),
  }),
  closed({ ...variant, type: Type.Literal("background"), data: increase }),
  closed({ ...variant, type: Type.Literal("feat"), data: increase }),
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
const options = Type.Optional(
  Type.Array(
    closed({
      id: text,
      basis: Type.String({ pattern: "^[a-f0-9]{64}$" }),
      origin: Type.Union([
        Type.Literal("homebrew"),
        Type.Literal("compendium"),
      ]),
      edition: Type.Optional(text),
      translations: names,
    }),
  ),
);
export const overview = closed({
  stackOptions: options,
  copyOptions: options,
  character,
  items: Type.Array(item),
  definitions: Type.Array(definition, { minItems: 1 }),
});
export function validateOverview(value: unknown) {
  if (!Value.Check(overview, value))
    throw new Error("Ungültige Berechnungsgrundlagen");
  return value;
}

export function equipmentInputs({
  character,
  definitions,
}: Type.Static<typeof overview>) {
  const { baseAbilities, origin, levels } = character;
  const species = definitions.find((d) => d.type === "species");
  const rules = definitions
    .filter((d) => d.type === "rule")
    .map((d) => ({ id: d.id, ...d.data }));
  const abilityScoreMaximum = rules.find(
    (d) => d.mechanic === "abilityScoreMaximum",
  );
  const armorClass = rules.find((d) => d.mechanic === "armorClass");
  if (!species || !abilityScoreMaximum || !armorClass)
    throw new Error("Missing equipment rule");
  return {
    baseAbilities,
    creationRules: origin.creationRules,
    species: { id: species.id, speedFeet: species.data.speedFeet },
    background: {
      id: origin.background.backgroundId,
      ...origin.background.selections,
    },
    levels: levels.map(({ id, selections }) => {
      const feat = selections?.feat;
      return feat
        ? { id, feat: { id: feat.id, featId: feat.featId, ...feat.selections } }
        : { id };
    }),
    rules: { abilityScoreMaximum, armorClass },
    itemDefinitions: definitions
      .filter((d) => d.type === "item")
      .map((d) => ({ id: d.id, ...d.data })),
  };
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
