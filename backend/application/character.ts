import { readHomebrew } from "./homebrew.ts";
import {
  readStandardRules,
  readSpell,
  requireDefinition,
  type Definition,
  type RuleContextReader,
} from "./rule-context.ts";

export const characterId = "36c50894-f173-43ec-879a-5d4bed41b85f";
interface Increase {
  abilityScoreIncrease: Record<string, number>;
}
type GrantSource = { grantKey: string } & (
  { type: "class"; classId: string } | { type: "feat"; acquisitionId: string }
);
function sourceKey(source: GrantSource) {
  return JSON.stringify([
    source.type,
    source.type === "class" ? source.classId : source.acquisitionId,
    source.grantKey,
  ]);
}
interface Character {
  favoriteSpells?: { spellId: string; source: GrantSource }[];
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
  levels: {
    id: string;
    classId: string;
    hitPointRoll?: number;
    hitPointRollAdjustment?: number;
    selections?: {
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
  character(id: string): Promise<Character | undefined>;
  items(id: string): Promise<Item[]>;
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

// Full descriptions stay in the compendium.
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
  const row = await reader.character(characterId);
  if (!row) return;
  const { contextId, ...character } = row;
  const { levels, origin } = character;
  const items = await reader.items(characterId);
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
      const { spell, publications } = await readSpell(reader, contextId, id);
      const {
        rank,
        school,
        translations,
        sources,
        components,
        properties,
        statistic,
        rankDice,
      } = spell.data;
      add({
        ...spell,
        data: {
          translations: spellNames(translations),
          ...(statistic === undefined ? {} : { statistic }),
          ...(rankDice === undefined ? {} : { rankDice }),
          ...(rank === undefined ? {} : { rank }),
          ...(school === undefined ? {} : { school }),
          ...(sources === undefined ? {} : { sources }),
          ...(components === undefined ? {} : { components }),
          ...(properties === undefined ? {} : { properties }),
        },
      });
      for (const publication of publications) add(publication);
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
  for (const mechanic of [
    "hitPoints",
    "armorClass",
    "initiative",
    ...("proficiency" in rules ? ["proficiency"] : []),
  ]) {
    const id = rules[mechanic];
    if (typeof id !== "string") throw new Error("Regelverweis fehlt");
    const rule = await requireDefinition(reader, contextId, id, "rule");
    if (rule.data.mechanic !== mechanic) throw new Error("Falsche Regel");
    add(rule);
  }
  await include(origin.species.speciesId, "species");
  await include(origin.background.backgroundId, "background");
  const grants = new Map<string, string>();
  async function grant(source: GrantSource, spellId: string) {
    const key = sourceKey(source);
    if (grants.has(key)) throw new Error("Doppelte Zauberquelle");
    grants.set(key, spellId);
    await include(spellId, "spell");
  }
  const casters = new Set<string>();
  let featCasting = false;
  for (const level of levels) {
    await include(level.classId, "class");
    const caster = definitions.get(level.classId)?.data.spellcasting;
    if (caster) casters.add(level.classId);
    const feat = level.selections?.feat;
    if (feat) {
      await include(feat.featId, "feat");
      const data = definitions.get(feat.featId)?.data;
      const gift = data?.spellGrant;
      if (gift !== undefined) {
        featCasting = true;
        if (
          !data?.translations ||
          !gift ||
          typeof gift !== "object" ||
          !("key" in gift) ||
          typeof gift.key !== "string" ||
          !("spellId" in gift) ||
          typeof gift.spellId !== "string"
        )
          throw new Error("Ungültige Talentquelle");
        await grant(
          { type: "feat", acquisitionId: feat.id, grantKey: gift.key },
          gift.spellId,
        );
      }
    }
    for (const { grantKey, spellId } of level.selections?.spells ?? []) {
      await grant({ type: "class", classId: level.classId, grantKey }, spellId);
      if (!definitions.get(level.classId)?.data.translations)
        throw new Error("Klassenname fehlt");
    }
  }
  if (casters.size > 1) throw new Error("Gemeinsame Platztabelle fehlt");
  if ((casters.size || featCasting) && !rules.proficiency)
    throw new Error("Übungsbonus fehlt");
  const favorites = new Set<string>();
  for (const favorite of character.favoriteSpells ?? []) {
    const key = sourceKey(favorite.source);
    if (grants.get(key) !== favorite.spellId || favorites.has(key))
      throw new Error("Ungültiger Favorit");
    favorites.add(key);
  }
  for (const item of items) {
    if (item.quantity !== 1) throw new Error("Ungültige Menge am Exemplar");
    if (item.origin === "compendium") {
      await include(item.definitionId, "item");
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

export type CharacterRead = () => ReturnType<typeof readCharacter>;
export class SourceUnavailable extends Error {}
