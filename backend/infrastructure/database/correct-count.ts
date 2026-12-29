import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import {
  countDecision,
  type CorrectCount,
  type Outcome,
} from "../../application/correct-count.ts";
import { sessionActive } from "../../application/sign-in.ts";
import { digest } from "../session-secrets.ts";
import { readSnapshot } from "./character.ts";
import { readSession } from "./sign-in.ts";
import type { runtimePool } from "./runtime-pool.ts";

class Expired extends Error {}

export function countStore(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): CorrectCount {
  const db = drizzle(pool);
  return async (request) => {
    const { browser, token, session, target, item, basis, total, operation } =
      request;
    const fingerprint = digest(JSON.stringify([target, item, basis, total]));
    // A concurrent session update, item change or duplicate receipt needs a new snapshot.
    for (let attempt = 0; ; attempt++) {
      try {
        return await db.transaction(
          async (tx) => {
            const current = await readSession(
              tx,
              sql`s.browser_digest=${digest(browser)} AND s.session_digest=${digest(token)} FOR UPDATE OF s`,
            );
            if (
              !current ||
              !sessionActive(current, clock()) ||
              digest("sign-out:" + current.sessionDigest) !== session
            )
              throw new Expired();
            const owner = current.accountId;
            const id = (
              await tx.execute<{ id: string }>(
                sql`SELECT id FROM app.characters WHERE owner_id=${owner} AND encode(sha256(convert_to('character:'||id::text,'UTF8')),'hex')=${target}`,
              )
            ).rows[0]?.id;
            if (!id) return "denied" as const;
            const receipt = (
              await tx.execute<{ fingerprint: string; outcome: Outcome }>(
                sql`SELECT fingerprint,outcome FROM app.count_receipts WHERE owner_id=${owner} AND operation=${operation}`,
              )
            ).rows[0];
            if (receipt)
              return receipt.fingerprint === fingerprint
                ? receipt.outcome
                : ("invalid" as const);
            const snapshot = await readSnapshot(tx, id, owner);
            const decision = countDecision(
              snapshot?.items.find((i) => i.id === item),
              request,
            );
            if (decision === "apply") {
              const result = await tx.execute<{ saved: boolean }>(
                sql`SELECT app.correct_stack(${owner},${id},${item},${total}) AS saved`,
              );
              if (!result.rows[0]?.saved) throw Error("Stack changed");
            }
            const outcome =
              decision === "apply" ? ("saved" as const) : decision;
            await tx.execute(
              sql`INSERT INTO app.count_receipts(owner_id,operation,fingerprint,outcome) VALUES(${owner},${operation},${fingerprint},${outcome})`,
            );
            if (!sessionActive(current, clock())) throw new Expired();
            return outcome;
          },
          { isolationLevel: "repeatable read" },
        );
      } catch (error) {
        if (error instanceof Expired) return "unauthorized";
        const cause =
          error instanceof Error && error.cause ? error.cause : error;
        if (
          attempt >= 3 ||
          !(cause instanceof Error) ||
          !("code" in cause) ||
          !["40001", "23505"].includes(String(cause.code))
        )
          throw error;
      }
    }
  };
}
