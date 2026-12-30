import type { Play } from "./play.ts";
import { readHomebrew } from "./homebrew.ts";
import {
  readStandardRules,
  readSpell,
  requireDefinition,
  type Definition,
  type RuleContextReader,
} from "./rule-context.ts";

export function resolveEntry(owned: readonly string[], target?: string) {
  if (target !== undefined) return owned.includes(target) ? target : "denied";
  if (owned.length > 1) return "multiple";
  return owned[0] ?? "empty";
}
interface Increase {
  abilityScoreIncrease: Record<string, number>;
}
type CounterText = { de: string; en: string };
interface Character {
  contextId: string;
  name: string;
  baseAbilities: Record<string, number>;
  portraitId?: string;
  illustrationId?: string;
  origin: {
    creationRules: string;
    species: { speciesId: string };
    background: { backgroundId: string; selections: Increase };
  };
  counters?: {
    sourceId: string;
    key: string;
    source: CounterText;
    name: CounterText;
    description: CounterText;
    unit: "points" | "uses";
    maximum: number;
    minimum?: number;
    remaining?: number;
    recovery: "long" | "shortOrLong";
    links: { key: string; name: CounterText; cost: number; itemId?: string }[];
  }[];
  hitDiceRecovery?: "long";
  hitDice?: { classId: string; die: number; remaining: number }[];
  slotBalances?: { rank: number; remaining: number; pactSourceId?: string }[];
  levels: {
    id: string;
    classId: string;
    hitPointRoll?: number;
    hitPointRollAdjustment?: number;
    selections?: {
      subclass?: string;
      feat?: { id: string; featId: string; selections: Increase };
      spells?: { grantKey: string; spellId: string; prepared: boolean }[];
    };
  }[];
}
interface Item {
  id: string;
  definitionId: string;
  origin: "homebrew" | "compendium";
  equipped: boolean;
  attuned: boolean;
  quantity: number;
}
export interface CharacterReader extends RuleContextReader {
  character(): Promise<Character | undefined>;
  items(): Promise<Item[]>;
}
interface ResolvedDefinition {
  id: string;
  type: string;
  edition?: string;
  origin: Item["origin"];
  data: Record<string, unknown>;
}

function unique(entries: { id: string }[]) {
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length)
    throw new Error("Doppelte ID");
}

// The list needs localized names only. Full descriptions stay in the compendium.
function spellNames(value: unknown) {
  if (!value || typeof value !== "object") throw new Error("Zaubername fehlt");
  function name(translation: unknown) {
    if (translation && typeof translation === "object" && "name" in translation)
      return translation.name;
  }
  const de = name(Reflect.get(value, "de"));
  const en = name(Reflect.get(value, "en"));
  return {
    de: { name: de },
    ...(en === undefined ? {} : { en: { name: en } }),
  };
}

export async function readCharacter(reader: CharacterReader) {
  const row = await reader.character();
  if (!row) return;
  const { contextId, ...character } = row;
  const { levels, origin } = character;
  const items = await reader.items();
  unique(items);
  unique(levels);
  unique(
    levels.flatMap((level) =>
      level.selections?.feat ? [level.selections.feat] : [],
    ),
  );

  const definitions = new Map<string, ResolvedDefinition>();
  function add({ identity: { id, type, edition }, data }: Definition) {
    definitions.set(id, {
      id,
      type,
      ...(edition === null ? {} : { edition }),
      origin: "compendium",
      data,
    });
  }
  async function include(id: string, type: string) {
    const known = definitions.get(id);
    if (known) {
      if (known.type !== type || known.origin !== "compendium")
        throw new Error("Falscher Definitionstyp");
      return;
    }
    if (type === "spell") {
      const { spell } = await readSpell(reader, contextId, id);
      const { rank, translations } = spell.data;
      add({ ...spell, data: { rank, translations: spellNames(translations) } });
      return;
    }
    add(await requireDefinition(reader, contextId, id, type));
  }

  const { ruleSet, abilityScoreMaximum } = await readStandardRules(
    reader,
    contextId,
  );
  add(ruleSet);
  add(abilityScoreMaximum);
  const rules = ruleSet.data.rules as Record<string, unknown>;
  for (const mechanic of ["hitPoints", "armorClass", "initiative"]) {
    const id = rules[mechanic];
    if (typeof id !== "string") throw new Error("Regelverweis fehlt");
    const rule = await requireDefinition(reader, contextId, id, "rule");
    if (rule.data.mechanic !== mechanic) throw new Error("Falsche Regel");
    add(rule);
  }
  await include(origin.species.speciesId, "species");
  await include(origin.background.backgroundId, "background");
  if (rules.multiclassSpellSlots !== undefined) {
    const id = rules.multiclassSpellSlots;
    if (typeof id !== "string") throw new Error("Platztabelle fehlt");
    await include(id, "rule");
    if (definitions.get(id)?.data.mechanic !== "multiclassSpellSlots")
      throw new Error("Falsche Platztabelle");
  }
  const pactSources = new Set<string>();
  async function castingSource(id: string) {
    const source = definitions.get(id)?.data;
    if (!source || !("casting" in source)) return;
    const grant = source.casting;
    if (
      !source.translations ||
      !grant ||
      typeof grant !== "object" ||
      !("featureId" in grant) ||
      typeof grant.featureId !== "string" ||
      !("parameters" in grant) ||
      !grant.parameters ||
      typeof grant.parameters !== "object"
    )
      throw new Error("Ungültige Zauberquelle");
    await include(grant.featureId, "feature");
    const mechanic = definitions.get(grant.featureId)?.data.mechanic;
    if (
      mechanic !==
      ("casterLevelContribution" in grant.parameters
        ? "spellcasting"
        : "pactMagic")
    )
      throw new Error("Falsches Zaubermerkmal");
    if (mechanic === "pactMagic") pactSources.add(id);
  }
  const subclasses = new Set<string>();
  const grants = new Set<string>();
  for (const level of levels) {
    if (!definitions.has(level.classId)) {
      await include(level.classId, "class");
      await castingSource(level.classId);
    } else if (definitions.get(level.classId)?.type !== "class")
      throw new Error("Falscher Definitionstyp");
    const subclass = level.selections?.subclass;
    if (subclass) {
      await include(subclass, "subclass");
      if (
        subclasses.has(level.classId) ||
        definitions.get(subclass)?.data.classId !== level.classId
      )
        throw new Error("Ungültige Unterklasse");
      subclasses.add(level.classId);
      await castingSource(subclass);
    }
    if (level.selections?.feat)
      await include(level.selections.feat.featId, "feat");
    for (const { grantKey, spellId } of level.selections?.spells ?? []) {
      const key = JSON.stringify([level.classId, grantKey]);
      if (grants.has(key)) throw new Error("Doppelte Zauberquelle");
      grants.add(key);
      await include(spellId, "spell");
      if (!definitions.get(level.classId)?.data.translations)
        throw new Error("Klassenname fehlt");
    }
  }
  unique(
    (character.counters ?? []).map((pool) => {
      if (
        (pool.unit === "points" &&
          !levels.some((l) => l.classId === pool.sourceId)) ||
        (pool.minimum ?? 0) > pool.maximum ||
        (pool.remaining !== undefined &&
          (pool.remaining > pool.maximum ||
            pool.remaining < (pool.minimum ?? 0)))
      )
        throw Error("Ungültiger Vorrat");
      unique(
        pool.links.map((link) => {
          if (link.itemId && !items.some((i) => i.id === link.itemId))
            throw Error("Unbekannter Gegenstand");
          return { id: link.key };
        }),
      );
      return { id: JSON.stringify([pool.sourceId, pool.key]) };
    }),
  );
  unique(
    (character.hitDice ?? []).map(({ classId, die }) => {
      if (
        !levels.some((l) => l.classId === classId) ||
        definitions.get(classId)?.data.hitDie !== die
      )
        throw new Error("Ungültige Trefferwürfel");
      return { id: classId };
    }),
  );
  unique(
    (character.slotBalances ?? []).map(({ rank, pactSourceId }) => {
      if (pactSourceId && !pactSources.has(pactSourceId))
        throw new Error("Unbekannte Paktquelle");
      return { id: JSON.stringify([pactSourceId, rank]) };
    }),
  );
  const checkedItemSpells = new Set<string>();
  for (const item of items) {
    if (item.quantity !== 1) throw new Error("Ungültige Menge am Exemplar");
    if (item.origin === "compendium") {
      await include(item.definitionId, "item");
      const spells = definitions.get(item.definitionId)?.data.spells;
      if (Array.isArray(spells)) {
        unique(spells.map((grant) => ({ id: grant.key })));
        for (const { spellId } of spells) {
          if (
            definitions.get(spellId)?.type === "spell" ||
            checkedItemSpells.has(spellId)
          )
            continue;
          await readSpell(reader, contextId, spellId);
          checkedItemSpells.add(spellId);
        }
      }
      continue;
    }
    const { entry } = await readHomebrew(
      reader,
      contextId,
      item.definitionId,
      "item",
    );
    definitions.set(entry.id, {
      id: entry.id,
      type: entry.type,
      data: entry.data,
      origin: "homebrew",
    });
  }
  const equippedArmor = items.filter(
    (item) =>
      item.equipped &&
      definitions.get(item.definitionId)?.data.armorClass !== undefined,
  );
  if (equippedArmor.length > 1) throw new Error("Mehrere angelegte Rüstungen");
  return { character, items, definitions: [...definitions.values()] };
}

export type CharacterRead = (request: {
  browser: string;
  token: string;
  session: string;
  target?: string;
  item?: string;
}) => Promise<
  | { kind: "unauthorized" }
  | { kind: "denied" | "empty" | "multiple"; remainingMs: number }
  | {
      kind: "sheet";
      play: Play;
      reference: string;
      remainingMs: number;
      snapshot: NonNullable<Awaited<ReturnType<typeof readCharacter>>>;
    }
>;
export class SourceUnavailable extends Error {}
