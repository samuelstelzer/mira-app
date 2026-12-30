import { discardResources, resourceWork } from "@/app/api/resourceWork";
import type { CastingGrant } from "@mira/character-mechanics";
import {
  CharacterReadError,
  type CharacterSource,
} from "@/features/character-sheet";
import {
  fetchCharacter,
  postPlay,
  InvalidResponse,
  InvalidCharacter,
  InvalidJson,
  SourceUnavailable,
  type CharacterDto,
} from "@/app/api/character";
import {
  accessKey,
  playKey,
  submittedPlay,
  currentNonce,
  requireCurrent,
} from "@/app/api/browserSignOut";
import portrait from "@mondwacht/mira.png";
import illustration from "@mondwacht/reise.png";

function mapCharacter({ character, items, definitions }: CharacterDto) {
  const { origin, levels, baseAbilities } = character;
  const index = new Map(definitions.map((entry) => [entry.id, entry]));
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
  const table = links.multiclassSpellSlots
    ? lookup(links.multiclassSpellSlots)
    : undefined;
  if (
    links.multiclassSpellSlots &&
    (table?.type !== "rule" || table.data.mechanic !== "multiclassSpellSlots")
  )
    throw new InvalidResponse();
  const casting: CastingGrant[] = [];
  const slotSources = [];
  const subclasses = new Set<string>();
  for (const { classId, selections } of levels) {
    const id = selections?.subclass;
    if (!id) continue;
    const subclass = lookup(id);
    if (
      subclasses.has(classId) ||
      subclass?.type !== "subclass" ||
      subclass.data.classId !== classId
    )
      throw new InvalidResponse();
    subclasses.add(classId);
  }
  for (const source of definitions) {
    if (source.type !== "class" && source.type !== "subclass") continue;
    const { casting: grant, name } = source.data;
    if (!grant) continue;
    const feature = lookup(grant.featureId);
    if (!name || feature?.type !== "feature") throw new InvalidResponse();
    const { mechanic, recovery } = feature.data;
    const { levelFrom, spellSlots, casterLevelContribution } = grant;
    const base = {
      sourceId: source.id,
      classId: source.type === "class" ? source.id : source.data.classId,
      levelFrom,
      spellSlots,
    };
    if (mechanic === "spellcasting" && casterLevelContribution)
      casting.push({ ...base, mechanic, casterLevelContribution });
    else if (mechanic === "pactMagic" && !casterLevelContribution)
      casting.push({ ...base, mechanic });
    else throw new InvalidResponse();
    slotSources.push({
      id: source.id,
      name,
      edition: source.edition,
      recovery,
    });
  }
  for (const { pactSourceId } of character.slotBalances ?? []) {
    if (
      pactSourceId &&
      !casting.some(
        (grant) =>
          grant.sourceId === pactSourceId && grant.mechanic === "pactMagic",
      )
    )
      throw new InvalidResponse();
  }
  for (const pool of character.counters ?? []) {
    if (
      pool.unit === "points" &&
      !levels.some((l) => l.classId === pool.sourceId)
    )
      throw new InvalidResponse();
    if (
      pool.links.some(
        (link) => link.itemId && !items.some((item) => item.id === link.itemId),
      )
    )
      throw new InvalidResponse();
  }
  for (const { classId, die } of character.hitDice ?? []) {
    const source = lookup(classId);
    if (
      source?.type !== "class" ||
      source.data.hitDie !== die ||
      !levels.some((l) => l.classId === classId)
    )
      throw new InvalidResponse();
  }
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
  const result = {
    name: character.name,
    counters: character.counters,
    diceSources: definitions
      .filter((d) => d.type === "class")
      .map((d) => ({ id: d.id, name: d.data.name, edition: d.edition })),
    hitDiceRecovery: character.hitDiceRecovery,
    hitDice: character.hitDice,
    slotSources,
    slotBalances: character.slotBalances,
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
      ...(casting.length ? { casting } : {}),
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
        ...(table?.type === "rule" &&
        table.data.mechanic === "multiclassSpellSlots"
          ? { multiclassSpellSlots: table.data.progression }
          : {}),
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
        const definition = lookup(definitionId);
        if (definition?.type !== "item" || definition.origin !== origin)
          throw new InvalidResponse();
        if (equipped && "armorClass" in definition.data) {
          if (armored) throw new InvalidResponse();
          armored = true;
        }
        return { id, definitionId, equipped };
      }),
      itemDefinitions: definitions
        .filter((d) => d.type === "item")
        .map((d) => ({ id: d.id, ...d.data })),
    },
  };
  if (used.size !== index.size) throw new InvalidResponse();
  return result;
}

type Access =
  | { kind: "expired" | "denied" }
  | { kind: "empty" | "multiple"; deadline: number }
  | { kind: "sheet"; reference: string; deadline: number };
export function discardPlay(session: string, reference: string) {
  discardResources(session, reference);
  localStorage.removeItem(playKey(session, reference));
}

export function personalCharacter({
  session,
  target,
  notify,
}: {
  session: string;
  target?: string;
  notify: (result: Access) => void;
}): CharacterSource {
  let generation = 0;
  const resources = resourceWork(
    session,
    () => target,
    (kind) => notify({ kind }),
    () => {
      generation++;
    },
  );
  return {
    resources,
    async savePlay(start, signal, retry, change) {
      const operation = change?.transition ?? start;
      if (!target || localStorage.getItem(accessKey) !== session) {
        notify({ kind: "expired" });
        return "rejected";
      }
      const nonce = currentNonce();
      const key = playKey(session, target);
      signal.throwIfAborted();
      const pending = localStorage.getItem(key);
      if (retry || pending !== null) {
        if (pending !== operation) return "uncertain";
      } else localStorage.setItem(key, operation);
      const outcome = await postPlay(
        session,
        target,
        start,
        change,
        AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      );
      signal.throwIfAborted();
      requireCurrent(nonce);
      if (localStorage.getItem(accessKey) !== session) return "uncertain";
      if (outcome !== "uncertain" && localStorage.getItem(key) === operation)
        localStorage.removeItem(key);
      if (outcome === "expired" || outcome === "denied") {
        notify({ kind: outcome });
        return "rejected";
      }
      return outcome;
    },
    scope: [session, target ?? "entry", crypto.randomUUID()],
    async read(signal) {
      try {
        const nonce = currentNonce();
        const original = localStorage.getItem(accessKey);
        if (original !== null && original !== session) {
          notify({ kind: "expired" });
          throw new CharacterReadError("missing");
        }
        const before = generation;
        const observed = submittedPlay(session);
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
          if (target && result.kind === "denied") discardPlay(session, target);
          if (result.kind === "empty") discardResources(session);
          notify(result);
          throw new CharacterReadError("missing");
        }
        const key = playKey(session, result.reference);
        const pending = observed.get(key) ?? null;
        // A peer submitted or resolved work after this read began. Recheck before reconciling.
        if (generation !== before || localStorage.getItem(key) !== pending)
          throw new CharacterReadError("unavailable");
        target = result.reference;
        const character = mapCharacter(result.dto);
        notify({ kind: "sheet", reference: target, deadline: result.deadline });
        const { operation, timing, lastTransition } = result.play;
        const repeat = pending === (timing?.transition ?? operation);
        const saved =
          timing && (pending === operation || pending === lastTransition);
        if (pending && !repeat) localStorage.removeItem(key);
        return {
          ...character,
          play: {
            ...result.play,
            ...(pending && !repeat && !saved ? { changed: true } : {}),
            pending: repeat,
          },
        };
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
