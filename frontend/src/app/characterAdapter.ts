import { discardResources, resourceWork } from "@/app/api/resourceWork";
import type { CastingGrant } from "@mira/character-mechanics";
import {
  CharacterReadError,
  type CharacterSource,
  type FirstSaveInput,
  type SavedEntryViewModel,
} from "@/features/character-sheet";
import {
  fetchCharacter,
  postCharacter,
  patchCharacter,
  storedCreation,
  postPlay,
  InvalidResponse,
  InvalidCharacter,
  InvalidJson,
  SourceUnavailable,
  type CharacterDto,
} from "@/app/api/character";
import {
  accessKey,
  damageAtRequest,
  hasCreation,
  reserveCreation,
  pendingCreation,
  playKey,
  submittedPlay,
  submittedCorrections,
  currentNonce,
  requireCurrent,
} from "@/app/api/browserSignOut";
import { protectedInput } from "@/app/api/protectedInput";
import portrait from "@mondwacht/mira.png";
import { damageTab } from "@/app/api/damage";
import illustration from "@mondwacht/reise.png";

function mapCharacter({
  character,
  items,
  definitions,
  originOptions,
  classOptions,
}: CharacterDto) {
  const index = new Map(definitions.map((entry) => [entry.id, entry]));
  const used = new Set<string>();
  function lookup(id: string) {
    used.add(id);
    return index.get(id);
  }
  const sets = definitions.filter((entry) => entry.type === "rule-set");
  const [set] = sets;
  if (sets.length !== 1 || !set) throw new InvalidResponse();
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
  const origin = character.origin;
  const species = origin && lookup(origin.speciesId);
  const background = origin && lookup(origin.backgroundId);
  if (origin) {
    if (species?.type !== "species" || background?.type !== "background")
      throw new InvalidResponse();
    if (
      origin.creationRules === "2014" &&
      (species.edition === "2024" || background.edition === "2024")
    )
      throw new InvalidResponse();
    if (origin.featId) {
      const feat = lookup(origin.featId);
      if (feat?.type !== "feat" || !("originFeat" in feat.data))
        throw new InvalidResponse();
    }
    if (
      originOptions &&
      [origin.speciesId, origin.backgroundId, origin.featId].some(
        (id) => id && !originOptions.some((option) => option.id === id),
      )
    )
      throw new InvalidResponse();
  }
  if ("kind" in character) {
    for (const level of character.levels ?? []) {
      const entry = lookup(level.classId);
      if (
        level.selections?.feat &&
        lookup(level.selections.feat.featId)?.type !== "feat"
      )
        throw new InvalidResponse();
      if (
        entry?.type !== "class" ||
        !classOptions?.some(
          (c) => c.id === level.classId && c.hitDie === entry.data.hitDie,
        ) ||
        (typeof level.hitPointRoll === "number" &&
          level.hitPointRoll > entry.data.hitDie)
      )
        throw new InvalidResponse();
    }
    if (items.length || used.size !== index.size) throw new InvalidResponse();
    return {
      ...character,
      levels: character.levels?.map(({ selections, ...row }) => ({
        ...row,
        feat: selections?.feat && {
          id: selections.feat.id,
          featId: selections.feat.featId,
          ...selections.feat.selections,
        },
      })),
      originOptions,
      classOptions,
      ...(classOptions
        ? {
            gainRule: {
              id: hp.id,
              firstLevel: hp.data.firstLevel,
              ability: hp.data.ability,
              gainMinimum: hp.data.gainMinimum,
            },
          }
        : {}),
      initiative: initiative.data.ability,
      edition: set.edition,
    };
  }
  const { levels, baseAbilities } = character;
  if (
    !origin ||
    species?.type !== "species" ||
    background?.type !== "background"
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
    if (!id || classId === "core:class:ranger:2024") continue;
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
  function level(row: (typeof levels)[number]) {
    const { id, classId, selections, specialization } = row;
    const levelClass = lookup(classId);
    if (
      levelClass?.type !== "class" ||
      ("hitPointRoll" in row &&
        row.hitPointRoll !== "unknown" &&
        row.hitPointRoll > levelClass.data.hitDie)
    )
      throw new InvalidResponse();
    if (!selections?.feat) return { id, classId, specialization };
    const feat = selections.feat;
    if (lookup(feat.featId)?.type !== "feat") throw new InvalidResponse();
    return {
      id,
      classId,
      specialization,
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
      hitPointMethod: row.hitPointMethod,
      hitPointRoll: row.hitPointRoll,
      hitPointRollAdjustment: row.hitPointRollAdjustment,
    })),
  ] as const;
  let armored = false;
  const result = {
    name: character.name,
    ...(classOptions ? { classOptions } : {}),
    ...(character.training ? { training: character.training } : {}),
    ...(originOptions ? { origin, originOptions } : {}),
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
      health: character.health,
      hitPointBonus: character.hitPointBonus,
      baseAbilities,
      armorAdjustment: character.armorAdjustment,
      ...(casting.length ? { casting } : {}),
      creationRules: origin.creationRules,
      species: {
        id: species.id,
        speedFeet: species.data.speedFeet,
        ...(origin.creationRules === "2014"
          ? { abilityScoreIncrease: origin.increases }
          : {}),
      },
      background: {
        id: background.id,
        abilityScoreIncrease:
          origin.creationRules === "2024" ? origin.increases : {},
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
  | {
      kind: "recheck";
      references: string[];
      excluded: string[];
      sole?: string | null;
    }
  | { kind: "expired" | "denied"; reference?: string }
  | { kind: "empty" | "multiple"; deadline: number; excluded?: string[] }
  | {
      kind: "sheet";
      saved: SavedEntryViewModel;
      reference: string;
      deadline: number;
      excluded?: string[];
    };
export function discardPlay(session: string, reference: string) {
  discardResources(session, reference);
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

export function createSheetTab() {
  const tab = damageTab();
  return {
    release: tab.release,
    character: (
      access: Parameters<typeof personalCharacter>[0],
      submissionKey?: (session: string) => string,
    ) => personalCharacter(access, tab, submissionKey),
  };
}
export function personalCharacter(
  {
    session,
    target,
    notify,
  }: {
    session: string;
    target?: string;
    notify: (result: Access) => void;
  },
  tab?: ReturnType<typeof damageTab>,
  submissionKey?: (session: string) => string,
): CharacterSource {
  let generation = 0;
  const resources = resourceWork(
    session,
    () => target,
    (kind) => notify({ kind }),
    () => {
      generation++;
    },
  );
  function submittedCorrection() {
    try {
      return (
        !!target &&
        submittedCorrections(session).some(
          (key) => key.split(":")[4] === target,
        )
      );
    } catch {
      return true;
    }
  }
  const source: CharacterSource = {
    resources,
    observeCorrections(notify) {
      const update = () => notify(submittedCorrection());
      addEventListener("storage", update);
      update();
      return () => removeEventListener("storage", update);
    },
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
      // Recheck synchronously before claiming a finish, even if a storage event
      // from another tab has yet to reach this sheet.
      if (
        endedAt !== undefined &&
        (submittedCorrection() ||
          resources.list().some((item) => item.state !== "draft"))
      )
        return retry ? "uncertain" : "rejected";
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
        const drafts = tab ? await tab.bind(session) : undefined;
        signal.throwIfAborted();
        requireCurrent(nonce);
        target ??= drafts?.target;
        const forget = damageAtRequest(session);
        const before = generation;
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
        function exclude(
          matches: (ref: string) => boolean,
          sole?: string | null,
        ) {
          const change = forget(matches);
          if (change.recheck.length) {
            notify({
              kind: "recheck",
              references: change.recheck,
              excluded: change.removed,
              sole,
            });
            throw new CharacterReadError("unavailable");
          }
          return change.removed;
        }
        let excluded: string[] | undefined;
        if (
          original === session &&
          target === undefined &&
          (result.kind === "empty" || result.kind === "sheet")
        ) {
          excluded = exclude(
            (ref) => ref !== result.reference,
            result.reference ?? null,
          );
        }
        if (result.kind !== "sheet") {
          if (result.kind === "empty") discardResources(session);
          if (result.kind === "denied" && target) {
            discardPlay(session, target);
            exclude((ref) => ref === target);
          }
          notify(
            result.kind === "denied"
              ? { ...result, reference: target }
              : result.kind === "empty"
                ? { ...result, excluded }
                : result,
          );
          throw new CharacterReadError("missing");
        }
        const key = playKey(session, result.reference);
        const pending = observed.get(key) ?? null;
        // A peer submitted or resolved work after this read began. Recheck before reconciling.
        if (generation !== before || localStorage.getItem(key) !== pending)
          throw new CharacterReadError("unavailable");
        target = result.reference;
        const intent = submittedEnd(pending);
        if (intent && intent.operation !== checkFinish)
          throw new CharacterReadError("unavailable");
        const character = mapCharacter(result.dto);
        if (original === session && drafts) {
          source.damage = drafts.open(target, result.damageKey);
          const reference = target;
          const basis = result.basis;

          source.correction = {
            ...drafts.open(
              reference,
              result.damageKey,
              "correction",
              submissionKey?.(session),
            ),
            basis,
            operation: () => crypto.randomUUID(),
            async submit(input) {
              try {
                requireCurrent(nonce);
                if (
                  localStorage.getItem(accessKey) !== session ||
                  !navigator.onLine ||
                  Date.now() >= result.deadline
                )
                  return "blocked";
                const remove = damageAtRequest(session);
                const outcome = await patchCharacter(session, reference, input);
                requireCurrent(nonce);
                if (localStorage.getItem(accessKey) !== session)
                  return "blocked";
                if (outcome === "denied") {
                  const change = remove((ref) => ref === reference);
                  if (change.recheck.length)
                    notify({
                      kind: "recheck",
                      references: change.recheck,
                      excluded: change.removed,
                    });
                  else notify({ kind: "denied", reference });
                  return "blocked";
                }
                if (outcome === "expired") {
                  notify({ kind: "expired" });
                  return "blocked";
                }
                return outcome;
              } catch {
                return "unknown";
              }
            },
          };
        }
        notify({
          kind: "sheet",
          reference: target,
          deadline: result.deadline,
          excluded,
          saved: {
            name: character.name,
            baseAbilities:
              "kind" in character
                ? character.baseAbilities
                : character.input.baseAbilities,
          },
        });
        if ("kind" in character) return character;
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
  return source;
}

export { hasCreation };
export async function saveCharacter(
  session: string,
  input: FirstSaveInput,
  creationKey: (session: string) => string,
  onReserved?: (raw: string) => void,
) {
  const request = { ...input, operation: crypto.randomUUID() };
  let clear;
  let sealed;
  try {
    sealed = await protectedInput(creationKey(session)).encrypt(
      JSON.stringify(request),
    );
    clear = await reserveCreation(session, sealed);
  } catch {
    return "storage" as const;
  }
  if (!clear) return "pending" as const;
  onReserved?.(sealed);
  try {
    currentNonce();
    if (localStorage.getItem(accessKey) !== session) return "unknown" as const;
    if (!navigator.onLine) {
      clear();
      return "offline" as const;
    }
    return await navigator.locks.request(
      "mira-create-character",
      {},
      async () => {
        const current = pendingCreation(session);
        if (!current || current.raw !== sealed) return "unknown" as const;
        const result = await postCharacter(session, request);
        if (result === "absent" || result === "removed")
          return "unknown" as const;
        clear();
        return result;
      },
    );
  } catch {
    return "unknown" as const;
  }
}
export async function reconcileCharacter(
  session: string,
  verifySession: (signal: AbortSignal) => Promise<string | false>,
  signal: AbortSignal,
  creationKey: (session: string) => string,
  original?: string,
) {
  try {
    return await navigator.locks.request(
      "mira-create-character",
      { signal },
      async () => {
        const record = pendingCreation(session, original);
        if (!record) return "settled" as const;
        const active = () => {
          signal.throwIfAborted();
          record.verify();
          if (!navigator.onLine) throw new SourceUnavailable();
        };
        active();
        if ((await verifySession(signal)) !== session)
          return "expired" as const;
        active();
        const snapshot = await fetchCharacter(
          AbortSignal.any([signal, AbortSignal.timeout(15000)]),
          session,
        );
        active();
        if (snapshot.kind === "expired") return "expired" as const;
        if (snapshot.kind === "denied" || snapshot.deadline <= Date.now())
          return "unknown" as const;
        if (snapshot.kind === "sheet") mapCharacter(snapshot.dto);
        const raw = await protectedInput(creationKey(session)).decrypt(
          record.raw,
        );
        const input = storedCreation(raw);
        active();
        let result = await postCharacter(session, input, true, signal);
        active();
        if (result === "absent") {
          if (
            !record.reserved ||
            snapshot.kind !== "empty" ||
            snapshot.deadline <= Date.now()
          )
            return "unknown" as const;
          result = await postCharacter(session, input, false, signal);
          active();
        }
        if (result === "expired") return "expired" as const;
        if (result === "absent" || snapshot.deadline <= Date.now())
          return "unknown" as const;
        record.clear();
        if (typeof result === "object" || result === "removed") return result;
        return { reason: result, input };
      },
    );
  } catch {
    return "unknown" as const;
  }
}
