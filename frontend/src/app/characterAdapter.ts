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
  InvalidResponse,
  InvalidCharacter,
  InvalidJson,
  SourceUnavailable,
  type CharacterDto,
} from "@/app/api/character";
import {
  accessKey,
  draftsAtRequest,
  hasCreation,
  reserveCreation,
  pendingCreation,
  currentNonce,
  requireCurrent,
} from "@/app/api/browserSignOut";
import { protectedInput } from "@/app/api/protectedInput";
import { countAdapter, equipmentAdapter } from "@/app/api/countStorage";
import portrait from "@mondwacht/mira.png";
import { damageTab } from "@/app/api/damage";
import illustration from "@mondwacht/reise.png";

function mapCharacter({
  character,
  items,
  definitions,
  originOptions,
  classOptions,
  itemOptions,
}: CharacterDto) {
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
    if (used.size !== index.size) throw new InvalidResponse();
    return {
      ...character,
      inventory,
      itemOptions,
      equipment: {
        species:
          species?.type === "species"
            ? { id: species.id, speedFeet: species.data.speedFeet }
            : undefined,
        rules: {
          armorClass: { id: ac.id, unarmored: ac.data.unarmored },
          abilityScoreMaximum: {
            id: maximum.id,
            default: maximum.data.default,
          },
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
  const result = {
    itemOptions,
    inventory,
    name: character.name,
    ...(classOptions ? { classOptions } : {}),
    ...(character.training ? { training: character.training } : {}),
    ...(originOptions ? { origin, originOptions } : {}),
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
  function deny(reference: string, remove: ReturnType<typeof draftsAtRequest>) {
    const change = remove((ref) => ref === reference);
    if (change.recheck.length)
      notify({
        kind: "recheck",
        references: change.recheck,
        excluded: change.removed,
      });
    else notify({ kind: "denied", reference });
  }
  let countKey: string | null = null;
  const access = [
    session,
    () => target,
    () => countKey,
    (
      kind: "denied" | "expired",
      forget: ReturnType<typeof draftsAtRequest>,
    ) => {
      if (kind === "denied" && target) deny(target, forget);
      else notify({ kind });
    },
  ] as const;
  const source: CharacterSource = {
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
        const drafts = tab ? await tab.bind(session) : undefined;
        signal.throwIfAborted();
        requireCurrent(nonce);
        target ??= drafts?.target;
        const forget = draftsAtRequest(session);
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
          if (result.kind === "denied" && target)
            exclude((ref) => ref === target);
          notify(
            result.kind === "denied"
              ? { ...result, reference: target }
              : result.kind === "empty"
                ? { ...result, excluded }
                : result,
          );
          throw new CharacterReadError("missing");
        }
        target = result.reference;
        const character = mapCharacter(result.dto);
        countKey = result.countKey;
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
                const remove = draftsAtRequest(session);
                const outcome = await patchCharacter(session, reference, input);
                requireCurrent(nonce);
                if (localStorage.getItem(accessKey) !== session)
                  return "blocked";
                if (outcome === "denied") {
                  deny(reference, remove);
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
