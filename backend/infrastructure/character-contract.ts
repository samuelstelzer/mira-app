import {
  rangerSpecialization,
  assessLevelIncrease,
  assessOrigin,
  gainLevel,
  partialHitPoints,
  summarizeLevels,
  standardClasses,
  checkTraining,
  editTraining,
  type TrainingEdit,
  type Training,
  type LevelEntry,
  partialTotals,
  calculateCharacter,
  calculatePartialCharacter,
} from "@mira/character-mechanics";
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
const ability = Type.Union([
  Type.Literal("strength"),
  Type.Literal("dexterity"),
  Type.Literal("constitution"),
  Type.Literal("intelligence"),
  Type.Literal("wisdom"),
  Type.Literal("charisma"),
]);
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
const technique = Type.Optional(
  Type.Union([Type.Literal("trail"), Type.Literal("watch")]),
);
const subclass = Type.Optional(
  Type.Union([
    Type.Literal("warden"),
    Type.Literal("mirror"),
    Type.Literal("scout"),
  ]),
);
const reaction = Type.Union([Type.Literal("ward"), Type.Literal("reflect")]);
const level = {
  subclass: Type.Optional(
    closed({ selections: closed({ technique: reaction }) }),
  ),
  id: uuid,
  classId: text,
  selections: Type.Optional(
    Type.Object(
      {
        subclass: Type.Optional(text),
        technique,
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
  hitPointMethod: Type.Optional(Type.Literal("fixed")),
  hitPointRoll: Type.Union([positive, Type.Literal("unknown")]),
  hitPointRollAdjustment: Type.Union([nonnegative, Type.Literal("unknown")]),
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
const edition = Type.Union([Type.Literal("2014"), Type.Literal("2024")]);
const originDocument = closed({
  creationRules: edition,
  species: closed({ speciesId: text, selections: Type.Optional(selections) }),
  background: closed({
    backgroundId: text,
    selections: Type.Optional(selections),
    featId: Type.Optional(text),
  }),
});
const label = Type.String({
  minLength: 1,
  maxLength: 120,
  pattern: "^\\S(?:.*\\S)?$",
});
const trainingFields = {
  category: Type.Union([
    Type.Literal("skill"),
    Type.Literal("save"),
    Type.Literal("tool"),
    Type.Literal("other"),
    Type.Literal("language"),
  ]),
  target: label,
  rank: Type.Union([
    Type.Literal("none"),
    Type.Literal("half"),
    Type.Literal("trained"),
    Type.Literal("expertise"),
  ]),
  source: Type.Optional(label),
};
const training = closed({
  entries: Type.Array(
    closed({ ...trainingFields, id: uuid, acquired: Type.Boolean() }),
  ),
  grants: Type.Array(closed({ ...trainingFields, source: label })),
});
export function correctedTraining(
  document: { name: string; training?: Training },
  edit: TrainingEdit,
  operation: string,
) {
  const { name, ...rest } = document;
  if (!name.trim()) return;
  try {
    return {
      ...rest,
      training: editTraining(
        document.training ?? { entries: [], grants: [] },
        edit,
        operation,
      ),
    };
  } catch {
    return;
  }
}
const armorAdjustment = closed({
  kind: Type.Union([Type.Literal("total"), Type.Literal("modifier")]),
  value: number,
  source: Type.Optional(label),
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

  armorAdjustment: Type.Optional(armorAdjustment),
  training: Type.Optional(training),
  health: Type.Optional(
    closed({
      current: Type.Optional(nonnegative),
      temporary: Type.Optional(nonnegative),
      temporaryExpiry: Type.Optional(
        Type.Union([Type.Literal("longRest"), Type.Literal("shortRest")]),
      ),
    }),
  ),
  hitPointBonus: Type.Optional(
    closed({
      once: Type.Optional(positive),
      perLevel: Type.Optional(positive),
    }),
  ),
  name: text,
  portraitId: Type.Optional(uuid),
  illustrationId: Type.Optional(uuid),
  baseAbilities: closed(abilities),
  origin: originDocument,
  // Type.Array infers only items. The first entry has its own shape.
  levels: Type.Unsafe<
    [Type.Static<typeof first>, ...Type.Static<typeof subsequent>[]]
  >(Type.Array(subsequent, { prefixItems: [first], minItems: 1 })),
});
const recordedFields = { id: uuid, classId: text };
const recordedLevels = Type.Unsafe<LevelEntry[]>(
  Type.Array(
    closed({
      ...recordedFields,
      hitPointMethod: subsequent.properties.hitPointMethod,
      hitPointRoll: subsequent.properties.hitPointRoll,
      hitPointRollAdjustment: subsequent.properties.hitPointRollAdjustment,
    }),
    { prefixItems: [closed(recordedFields)], minItems: 1 },
  ),
);
const partialFields = {
  levels: Type.Optional(recordedLevels),
  name: Type.String({ pattern: "\\S" }),
  baseAbilities: Type.Partial(closed(abilities), {
    additionalProperties: false,
  }),
};
const recordedDecision = closed({
  ...subsequent.properties,
  selections: Type.Optional(
    Type.Object(
      {
        subclass,
        technique,
        feat: Type.Optional(closed({ id: uuid, featId: text, selections })),
      },
      { additionalProperties: false, minProperties: 1 },
    ),
  ),
});
const partial = closed({
  recordedMaximum: Type.Optional(positive),
  health: character.properties.health,
  kind: Type.Literal("partial"),
  training: Type.Optional(training),
  origin: Type.Optional(originDocument),
  ...partialFields,
  levels: Type.Optional(
    Type.Unsafe<
      [Type.Static<typeof first>, ...Type.Static<typeof recordedDecision>[]]
    >(
      Type.Array(recordedDecision, {
        prefixItems: [closed(recordedFields)],
        minItems: 1,
      }),
    ),
  ),
});
export const creation = closed({
  recordedMaximum: Type.Optional(positive),
  language: Type.Optional(label),
  ...partialFields,
  operation: uuid,
  ruleSet: text,
  version: text,
});
export const correction = closed({
  operation: uuid,
  basis: Type.String({ pattern: "^[a-f0-9]{64}$" }),
  change: Type.Union([
    closed({
      kind: Type.Literal("gain"),
      level: closed({
        ...recordedFields,
        hitPointMethod: subsequent.properties.hitPointMethod,
        hitPointRoll: positive,
      }),
    }),
    closed({
      kind: Type.Literal("levels"),
      levels: recordedLevels,
      specialization: Type.Optional(
        closed({
          levelId: uuid,
          subclass,
          technique: Type.Optional(reaction),
          classTechnique: technique,
        }),
      ),
      increase: Type.Optional(
        closed({ levelId: uuid, values: partialFields.baseAbilities }),
      ),
    }),
    closed({
      kind: Type.Literal("training"),
      edit: Type.Union([
        closed({
          action: Type.Union([Type.Literal("record"), Type.Literal("gain")]),
          value: closed(trainingFields),
        }),
        closed({
          action: Type.Literal("correct"),
          id: uuid,
          value: closed(trainingFields),
        }),
        closed({ action: Type.Literal("remove"), id: uuid }),
      ]),
    }),
    closed({
      kind: Type.Literal("origin"),
      choice: closed({
        creationRules: edition,
        speciesId: text,
        backgroundId: text,
        increases: partialFields.baseAbilities,
        featId: Type.Optional(text),
      }),
    }),
    closed({
      kind: Type.Literal("scores"),
      armorAdjustment: Type.Optional(
        Type.Union([armorAdjustment, Type.Null()]),
      ),
      baseAbilities: partialFields.baseAbilities,
    }),
  ]),
});
function persistable(text: string | undefined) {
  return (
    text === undefined || (text.isWellFormed() && !text.includes("\u0000"))
  );
}
export function parseCorrection(value: unknown) {
  if (!Value.Check(correction, value)) return;
  if (
    value.change.kind === "scores" &&
    !persistable(value.change.armorAdjustment?.source)
  )
    return;
  return value;
}
export function parseCreation(value: unknown) {
  if (
    Value.Check(creation, value) &&
    persistable(value.language) &&
    persistable(value.name)
  )
    return value;
}
function validatePaperHealth({
  recordedMaximum,
  health,
}: Type.Static<typeof partial>) {
  if (recordedMaximum === undefined && health === undefined) return;
  if (
    recordedMaximum === undefined ||
    health?.current === undefined ||
    health.current > recordedMaximum
  )
    throw Error("Invalid recorded hit points");
}
export function parseCharacter(value: unknown, version = 1) {
  if (version === 2 && Value.Check(partial, value)) {
    validatePaperHealth(value);
    return value;
  }
  if (version === 1 && Value.Check(character, value)) return value;
  throw new Error("Ungültiges Charakterdokument");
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
    constitutionBonus: positive,
  }),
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
      translations: Type.Union([names, closed({ en: closed({ name: text }) })]),
    }),
  }),
  closed({
    ...variant,
    type: Type.Literal("background"),
    data: closed({ legacy: Type.Literal(true) }),
  }),
  closed({
    ...variant,
    type: Type.Literal("feat"),
    data: closed({ originFeat: Type.Literal(true) }),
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
  classOptions: Type.Optional(
    Type.Array(closed({ id: text, hitDie: positive })),
  ),
  originOptions: Type.Optional(
    Type.Array(
      Type.Union([
        closed({
          id: text,
          type: Type.Literal("species"),
          edition: text,
          speedFeet: nonnegative,
          darkvision: Type.Boolean(),
        }),
        closed({
          id: text,
          type: Type.Union([Type.Literal("background"), Type.Literal("feat")]),
          edition: text,
        }),
      ]),
      { uniqueItems: true },
    ),
  ),
  character: Type.Union([character, partial]),
  checkedFinish: Type.Optional(
    closed({
      operation: Type.String({ pattern: "^[a-f0-9]{64}$" }),
      transition: Type.String({ pattern: "^[a-f0-9]{64}$" }),
      number: positive,
      endedAt: nonnegative,
    }),
  ),
  items: Type.Array(item),
  definitions: Type.Array(definition, { minItems: 1 }),
  timeline: Type.Optional(
    closed({ observedAt: nonnegative, boundaries: Type.Array(nonnegative) }),
  ),
  finished: Type.Optional(
    closed({
      number: positive,
      operation: Type.String({ pattern: "^[a-f0-9]{64}$" }),
      transition: Type.String({ pattern: "^[a-f0-9]{64}$" }),
      startedAt: nonnegative,
      endedAt: nonnegative,
      playedMs: nonnegative,
      boundaries: Type.Array(nonnegative),
    }),
  ),
});
export function validateOverviewSchema(value: unknown) {
  if (!Value.Check(overview, value))
    throw new Error("Ungültige Berechnungsgrundlagen");
  return value;
}

export function allowedClasses(entries: { id: string; hitDie: number }[]) {
  return entries.filter((row) =>
    standardClasses.some((c) => row.id === c.id && row.hitDie === c.hitDie),
  );
}
export function validateOverview(value: unknown) {
  const snapshot = validateOverviewSchema(value);
  const levels = snapshot.character.levels;
  if (levels && "kind" in snapshot.character) {
    const classes = snapshot.definitions
      .filter((d) => d.type === "class")
      .map((d) => ({ id: d.id, hitDie: d.data.hitDie }));
    summarizeLevels(levels, classes);
    if (snapshot.classOptions) summarizeLevels(levels, snapshot.classOptions);
  }
  if (snapshot.character.training) checkTraining(snapshot.character.training);
  checkHealth(snapshot);
  return snapshot;
}

function checkHealth({
  character,
  items,
  definitions,
  originOptions,
}: Type.Static<typeof overview>) {
  const source = character.origin;
  const choice = source && {
    creationRules: source.creationRules,
    speciesId: source.species.speciesId,
    backgroundId: source.background.backgroundId,
    featId: source.background.featId,
    increases:
      source.background.selections?.abilityScoreIncrease ??
      source.species.selections?.abilityScoreIncrease ??
      {},
  };
  if (
    source &&
    (source.creationRules === "2014"
      ? source.background.selections
      : source.species.selections)
  )
    throw Error("Wrong increase source");
  if (choice && originOptions) {
    const { issue } = assessOrigin(
      originOptions,
      choice,
      character.baseAbilities,
    );
    if (issue && issue !== "open" && issue !== "unverified")
      throw Error("Invalid origin: " + issue);
  }
  const before = partialTotals(character.baseAbilities, choice);
  const recorded = character.levels ?? [];
  for (const row of recorded) {
    if (
      (row.selections?.subclass && row.classId === "core:class:ranger:2024") ||
      row.selections?.technique ||
      row.subclass
    ) {
      const path = rangerSpecialization(recorded, {
        levelId: row.id,
        subclass: row.selections?.subclass,
        classTechnique: row.selections?.technique,
        technique: row.subclass?.selections.technique,
      });
      if (!path) throw Error("Invalid subclass source");
    }
    const feat = row.selections?.feat;
    if (!feat || !standardClasses.some((entry) => entry.id === row.classId))
      continue;
    const assessment = assessLevelIncrease(
      recorded,
      before,
      feat.selections.abilityScoreIncrease,
    );
    if (
      feat.featId !== "core:feat:ability-score-improvement:2024" ||
      assessment.levelId !== row.id ||
      (assessment.issue && assessment.issue !== "unverified")
    )
      throw Error("Invalid level increase");
  }
  const rules = definitions
    .filter((d) => d.type === "rule")
    .map(({ id, data }) => ({ id, ...data }));
  const hitPoints = rules.find((d) => d.mechanic === "hitPoints");
  if ("kind" in character) {
    validatePaperHealth(character);
    const initiative = rules.find((r) => r.mechanic === "initiative");
    if (!initiative || items.length)
      throw new Error("Ungültige Berechnungsgrundlagen");
    const totals = partialTotals(
      character.baseAbilities,
      choice,
      recorded.map((row) => ({ feat: row.selections?.feat?.selections })),
    );
    calculatePartialCharacter(totals, initiative.ability);
    if (!hitPoints) return;
    if (character.levels)
      partialHitPoints(
        character.levels,
        definitions
          .filter((d) => d.type === "class")
          .map((d) => ({ id: d.id, ...d.data })),
        hitPoints,
        totals[hitPoints.ability],
      );
    return {
      permanent: totals[hitPoints.ability],
      minimum: hitPoints.gainMinimum,
    };
  }
  const abilityScoreMaximum = rules.find(
    (d) => d.mechanic === "abilityScoreMaximum",
  );
  const species = definitions.find((d) => d.type === "species");
  const armorClass = rules.find((d) => d.mechanic === "armorClass");
  const initiative = rules.find((d) => d.mechanic === "initiative");
  if (
    !hitPoints ||
    !abilityScoreMaximum ||
    !species ||
    !armorClass ||
    !initiative
  )
    throw new Error("Fehlende Berechnungsgrundlagen");
  const { origin, levels, baseAbilities, health, hitPointBonus } = character;
  const [first, ...rest] = levels;
  function level(row: typeof first) {
    const feat = row.selections?.feat;
    return {
      id: row.id,
      classId: row.classId,
      feat: feat && { id: feat.id, featId: feat.featId, ...feat.selections },
    };
  }
  const result = calculateCharacter({
    armorAdjustment: character.armorAdjustment,
    health,
    hitPointBonus,
    baseAbilities,
    creationRules: origin.creationRules,
    species: { id: species.id, ...species.data, ...origin.species.selections },
    background: {
      id: origin.background.backgroundId,
      abilityScoreIncrease:
        origin.background.selections?.abilityScoreIncrease ?? {},
    },
    levels: [level(first), ...rest.map((row) => ({ ...row, ...level(row) }))],
    classes: definitions
      .filter((d) => d.type === "class")
      .map((d) => ({ id: d.id, ...d.data })),
    rules: {
      hitPoints,
      abilityScoreMaximum,
      armorClass,
      initiative,
    },
    items,
    itemDefinitions: definitions
      .filter((d) => d.type === "item")
      .map((d) => ({ id: d.id, ...d.data })),
  });
  return {
    permanent: result.abilities[hitPoints.ability].permanentScore.value,
    minimum: hitPoints.gainMinimum,
  };
}
export function advance(
  snapshot: Type.Static<typeof overview>,
  gain: {
    id: string;
    classId: string;
    hitPointMethod?: "fixed";
    hitPointRoll: number;
  },
) {
  const { name, ...document } = snapshot.character;
  if (
    !name ||
    !document.levels?.length ||
    document.levels.some((row) => row.id === gain.id)
  )
    return;
  const basis = checkHealth(snapshot);
  if (!basis) return;
  const level = gainLevel(
    gain,
    snapshot.classOptions ?? [],
    basis.permanent,
    basis.minimum,
  );
  if (level) return { ...document, levels: [...document.levels, level] };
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
