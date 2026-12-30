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
        subclass: Type.Optional(text),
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

const counterText = closed({ de: text, en: text });
const units = (minimum: number) =>
  Type.Integer({ minimum, maximum: 2147483647 });
const counter = closed({
  sourceId: text,
  key: text,
  source: counterText,
  name: counterText,
  description: counterText,
  unit: Type.Union([Type.Literal("points"), Type.Literal("uses")]),
  maximum: units(1),
  minimum: Type.Optional(units(0)),
  remaining: Type.Optional(units(0)),
  recovery: Type.Union([Type.Literal("long"), Type.Literal("shortOrLong")]),
  links: Type.Array(
    closed({
      key: text,
      name: counterText,
      cost: units(1),
      itemId: Type.Optional(uuid),
    }),
  ),
});
const character = closed({
  counters: Type.Optional(Type.Array(counter)),
  hitDiceRecovery: Type.Optional(Type.Literal("long")),
  hitDice: Type.Optional(
    Type.Array(
      closed({ classId: text, die: positive, remaining: nonnegative }),
    ),
  ),
  slotBalances: Type.Optional(
    Type.Array(
      closed({
        rank: Type.Integer({ minimum: 1, maximum: 9 }),
        remaining: nonnegative,
        pactSourceId: Type.Optional(text),
      }),
    ),
  ),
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
const itemSpells = Type.Array(
  closed({
    key: Type.String({ pattern: "^[a-z][a-zA-Z0-9]*$" }),
    spellId: text,
  }),
);
const itemData = Type.Union([
  closed({
    spells: itemSpells,
    armorClass,
    armorClassBonus: Type.Optional(number),
  }),
  closed({ spells: itemSpells, speedBonusFeet: number }),
]);
const names = closed({
  de: closed({ name: text }),
  en: Type.Optional(closed({ name: text })),
});
const slotTable = Type.Array(
  closed({
    levelFrom: positive,
    value: closed(
      Object.fromEntries(
        Array.from({ length: 9 }, (_, i) => [
          String(i + 1),
          Type.Optional(nonnegative),
        ]),
      ),
    ),
  }),
  { minItems: 1 },
);
const casting = closed({
  levelFrom: positive,
  key: Type.String({ pattern: "^[a-z][a-zA-Z0-9]*$" }),
  featureId: text,
  parameters: closed({
    ability,
    spellSlots: slotTable,
    casterLevelContribution: Type.Optional(
      closed({
        divisor: positive,
        rounding: Type.Union([Type.Literal("up"), Type.Literal("down")]),
      }),
    ),
  }),
});
const slotFeature = closed({
  mechanic: Type.Union([
    Type.Literal("spellcasting"),
    Type.Literal("pactMagic"),
  ]),
  recovery: Type.Union([Type.Literal("long"), Type.Literal("shortOrLong")]),
});
const definition = Type.Union([
  closed({ ...variant, type: Type.Literal("feature"), data: slotFeature }),
  closed({
    ...variant,
    type: Type.Literal("subclass"),
    data: closed({ classId: text, translations: names, casting }),
  }),
  closed({
    ...variant,
    type: Type.Literal("rule-set"),
    data: closed({
      rules: closed({
        abilityScoreMaximum: text,
        hitPoints: text,
        armorClass: text,
        initiative: text,
        multiclassSpellSlots: Type.Optional(text),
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
        mechanic: Type.Literal("multiclassSpellSlots"),
        progression: slotTable,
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
      casting: Type.Optional(casting),
      hitDie: positive,
      translations: Type.Optional(names),
    }),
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
export const overview = closed({
  character,
  items: Type.Array(item),
  definitions: Type.Array(definition, { minItems: 1 }),
});
export function validateOverview(value: unknown) {
  if (!Value.Check(overview, value))
    throw new Error("Ungültige Berechnungsgrundlagen");
  return value;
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
