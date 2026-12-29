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
  localStorage.removeItem(playKey(session, reference));
}
function submittedEnd(marker: string | null | undefined) {
  if (!marker) return;
  const parts = /^(rejected:)?finish:([a-f0-9]{64}):([a-f0-9]{64}):(\d+)$/.exec(
    marker,
  );
  if (!parts?.[2] || !parts[3]) return;
  const end = Number(parts[4]);
  if (!Number.isFinite(new Date(end).getTime())) return;
  return {
    rejected: !!parts[1],
    operation: parts[2],
    transition: parts[3],
    end,
  };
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
  return {
    discardConflict(marker) {
      if (!target || localStorage.getItem(accessKey) !== session) return;
      const key = playKey(session, target);
      if (localStorage.getItem(key) === marker) localStorage.removeItem(key);
    },
    async savePlay(start, signal, retry, change) {
      const endedAt = change?.endedAt;
      const operation =
        endedAt !== undefined && change
          ? `finish:${start}:${change.transition}:${endedAt}`
          : (change?.transition ?? start);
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
        endedAt,
      );
      signal.throwIfAborted();
      requireCurrent(nonce);
      if (localStorage.getItem(accessKey) !== session) return "uncertain";
      if (outcome !== "uncertain" && localStorage.getItem(key) === operation) {
        if (outcome === "rejected" && endedAt !== undefined)
          localStorage.setItem(key, "rejected:" + operation);
        else localStorage.removeItem(key);
      }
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
        const observed = submittedPlay(session);
        const submitted = target
          ? observed.get(playKey(session, target))
          : [...observed.values()].find((value) => submittedEnd(value));
        const checkFinish = submittedEnd(submitted)?.operation;
        const result = await fetchCharacter(
          signal,
          session,
          target,
          checkFinish,
        );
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
          notify(result);
          throw new CharacterReadError("missing");
        }
        const key = playKey(session, result.reference);
        const pending = observed.get(key) ?? null;
        // A peer submitted or resolved work after this read began. Recheck before reconciling.
        if (localStorage.getItem(key) !== pending)
          throw new CharacterReadError("unavailable");
        target = result.reference;
        const intent = submittedEnd(pending);
        if (intent && intent.operation !== checkFinish)
          throw new CharacterReadError("unavailable");
        const character = mapCharacter(result.dto);
        notify({ kind: "sheet", reference: target, deadline: result.deadline });
        const { operation, timing, lastTransition, finished } = result.play;
        const recorded =
          result.checkedFinish ??
          (finished?.operation === intent?.operation ? finished : undefined);
        if (intent && recorded && pending) {
          const confirmed =
            recorded.transition === intent.transition &&
            recorded.endedAt === intent.end;
          if (confirmed) localStorage.removeItem(key);
          return {
            ...character,
            play: {
              ...result.play,
              pending: false,
              finishResult: {
                number: recorded.number,
                chosen: intent.end,
                endedAt: recorded.endedAt,
                confirmed,
              },
              ...(confirmed ? {} : { finishConflict: pending }),
            },
          };
        }
        const end = intent?.end;
        const repeatFinish =
          timing &&
          intent &&
          !intent.rejected &&
          end !== undefined &&
          end >= timing.since.getTime() &&
          end <= timing.timeline.observedAt &&
          intent.operation === operation &&
          intent.transition === timing.transition;
        const repeat =
          !!repeatFinish || pending === (timing?.transition ?? operation);
        const saved =
          timing && (pending === operation || pending === lastTransition);
        if (pending && !repeat) localStorage.removeItem(key);
        return {
          ...character,
          play: {
            ...result.play,
            ...(repeatFinish ? { pendingEnd: end } : {}),
            ...(!repeat && intent && timing && intent.operation === operation
              ? { rejectedEnd: intent.end }
              : {}),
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
