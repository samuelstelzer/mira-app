import { parseHomebrew } from "../compendium/homebrew.ts";
import type { HomebrewReader } from "../../application/homebrew.ts";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import type {
  RuleContextReader,
  Definition,
} from "../../application/rule-context.ts";

export function contextReader(
  db: Pick<ReturnType<typeof drizzle>, "execute">,
): RuleContextReader & HomebrewReader {
  return {
    async own(contextId, id) {
      const result = await db.execute(sql`
 SELECT id,rule_context_id AS "contextId",revision,type,source,data
 FROM homebrew.entries WHERE rule_context_id=${contextId} AND id::text=${id}`);
      const row = result.rows[0];
      if (!row) return;
      const { source, ...fields } = row;
      const entry = parseHomebrew(source === null ? fields : row);
      const links = await db.execute<{
        targetId: string;
        relationship: string;
        expectedType: string;
        origin: "homebrew" | "compendium";
      }>(sql`
 SELECT coalesce(compendium_entry_id,homebrew_entry_id::text) AS "targetId",
 CASE WHEN homebrew_entry_id IS NULL THEN 'compendium' ELSE 'homebrew' END AS origin,
 relationship,expected_type AS "expectedType"
 FROM homebrew.entry_references WHERE source_id=${id}`);
      if (links.rows.length !== entry.references.length)
        throw new Error("Unvollständige Pflichtbeziehungen");
      const references = entry.references.map((ref) => {
        const link = links.rows.find(
          (r) =>
            r.targetId === ref.targetId &&
            r.relationship === ref.relationship &&
            r.expectedType === ref.expectedType,
        );
        if (!link) throw new Error("Abweichende Pflichtbeziehung");
        return link;
      });
      return { ...entry, references };
    },
    async selected(contextId) {
      const result = await db.execute<{ revision: number; id: string }>(sql`
 SELECT c.revision,s.compendium_entry_id AS id FROM app.rule_contexts c
 JOIN app.rule_context_rule_sets s ON s.rule_context_id=c.id WHERE c.id=${contextId}`);
      return result.rows[0];
    },
    async find(contextId, id) {
      const result = await db.execute<Definition & Record<string, unknown>>(sql`
 SELECT json_build_object('id',i.id,'type',i.type,'edition',i.edition) AS identity,
 json_build_object('namespace',e.namespace,'version',e.version) AS version,e.data
 FROM app.rule_context_packages p
 JOIN compendium.package_entries e USING(namespace,version)
 JOIN compendium.entry_identities i ON i.id=e.entry_id
 WHERE p.rule_context_id=${contextId} AND e.entry_id=${id}`);
      if (result.rows.length > 1) throw new Error("Mehrdeutige Definition");
      return result.rows[0];
    },
  };
}

export async function withRuleContext<T>(
  read: (reader: RuleContextReader & HomebrewReader) => Promise<T>,
) {
  const password = process.env.MIRA_DB_PASSWORD;
  if (!password) throw new Error("MIRA_DB_PASSWORD fehlt");
  const port = Number(process.env.MIRA_DB_PORT ?? 55432);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Ungültiger MIRA_DB_PORT");
  const client = new Client({
    host: "127.0.0.1",
    port,
    database: "mira",
    user: "mira_app",
    password,
  });
  try {
    await client.connect();
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const result = await read(contextReader(drizzle(client)));
    await client.query("COMMIT");
    return result;
  } finally {
    await client.end();
  }
}
