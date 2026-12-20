import {
  lookupDefinition,
  type Definition,
  type DefinitionReader,
  type HomebrewDefinition,
} from "./rule-context.ts";

export async function readHomebrew(
  reader: DefinitionReader,
  contextId: string,
  id: string,
  type: string,
) {
  const targets: (Definition | HomebrewDefinition)[] = [];
  const path = new Set<string>();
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
      const { own, published } = await lookupDefinition(
        reader,
        contextId,
        targetId,
      );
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
  const { own } = await lookupDefinition(reader, contextId, id);
  const entry = await visit(id, type, own);
  return { entry, targets };
}
