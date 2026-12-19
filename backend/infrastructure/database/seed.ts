import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { withOwner } from "./owner.ts";
import { contextReader } from "./rule-context.ts";
import { readStandardRules } from "../../application/rule-context.ts";

export class SelectionConflict extends Error {}

export async function seedContext(
  id: string,
  version: string,
  ruleSet: string,
) {
  await withOwner(async (client) => {
    await drizzle(client).transaction(async (tx) => {
      const inserted = await tx.execute(sql`
        INSERT INTO app.rule_contexts(id) VALUES (${id}) ON CONFLICT DO NOTHING`);
      if (inserted.rowCount) {
        await tx.execute(sql`
          INSERT INTO app.rule_context_packages(rule_context_id,namespace,version)
          VALUES (${id},'core',${version})`);
        await tx.execute(sql`
          INSERT INTO app.rule_context_rule_sets(rule_context_id,compendium_entry_id)
          VALUES (${id},${ruleSet})`);
      } else {
        const packages = await tx.execute(sql`
          SELECT namespace,version FROM app.rule_context_packages WHERE rule_context_id=${id}`);
        if (
          packages.rows.length !== 1 ||
          packages.rows[0]?.namespace !== "core" ||
          packages.rows[0].version !== version
        )
          throw new SelectionConflict();
      }
      const rules = await readStandardRules(contextReader(tx), id);
      if (rules.ruleSet.identity.id !== ruleSet) throw new SelectionConflict();
    });
  });
}
