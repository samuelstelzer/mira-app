import {
  CharacterReadError,
  type CharacterSource,
} from "@/features/character-sheet";
import {
  fetchCharacter,
  InvalidResponse,
  InvalidCharacter,
  InvalidJson,
  SourceUnavailable,
  type CharacterDto,
} from "@/app/api/character";
import {
  accessKey,
  currentNonce,
  requireCurrent,
} from "@/app/api/browserSignOut";
import {
  countAdapter,
  equipmentAdapter,
  clearCounts,
} from "@/app/api/countStorage";
import portrait from "@mondwacht/mira.png";
import illustration from "@mondwacht/reise.png";

function mapCharacter({
  character,
  items,
  definitions,
  itemOptions,
}: CharacterDto) {
  const { origin, levels, baseAbilities } = character;
  const index = new Map(definitions.map((entry) => [entry.id, entry]));
  for (const option of itemOptions) {
    const owned = index.get(option.id);
    if (
      owned &&
      (owned.type !== "item" ||
        owned.origin !== option.origin ||
        owned.data.stackable !== option.stackable ||
        (owned.origin === "compendium" && owned.edition !== option.edition) ||
        owned.data.name?.de !== option.name.de ||
        owned.data.name.en !== option.name.en)
    )
      throw new InvalidResponse();
  }
  const used = new Set<string>();
  function lookup(id: string) {
    used.add(id);
    return index.get(id);
  }
  const species = lookup(origin.species.speciesId);
  const background = lookup(origin.background.backgroundId);
  const sets = definitions.filter((entry) => entry.type === "rule-set");
  const [set] = sets;
  if (
    species?.type !== "species" ||
    background?.type !== "background" ||
    sets.length !== 1 ||
    !set
  )
    throw new InvalidResponse();
  used.add(set.id);
  const links = set.data.rules;
  const maximum = lookup(links.abilityScoreMaximum);
  const hp = lookup(links.hitPoints);
  const ac = lookup(links.armorClass);
  const initiative = lookup(links.initiative);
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
    if (lookup(classId)?.type !== "class") throw new InvalidResponse();
    if (!selections?.feat) return { id, classId };
    const feat = selections.feat;
    if (lookup(feat.featId)?.type !== "feat") throw new InvalidResponse();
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
  const [first, ...rest] = levels;
  const history = [
    level(first),
    ...rest.map((row) => ({
      ...level(row),
      hitPointRoll: row.hitPointRoll,
      hitPointRollAdjustment: row.hitPointRollAdjustment,
    })),
  ] as const;
  let armored = false;
  const inventory = items.map(
    ({
      id,
      definitionId,
      origin,
      equipped,
      attuned,
      quantity,
      basis,
      equipmentBasis,
      localName,
    }) => {
      const definition = lookup(definitionId);
      if (definition?.type !== "item" || definition.origin !== origin)
        throw new InvalidResponse();
      if (
        equipmentBasis &&
        !("speedBonusFeet" in definition.data.effects) &&
        !("armorClass" in definition.data.effects) &&
        !("armorClassBonus" in definition.data.effects)
      )
        throw new InvalidResponse();
      if (
        definition.data.stackable
          ? !basis || equipped || attuned
          : basis || quantity !== 1
      )
        throw new InvalidResponse();
      if (equipped && "armorClass" in definition.data.effects) {
        if (armored) throw new InvalidResponse();
        armored = true;
      }
      return {
        id,
        quantity,
        definitionId,
        ...(basis ? { basis } : {}),
        ...(equipmentBasis ? { equipmentBasis, attuned } : {}),
        ...(localName ? { localName } : {}),
        name: definition.data.name,
      };
    },
  );
  const result = {
    itemOptions,
    inventory,
    name: character.name,
    spells: levels.flatMap(({ classId, selections }) =>
      (selections?.spells ?? []).map((grant) => {
        const source = lookup(classId);
        const spell = lookup(grant.spellId);
        if (
          source?.type !== "class" ||
          !source.data.name ||
          spell?.type !== "spell"
        )
          throw new InvalidResponse();
        return {
          ...grant,
          classId,
          className: source.data.name,
          name: spell.data.name,
          rank: spell.data.rank,
          edition: spell.edition,
        };
      }),
    ),
    ...(character.portraitId === "00000000-0000-4000-8000-000000000101"
      ? { portraitUrl: portrait }
      : {}),
    ...(character.illustrationId === "00000000-0000-4000-8000-000000000102"
      ? { illustrationUrl: illustration }
      : {}),
    input: {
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
      items: items.map(({ id, definitionId, equipped }) => ({
        id,
        definitionId,
        equipped,
      })),
      itemDefinitions: definitions
        .filter((d) => d.type === "item")
        .map((d) => ({ id: d.id, ...d.data.effects })),
    },
  };
  if (used.size !== index.size) throw new InvalidResponse();
  return result;
}

type Access =
  | { kind: "expired" | "denied" }
  | { kind: "empty" | "multiple"; deadline: number }
  | { kind: "sheet"; reference: string; deadline: number };
export function personalCharacter({
  session,
  target,
  notify,
}: {
  session: string;
  target?: string;
  notify: (result: Access) => void;
}): CharacterSource {
  let countKey: string | null = null;
  const access = [
    session,
    () => target,
    () => countKey,
    (kind: "denied" | "expired") => {
      if (kind === "denied") clearCounts(session, target);
      notify({ kind });
    },
  ] as const;
  return {
    counts: countAdapter(...access),
    equipment: equipmentAdapter(...access),
    scope: [session, target ?? "entry", crypto.randomUUID()],
    async read(signal) {
      try {
        const nonce = currentNonce();
        const original = localStorage.getItem(accessKey);
        if (original !== null && original !== session) {
          notify({ kind: "expired" });
          throw new CharacterReadError("missing");
        }
        const result = await fetchCharacter(signal, session, target);
        signal.throwIfAborted();
        requireCurrent(nonce);
        if (localStorage.getItem(accessKey) !== original) {
          notify({ kind: "expired" });
          throw new CharacterReadError("missing");
        }
        // A later interaction can have extended this session in another tab.
        // Discard the stale snapshot. Only the current timer or a denial locks access.
        if (result.deadline !== undefined && result.deadline <= Date.now())
          throw new CharacterReadError("unavailable");
        if (result.kind !== "sheet") {
          if (result.kind === "denied" || result.kind === "empty")
            clearCounts(session, target);
          notify(result);
          throw new CharacterReadError("missing");
        }
        target = result.reference;
        const character = mapCharacter(result.dto);
        countKey = result.countKey;
        notify({ kind: "sheet", reference: target, deadline: result.deadline });
        return character;
      } catch (error) {
        if (
          signal.aborted ||
          error instanceof CharacterReadError ||
          (error instanceof DOMException && error.name === "AbortError")
        )
          throw error;
        if (error instanceof InvalidJson)
          throw new CharacterReadError("decode");
        if (error instanceof InvalidCharacter)
          throw new CharacterReadError("integrity");
        if (error instanceof InvalidResponse)
          throw new CharacterReadError("contract");
        if (error instanceof TypeError) throw new CharacterReadError("network");
        if (error instanceof SourceUnavailable)
          throw new CharacterReadError("unavailable");
        throw error;
      }
    },
  };
}
