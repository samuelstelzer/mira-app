import { sql } from "drizzle-orm";
import { Value } from "typebox/value";
import { readHomebrew } from "../../application/homebrew.ts";
import { requireDefinition } from "../../application/rule-context.ts";
import { stackData } from "../character-contract.ts";
import { digest } from "../session-secrets.ts";
import { contextReader } from "./rule-context.ts";

export async function stackOptions(
  db: Parameters<typeof contextReader>[0],
  character: string,
  owner: string,
) {
  const { rows } = await db.execute<{
    context: string;
    revision: string;
    id: string;
    origin: "homebrew" | "compendium";
  }>(sql`
    SELECT r.id AS context,r.revision,d.id,d.origin
    FROM app.characters c JOIN app.rule_contexts r ON c.rule_context_id=r.id
    CROSS JOIN LATERAL (
      SELECT id::text,'homebrew' AS origin FROM homebrew.entries
      WHERE rule_context_id=r.id AND type='item' AND data @> '{"stackable":true}'
      UNION ALL
      SELECT e.entry_id,'compendium' FROM app.rule_context_packages p
      JOIN compendium.package_entries e USING(namespace,version) JOIN compendium.entry_identities i ON i.id=e.entry_id
      WHERE p.rule_context_id=r.id AND i.type='item' AND e.data @> '{"stackable":true}'
    ) d WHERE c.id=${character} AND c.owner_id=${owner} ORDER BY d.id`);
  const reader = contextReader(db);
  const options = [];
  for (const { context, revision, id, origin } of rows) {
    const definition =
      origin === "homebrew"
        ? (await readHomebrew(reader, context, id, "item")).entry
        : await requireDefinition(reader, context, id, "item");
    if (!Value.Check(stackData, definition.data)) continue;
    const edition =
      "identity" in definition ? definition.identity.edition : undefined;
    if (origin === "compendium" && !edition) continue;
    options.push({
      id,
      origin,
      ...(edition ? { edition } : {}),
      translations: definition.data.translations,
      basis: digest(
        JSON.stringify([
          owner,
          character,
          context,
          revision,
          origin,
          definition,
        ]),
      ),
    });
  }
  return options;
}
