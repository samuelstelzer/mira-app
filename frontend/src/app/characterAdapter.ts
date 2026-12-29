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
import {
  accessKey,
  currentNonce,
  requireCurrent,
} from "@/app/api/browserSignOut";
import portrait from "@mondwacht/mira.png";
import illustration from "@mondwacht/reise.png";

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
    if (!selections) return { id, classId };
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
  return {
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
          notify(result);
          throw new CharacterReadError("missing");
        }
        target = result.reference;
        notify({ kind: "sheet", reference: target, deadline: result.deadline });
        return mapCharacter(result.dto);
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
        throw new CharacterReadError("unavailable");
      }
    },
  };
}
