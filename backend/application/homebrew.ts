import type { Definition, RuleContextReader } from "./rule-context.ts";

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
export interface HomebrewReader extends Pick<RuleContextReader, "find"> {
  own(contextId: string, id: string): Promise<HomebrewDefinition | undefined>;
}

export async function readHomebrew(
  reader: HomebrewReader,
  contextId: string,
  id: string,
  type: string,
) {
  const targets: (Definition | HomebrewDefinition)[] = [];
  const path = new Set<string>();
  async function lookup(id: string) {
    const own = await reader.own(contextId, id);
    const published = await reader.find(contextId, id);
    if (own && published) throw new Error("Mehrdeutige Definition");
    return { own, published };
  }

  async function visit(
    id: string,
    type: string,
    entry: HomebrewDefinition | undefined,
  ): Promise<HomebrewDefinition> {
    if (path.has(id)) throw new Error("Zyklischer Verweis");
    path.add(id);

    if (!entry || entry.contextId !== contextId)
      throw new Error("Pflichtdefinition fehlt");
    if (entry.type !== type) throw new Error("Falscher Definitionstyp");
    for (const { origin, targetId, expectedType } of entry.references) {
      const { own, published } = await lookup(targetId);
      if (origin === "homebrew") {
        targets.push(await visit(targetId, expectedType, own));
      } else {
        if (!published) throw new Error("Pflichtdefinition fehlt");
        if (published.identity.type !== expectedType)
          throw new Error("Falscher Definitionstyp");
        targets.push(published);
      }
    }
    path.delete(id);
    return entry;
  }
  const { own } = await lookup(id);
  const entry = await visit(id, type, own);
  return { entry, targets };
}
