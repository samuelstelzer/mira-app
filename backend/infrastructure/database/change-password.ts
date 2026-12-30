import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import type { PasswordStore } from "../../application/change-password.ts";
import type { runtimePool } from "./runtime-pool.ts";
import { lockedAttempt, readSession } from "./sign-in.ts";

const changedSession = { kind: "session-changed" } as const;
class WriteFailed extends Error {}

export function passwordStore(
  pool: ReturnType<typeof runtimePool>,
): PasswordStore {
  const db = drizzle(pool);
  return {
    async change({ browserDigest, sessionDigest, source }, decide, active) {
      try {
        return await db.transaction(async (tx) => {
          const original = (
            await tx.execute<{ email: string }>(sql`
   SELECT a.email FROM app.accounts a JOIN app.sign_in_sessions s ON s.account_id=a.id
   WHERE s.browser_digest=${browserDigest} AND s.session_digest=${sessionDigest}
   AND s.last_active_at <> '-infinity' AND NOT a.suspended`)
          ).rows[0];
          if (!original) return changedSession;
          const attempt = await lockedAttempt(
            tx,
            original.email,
            source,
            browserDigest,
          );
          const { current, state } = attempt;
          const account = state.account;
          if (
            !current ||
            !account ||
            current.accountId !== account.id ||
            account.suspended
          )
            return changedSession;
          const decision = await decide(state, current);
          if (decision.kind === "invalid") await attempt.saveFailures(decision);
          if (decision.kind !== "replace") return decision;

          // Suspension takes the account row before the session advisory lock.
          // Take both after scrypt so a withdrawal during verification wins.
          const eligible = await tx.execute(sql`SELECT id FROM app.accounts
   WHERE id=${account.id} AND password_hash=${account.passwordHash} AND NOT suspended FOR UPDATE`);
          if (!eligible.rowCount) return changedSession;
          await tx.execute(
            sql`SELECT pg_advisory_xact_lock(hashtextextended(${account.id},1))`,
          );
          const bound = sql`s.browser_digest=${browserDigest} AND s.session_digest=${sessionDigest} AND s.account_id=${account.id}`;
          const session = await readSession(tx, sql`${bound} FOR UPDATE OF s`);
          if (!session || !active(session)) return changedSession;
          try {
            const saved =
              await tx.execute(sql`UPDATE app.accounts SET password_hash=${decision.hash}
   WHERE id=${account.id} AND password_hash=${account.passwordHash} AND NOT suspended`);
            if (saved.rowCount !== 1) throw new WriteFailed();
            await tx.execute(sql`UPDATE app.sign_in_sessions SET last_active_at='-infinity',return_from=NULL
   WHERE account_id=${account.id} AND session_digest<>${sessionDigest} AND last_active_at <> '-infinity'`);
            await attempt.clearAddress();
          } catch {
            throw new WriteFailed();
          }
          // A peer row may have been locked until after the initiating deadline.
          if (!active(session)) throw new Expired();
          return { kind: "changed" } as const;
        });
      } catch (error) {
        if (error instanceof Expired) return changedSession;
        if (error instanceof WriteFailed) return { kind: "failed" };
        // A transport failure during COMMIT cannot establish rollback.
        throw error;
      }
    },
  };
}
class Expired extends Error {}
