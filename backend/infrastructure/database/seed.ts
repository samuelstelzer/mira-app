import { parseHomebrew } from "../compendium/homebrew.ts";
import { readHomebrew } from "../../application/homebrew.ts";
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
  shieldId?: string,
) {
  await withOwner(async (client) => {
    await drizzle(client).transaction(async (tx) => {
      await ensureContext(tx, id, version, ruleSet);
      const reader = contextReader(tx);
      if (!shieldId) return;
      const shield = parseHomebrew({
        id: shieldId,
        contextId: id,
        type: "item",
        revision: 1,
        source: {
          sourceDefinitionId: "core:item:missing-shield:2024",
          contentHash: "a".repeat(64),
        },
        data: {
          spells: [{ key: "moonlight", spellId: "core:spell:moonbeam:2024" }],
        },
      });
      const created = await tx.execute(sql`
        INSERT INTO homebrew.entries(id,rule_context_id,type,revision,source,data)
        VALUES (${shield.id},${shield.contextId},${shield.type},${shield.revision},
          ${JSON.stringify(shield.source)}::jsonb,${JSON.stringify(shield.data)}::jsonb)
        ON CONFLICT (id) DO NOTHING`);
      if (created.rowCount) {
        for (const ref of shield.references) {
          await tx.execute(sql`
            INSERT INTO homebrew.entry_references(source_id,compendium_entry_id,relationship,expected_type)
            VALUES (${shield.id},${ref.targetId},${ref.relationship},${ref.expectedType})`);
        }
      }
      await readHomebrew(reader, id, shieldId, "item");
    });
  });
}

export async function ensureContext(
  tx: Pick<ReturnType<typeof drizzle>, "execute">,
  id: string,
  version: string,
  ruleSet: string,
  supplement?: { namespace: string; version: string },
) {
  const selection = [
    { namespace: "core", version },
    ...(supplement ? [supplement] : []),
  ];
  const inserted = await tx.execute(sql`
        INSERT INTO app.rule_contexts(id) VALUES (${id}) ON CONFLICT DO NOTHING`);
  if (inserted.rowCount) {
    for (const pkg of selection)
      await tx.execute(sql`
          INSERT INTO app.rule_context_packages(rule_context_id,namespace,version)
          VALUES (${id},${pkg.namespace},${pkg.version})`);
    await tx.execute(sql`
          INSERT INTO app.rule_context_rule_sets(rule_context_id,compendium_entry_id)
          VALUES (${id},${ruleSet})`);
  } else {
    const packages = await tx.execute(sql`
          SELECT namespace,version FROM app.rule_context_packages WHERE rule_context_id=${id}`);
    if (
      packages.rows.length !== selection.length ||
      selection.some(
        (pkg) =>
          !packages.rows.some(
            (row) =>
              row.namespace === pkg.namespace && row.version === pkg.version,
          ),
      )
    )
      throw new SelectionConflict();
  }
  const reader = contextReader(tx);
  const rules = await readStandardRules(reader, id);
  if (rules.ruleSet.identity.id !== ruleSet) throw new SelectionConflict();
  return Boolean(inserted.rowCount);
}
