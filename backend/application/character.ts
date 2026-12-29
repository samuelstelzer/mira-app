import { readHomebrew } from "./homebrew.ts";
import {
  readStandardRules,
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
  levels: {
    id: string;
    classId: string;
    hitPointRoll?: number;
    hitPointRollAdjustment?: number;
    selections?: { feat: { id: string; featId: string; selections: Increase } };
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
      level.selections ? [level.selections.feat] : [],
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
  for (const level of levels) {
    await include(level.classId, "class");
    if (level.selections) await include(level.selections.feat.featId, "feat");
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
      reference: string;
      remainingMs: number;
      snapshot: NonNullable<Awaited<ReturnType<typeof readCharacter>>>;
    }
>;
export class SourceUnavailable extends Error {}
