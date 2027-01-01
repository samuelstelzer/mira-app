import { randomUUID } from "node:crypto";
import { sql, DrizzleQueryError } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import {
  selectedRules,
  type CharacterCreation,
} from "../../application/character.ts";
import { sessionActive } from "../../application/sign-in.ts";
import { digest } from "../session-secrets.ts";
import { readSnapshot } from "./character.ts";
import { readSession } from "./sign-in.ts";
import type { runtimePool } from "./runtime-pool.ts";

class InvalidRules extends Error {}
class Expired extends Error {}

export function firstCharacter(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): CharacterCreation {
  const db = drizzle(pool);
  return async ({ browser, token, session, input }) => {
    try {
      return await db.transaction(async (tx) => {
        const condition = sql`s.browser_digest=${digest(browser)} AND s.session_digest=${digest(token)}`;
        const initial = await readSession(tx, condition);
        if (
          !initial ||
          !sessionActive(initial, clock()) ||
          digest("sign-out:" + initial.sessionDigest) !== session
        )
          throw new Expired();
        const owner = initial.accountId;
        // Share the account lock with suspension. A new statement after the lock
        // sees the winning transaction even when both devices started from empty.
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${owner},1))`,
        );
        const current = await readSession(
          tx,
          sql`${condition} FOR UPDATE OF s`,
        );
        if (
          !current ||
          current.accountId !== owner ||
          !sessionActive(current, clock())
        )
          throw new Expired();
        const { name, baseAbilities, operation } = input;
        const selection = selectedRules(input);
        if (!selection) throw new InvalidRules();
        const fingerprint = digest(
          JSON.stringify([
            name,
            Object.entries(baseAbilities).sort(),
            selection,
          ]),
        );
        const existing = (
          await tx.execute<{ id: string; matches: boolean }>(sql`SELECT id,
 (creation_id=${operation} AND creation_digest=${fingerprint}) AS matches
 FROM app.characters WHERE owner_id=${owner} ORDER BY matches DESC NULLS LAST LIMIT 1`)
        ).rows[0];
        if (existing && !existing.matches) return { kind: "conflict" } as const;
        const id = existing?.id ?? randomUUID();
        if (!existing) {
          const context = randomUUID();
          const { namespace, version, ruleSet } = selection;
          const available = await tx.execute(
            sql`SELECT FROM compendium.package_entries WHERE namespace=${namespace} AND version=${version} AND entry_id=${ruleSet}`,
          );
          if (!available.rowCount) throw new InvalidRules();
          await tx.execute(
            sql`INSERT INTO app.rule_contexts(id) VALUES(${context})`,
          );
          await tx.execute(
            sql`INSERT INTO app.rule_context_packages(rule_context_id,namespace,version) VALUES(${context},${namespace},${version})`,
          );
          await tx.execute(
            sql`INSERT INTO app.rule_context_rule_sets(rule_context_id,compendium_entry_id) VALUES(${context},${ruleSet})`,
          );
          const data = JSON.stringify({ kind: "partial", baseAbilities });
          await tx.execute(sql`INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version,creation_id,creation_digest)
 VALUES(${id},${owner},${context},${name},${data}::jsonb,2,${operation},${fingerprint})`);
        }
        try {
          if (!(await readSnapshot(tx, id, owner))) throw new InvalidRules();
        } catch (error) {
          if (existing || error instanceof DrizzleQueryError) throw error;
          throw new InvalidRules();
        }
        if (!sessionActive(current, clock())) throw new Expired();
        return { kind: "saved", reference: digest("character:" + id) } as const;
      });
    } catch (error) {
      if (error instanceof Expired) return { kind: "unauthorized" };
      if (error instanceof InvalidRules) return { kind: "rules" };
      throw error;
    }
  };
}
