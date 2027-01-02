import { randomUUID } from "node:crypto";
import { sql, DrizzleQueryError } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import {
  initialPaperValues,
  selectedRules,
  type CharacterCreation,
} from "../../application/character.ts";
import { sessionActive } from "../../application/sign-in.ts";
import { digest } from "../session-secrets.ts";
import { readSnapshot, versionedSnapshot } from "./character.ts";
import { readSession } from "./sign-in.ts";
import type { runtimePool } from "./runtime-pool.ts";

class InvalidRules extends Error {}
class Expired extends Error {}

export function firstCharacter(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): CharacterCreation {
  const db = drizzle(pool);
  return async ({ browser, token, session, input, checkOnly }) => {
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
        const fingerprint = digest(
          JSON.stringify([
            name,
            Object.entries(baseAbilities).sort(),
            selection ?? { ruleSet: input.ruleSet, version: input.version },
            ...(input.levels
              ? [
                  input.levels.map((l) => [
                    l.id,
                    l.classId,
                    l.hitPointRoll,
                    l.hitPointRollAdjustment,
                    ...(l.hitPointMethod ? [l.hitPointMethod] : []),
                  ]),
                ]
              : []),
            ...(input.recordedMaximum !== undefined ||
            input.language !== undefined
              ? [
                  {
                    recordedMaximum: input.recordedMaximum,
                    language: input.language,
                  },
                ]
              : []),
          ]),
        );
        const prior = (
          await tx.execute<{
            fingerprint: string;
            outcome: string;
            character_id: string | null;
          }>(sql`
          SELECT fingerprint,outcome,character_id FROM app.creation_receipts
          WHERE owner_id=${owner} AND operation=${operation}`)
        ).rows[0];
        if (prior) {
          if (prior.fingerprint !== fingerprint || prior.outcome === "conflict")
            return { kind: "conflict" } as const;
          if (prior.outcome === "rules") return { kind: "rules" } as const;
          const id = prior.character_id;
          if (!id || !(await readSnapshot(tx, id, owner)))
            return { kind: "removed" } as const;
          if (!sessionActive(current, clock())) throw new Expired();
          return {
            kind: "saved",
            reference: digest("character:" + id),
          } as const;
        }
        const occupied = await tx.execute(
          sql`SELECT FROM app.characters WHERE owner_id=${owner} LIMIT 1`,
        );
        if (checkOnly)
          return occupied.rowCount
            ? ({ kind: "conflict" } as const)
            : ({ kind: "absent" } as const);
        async function record(
          outcome: "saved" | "rules" | "conflict",
          id: string | null = null,
        ) {
          await tx.execute(sql`INSERT INTO app.creation_receipts(owner_id,operation,fingerprint,outcome,character_id)
            VALUES(${owner},${operation},${fingerprint},${outcome},${id})`);
        }
        if (occupied.rowCount) {
          await record("conflict");
          return { kind: "conflict" } as const;
        }
        const id = randomUUID();
        try {
          // A rule rejection rolls the character and context back to the
          // savepoint. Keep its outcome even if the response never arrives.
          await tx.transaction(async (creation) => {
            if (!selection) throw new InvalidRules();
            const context = randomUUID();
            const { namespace, version, ruleSet } = selection;
            const available = await creation.execute(
              sql`SELECT FROM compendium.package_entries WHERE namespace=${namespace} AND version=${version} AND entry_id=${ruleSet}`,
            );
            if (!available.rowCount) throw new InvalidRules();
            await creation.execute(
              sql`INSERT INTO app.rule_contexts(id) VALUES(${context})`,
            );
            await creation.execute(
              sql`INSERT INTO app.rule_context_packages(rule_context_id,namespace,version) VALUES(${context},${namespace},${version})`,
            );
            await creation.execute(
              sql`INSERT INTO app.rule_context_rule_sets(rule_context_id,compendium_entry_id) VALUES(${context},${ruleSet})`,
            );
            if (input.levels) {
              const paths = await creation.execute(
                sql`SELECT FROM compendium.package_entries WHERE namespace='paths' AND version='A' LIMIT 1`,
              );
              if (!paths.rowCount) throw new InvalidRules();
              await creation.execute(
                sql`INSERT INTO app.rule_context_packages(rule_context_id,namespace,version) VALUES(${context},'paths','A')`,
              );
            }
            const data = JSON.stringify({
              kind: "partial",
              ...initialPaperValues(input),
              baseAbilities,
              levels: input.levels,
            });
            await creation.execute(sql`INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version,creation_id,creation_digest)
 VALUES(${id},${owner},${context},${name},${data}::jsonb,2,${operation},${fingerprint})`);
            try {
              if (!(await versionedSnapshot(creation, id, owner)))
                throw new InvalidRules();
            } catch (error) {
              if (error instanceof DrizzleQueryError) throw error;
              throw new InvalidRules();
            }
          });
        } catch (error) {
          if (!(error instanceof InvalidRules)) throw error;
          await record("rules");
          return { kind: "rules" } as const;
        }
        await record("saved", id);
        if (!sessionActive(current, clock())) throw new Expired();
        return { kind: "saved", reference: digest("character:" + id) } as const;
      });
    } catch (error) {
      if (error instanceof Expired) return { kind: "unauthorized" };
      throw error;
    }
  };
}
