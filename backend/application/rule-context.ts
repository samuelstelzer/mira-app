export interface Definition {
  identity: { id: string; type: string; edition: string | null };
  version: { namespace: string; version: string };
  data: Record<string, unknown>;
}
export interface HomebrewDefinition {
  id: string;
  contextId: string;
  type: string;
  revision: number;
  source?: { sourceDefinitionId: string; contentHash: string };
  data: Record<string, unknown>;
  references: {
    origin: "homebrew" | "compendium";
    targetId: string;
    expectedType: string;
  }[];
}
export interface DefinitionReader {
  find(contextId: string, id: string): Promise<Definition | undefined>;
  own(contextId: string, id: string): Promise<HomebrewDefinition | undefined>;
}
export interface RuleContextReader extends DefinitionReader {
  selected(
    contextId: string,
  ): Promise<{ id: string; revision: number } | undefined>;
}

export async function lookupDefinition(
  reader: DefinitionReader,
  contextId: string,
  id: string,
) {
  const own = await reader.own(contextId, id);
  const published = await reader.find(contextId, id);
  if (own && published) throw new Error("Mehrdeutige Definition");
  return { own, published };
}

export async function requireDefinition(
  reader: DefinitionReader,
  contextId: string,
  id: string,
  type: string,
) {
  const { published: entry } = await lookupDefinition(reader, contextId, id);
  if (!entry) throw new Error("Pflichtdefinition fehlt");
  if (entry.identity.type !== type) throw new Error("Falscher Definitionstyp");
  return entry;
}

/** Resolve one publication per citation, in source order, on the caller's reader. */
export async function readSpell(
  reader: DefinitionReader,
  contextId: string,
  id: string,
) {
  const spell = await requireDefinition(reader, contextId, id, "spell");
  const { sources = [] } = spell.data;
  if (!Array.isArray(sources)) throw new Error("Ungültige Fundstellen");
  const publications: Definition[] = [];
  for (const source of sources) {
    if (typeof source?.publicationId !== "string" || !source.publicationId)
      throw new Error("Publikationsverweis fehlt");
    const publication = await requireDefinition(
      reader,
      contextId,
      source.publicationId,
      "publication",
    );
    if (source.material) {
      const { translations } = publication.data;
      const languages =
        source.material.publishedTranslationDe === undefined
          ? ["en"]
          : ["en", "de"];
      for (const language of languages) {
        const title =
          translations &&
          typeof translations === "object" &&
          Reflect.get(translations, language);
        if (typeof title?.revision !== "string" || !title.revision.trim())
          throw new Error("Publikationsrevision fehlt");
      }
    }
    publications.push(publication);
  }
  return { spell, publications };
}

export async function readStandardRules(
  reader: RuleContextReader,
  contextId: string,
) {
  const selection = await reader.selected(contextId);
  if (!selection) throw new Error("Regelsatz fehlt");
  const ruleSet = await requireDefinition(
    reader,
    contextId,
    selection.id,
    "rule-set",
  );
  const rules = ruleSet.data.rules;
  if (
    !rules ||
    typeof rules !== "object" ||
    !("abilityScoreMaximum" in rules) ||
    typeof rules.abilityScoreMaximum !== "string"
  )
    throw new Error("GR01-Verweis fehlt");
  const rule = await requireDefinition(
    reader,
    contextId,
    rules.abilityScoreMaximum,
    "rule",
  );
  const { mechanic, default: value } = rule.data;
  if (
    mechanic !== "abilityScoreMaximum" ||
    typeof value !== "number" ||
    !Number.isFinite(value)
  )
    throw new Error("Ungültige GR01");
  return {
    revision: selection.revision,
    ruleSet,
    abilityScoreMaximum: {
      ...rule,
      data: { ...rule.data, mechanic, default: value },
    },
  };
}
