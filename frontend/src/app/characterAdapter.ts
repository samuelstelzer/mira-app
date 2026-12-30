import type { Casting, SpellSource } from "@mira/character-mechanics";
import {
  CharacterReadError,
  type CharacterSource,
} from "@/features/character-sheet";
import {
  fetchCharacter,
  InvalidResponse,
  InvalidCharacter,
  InvalidJson,
  type CharacterDto,
} from "@/app/api/character";
import portrait from "@mondwacht/mira.png";
import illustration from "@mondwacht/reise.png";

type Definitions = Map<string, CharacterDto["definitions"][number]>;
function mapSpells(
  { levels, favoriteSpells }: CharacterDto["character"],
  index: Definitions,
  bonusId?: string,
) {
  const favorites = new Map<string, string>();
  function key(source: SpellSource) {
    return JSON.stringify([
      source.type,
      source.type === "class" ? source.classId : source.acquisitionId,
      source.grantKey,
    ]);
  }
  for (const favorite of favoriteSpells) {
    const id = key(favorite.source);
    if (favorites.has(id)) throw new InvalidResponse();
    favorites.set(id, favorite.spellId);
  }
  const prof = bonusId && index.get(bonusId);
  if (
    bonusId &&
    (!prof || prof.type !== "rule" || prof.data.mechanic !== "proficiency")
  )
    throw new InvalidResponse();
  const grants: Casting["grants"][number][] = [];
  let slots: Casting["slots"];
  function resolve(
    source: SpellSource,
    sourceName: { de: string; en?: string } | undefined,
    spellId: string,
    prepared: boolean,
    casting?: Pick<
      Casting["grants"][number],
      "ability" | "levelFrom" | "rankMaximum" | "slotAlternative"
    >,
  ) {
    const spell = index.get(spellId);
    if (!sourceName || spell?.type !== "spell") throw new InvalidResponse();
    const favorite = favorites.get(key(source)) === spellId;
    if (favorite) favorites.delete(key(source));
    const { rank, statistic } = spell.data;
    if (casting)
      grants.push({
        ...casting,
        spellId,
        prepared,
        source,
        rank,
        statistic,
        rankDice: spell.data.rankDice,
      });

    return {
      ...(source.type === "feat"
        ? { acquisitionId: source.acquisitionId }
        : { classId: source.classId }),
      grantKey: source.grantKey,
      spellId,
      sourceName,
      prepared,
      favorite,
      name: spell.data.name,
      rank: spell.data.rank,
      school: spell.data.school,
      components: spell.data.components,
      properties: spell.data.properties,
      sources: spell.data.sources.map(
        ({ publicationId, locations, material }) => {
          const book = index.get(publicationId);
          if (book?.type !== "publication") throw new InvalidResponse();
          if (
            material &&
            (!book.data.translations.en?.revision ||
              (material.publishedTranslationDe &&
                !book.data.translations.de?.revision))
          )
            throw new InvalidResponse();
          return {
            publication: book.data,
            locations,
            ...(material ? { material } : {}),
          };
        },
      ),
      edition: spell.edition,
    };
  }
  const spells = levels.flatMap(({ classId, selections }) => {
    const owner = index.get(classId);
    if (owner?.type !== "class") throw new InvalidResponse();
    const caster = owner.data.spellcasting;
    const initial = caster?.spellSlots[0];
    if (caster) {
      if (!initial) throw new InvalidResponse();
      if (slots && slots.classId !== classId) throw new InvalidResponse();
      slots = { classId, spellSlots: caster.spellSlots };
    }
    const rows = (selections?.spells ?? []).map(
      ({ grantKey, spellId, prepared }) =>
        resolve(
          { type: "class", classId, grantKey },
          owner.data.name,
          spellId,
          prepared,
          caster && initial
            ? {
                ability: caster.ability,
                levelFrom: initial.levelFrom,
                rankMaximum: 9,
              }
            : undefined,
        ),
    );
    const feat = selections?.feat;
    if (!feat) return rows;
    const talent = index.get(feat.featId);
    if (talent?.type !== "feat") throw new InvalidResponse();
    const gift = talent.data.spellGrant;
    if (gift)
      rows.push(
        resolve(
          { type: "feat", acquisitionId: feat.id, grantKey: gift.key },
          talent.data.name,
          gift.spellId,
          true,
          {
            ability: gift.ability,
            levelFrom: gift.levelFrom,
            rankMaximum: gift.rankMaximum,
            slotAlternative: gift.slotAlternative,
          },
        ),
      );
    return rows;
  });
  if (favorites.size) throw new InvalidResponse();
  if (!slots && !grants.length) return { spells, casting: undefined };
  if (!prof || prof.type !== "rule" || prof.data.mechanic !== "proficiency")
    throw new InvalidResponse();
  return {
    spells,
    casting: {
      proficiency: { id: prof.id, progression: prof.data.progression },
      slots,
      grants,
    },
  };
}

function mapCharacter({ character, items, definitions }: CharacterDto) {
  const { origin, levels, baseAbilities } = character;
  const index = new Map(definitions.map((entry) => [entry.id, entry]));
  const species = index.get(origin.species.speciesId);
  const background = index.get(origin.background.backgroundId);
  const sets = definitions.filter((entry) => entry.type === "rule-set");
  const [set] = sets;
  if (
    species?.type !== "species" ||
    background?.type !== "background" ||
    sets.length !== 1 ||
    !set
  )
    throw new InvalidResponse();
  const links = set.data.rules;
  const maximum = index.get(links.abilityScoreMaximum);
  const hp = index.get(links.hitPoints);
  const ac = index.get(links.armorClass);
  const initiative = index.get(links.initiative);
  if (
    maximum?.type !== "rule" ||
    maximum.data.mechanic !== "abilityScoreMaximum" ||
    hp?.type !== "rule" ||
    hp.data.mechanic !== "hitPoints" ||
    ac?.type !== "rule" ||
    ac.data.mechanic !== "armorClass" ||
    initiative?.type !== "rule" ||
    initiative.data.mechanic !== "initiative"
  )
    throw new InvalidResponse();
  function level({ id, classId, selections }: (typeof levels)[number]) {
    if (index.get(classId)?.type !== "class") throw new InvalidResponse();
    if (!selections?.feat) return { id, classId };
    const feat = selections.feat;
    if (index.get(feat.featId)?.type !== "feat") throw new InvalidResponse();
    return {
      id,
      classId,
      feat: {
        id: feat.id,
        featId: feat.featId,
        abilityScoreIncrease: feat.selections.abilityScoreIncrease,
      },
    };
  }
  const { spells, casting } = mapSpells(character, index, links.proficiency);
  const [first, ...rest] = levels;
  const history = [
    level(first),
    ...rest.map((row) => ({
      ...level(row),
      hitPointRoll: row.hitPointRoll,
      hitPointRollAdjustment: row.hitPointRollAdjustment,
    })),
  ] as const;
  return {
    name: character.name,
    spells,
    ...(character.portraitId === "00000000-0000-4000-8000-000000000101"
      ? { portraitUrl: portrait }
      : {}),
    ...(character.illustrationId === "00000000-0000-4000-8000-000000000102"
      ? { illustrationUrl: illustration }
      : {}),
    input: {
      casting,
      baseAbilities,
      creationRules: origin.creationRules,
      species: { id: species.id, speedFeet: species.data.speedFeet },
      background: {
        id: background.id,
        abilityScoreIncrease: origin.background.selections.abilityScoreIncrease,
      },
      levels: history,
      classes: definitions
        .filter((d) => d.type === "class")
        .map((d) => ({ id: d.id, hitDie: d.data.hitDie })),
      rules: {
        abilityScoreMaximum: { id: maximum.id, default: maximum.data.default },
        hitPoints: {
          id: hp.id,
          firstLevel: hp.data.firstLevel,
          ability: hp.data.ability,
          gainMinimum: hp.data.gainMinimum,
        },
        armorClass: { id: ac.id, unarmored: ac.data.unarmored },
        initiative: { id: initiative.id, ability: initiative.data.ability },
      },
      items: items.map(({ id, definitionId, origin, equipped }) => {
        const definition = index.get(definitionId);
        if (definition?.type !== "item" || definition.origin !== origin)
          throw new InvalidResponse();
        return { id, definitionId, equipped };
      }),
      itemDefinitions: definitions
        .filter((d) => d.type === "item")
        .map((d) => ({ id: d.id, ...d.data })),
    },
  };
}

export const characterAdapter: CharacterSource = {
  async read(signal) {
    try {
      const dto = await fetchCharacter(signal);
      if (!dto) throw new CharacterReadError("missing");
      return mapCharacter(dto);
    } catch (error) {
      if (
        signal.aborted ||
        error instanceof CharacterReadError ||
        (error instanceof DOMException && error.name === "AbortError")
      )
        throw error;
      if (error instanceof InvalidJson) throw new CharacterReadError("decode");
      if (error instanceof InvalidCharacter)
        throw new CharacterReadError("integrity");
      if (error instanceof InvalidResponse)
        throw new CharacterReadError("contract");
      if (error instanceof TypeError) throw new CharacterReadError("network");
      throw new CharacterReadError("unavailable");
    }
  },
};
