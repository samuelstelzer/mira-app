export interface Definition {
  identity: { id: string; type: string; edition: string | null };
  version: { namespace: string; version: string };
  data: Record<string, unknown>;
}
export interface RuleContextReader {
  selected(
    contextId: string,
  ): Promise<{ id: string; revision: number } | undefined>;
  find(contextId: string, id: string): Promise<Definition | undefined>;
}

export async function requireDefinition(
  reader: RuleContextReader,
  contextId: string,
  id: string,
  type: string,
) {
  const entry = await reader.find(contextId, id);
  if (!entry) throw new Error("Pflichtdefinition fehlt");
  if (entry.identity.type !== type) throw new Error("Falscher Definitionstyp");
  return entry;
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
