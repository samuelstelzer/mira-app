import { drizzle } from "drizzle-orm/node-postgres";
import { sql, type SQL } from "drizzle-orm";
import type { SignInStore, StoredSession } from "../../application/sign-in.ts";
import { sessionDeadline } from "../../application/sign-in.ts";
import { digest } from "../session-secrets.ts";
import type { runtimePool } from "./runtime-pool.ts";

type Query = Pick<ReturnType<typeof drizzle>, "execute">;
export async function readSession(
  db: Query,
  condition: SQL,
  targetAccess: SQL = sql`true`,
): Promise<
  | (StoredSession & {
      accountId: string;
      browserDigest: string;
      targetAccess: boolean;
    })
  | undefined
> {
  const row = (
    await db.execute<{
      account_id: string;
      browser_digest: string;
      session_digest: string;
      return_from: string | null;
      signed_in_at: number;
      last_active_at: number;
      suspended: boolean;
      target_access: boolean;
    }>(sql`
 SELECT s.account_id,s.browser_digest,s.session_digest,s.return_from, floor(extract(epoch from s.signed_in_at)*1000)::float8 AS signed_in_at,
        floor(extract(epoch from s.last_active_at)*1000)::float8 AS last_active_at,a.suspended,
        ${targetAccess} AS target_access
 FROM app.sign_in_sessions s JOIN app.accounts a ON a.id=s.account_id
 WHERE s.last_active_at <> '-infinity' AND ${condition}`)
  ).rows[0];
  if (!row) return;
  return {
    accountId: row.account_id,
    browserDigest: row.browser_digest,
    signedInAt: row.signed_in_at,
    lastActiveAt: row.last_active_at,
    sessionDigest: row.session_digest,
    returnFrom: row.return_from ?? undefined,
    suspended: row.suspended,
    targetAccess: row.target_access,
  };
}
async function recordFailures(db: Query, bucket: string, times: number[]) {
  await db.execute(sql`
 INSERT INTO app.sign_in_failures (bucket,failures)
 VALUES (${bucket},${sql.param(times)}::bigint[])
 ON CONFLICT (bucket) DO UPDATE SET failures=excluded.failures`);
}

export function signInStore(pool: ReturnType<typeof runtimePool>): SignInStore {
  const db = drizzle(pool);
  return {
    session: (browser) => readSession(db, sql`s.browser_digest=${browser}`),
    activity(browser, token, target, accept) {
      return db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${browser},0))`,
        );
        const current = await readSession(
          tx,
          sql`s.browser_digest=${browser} AND s.session_digest=${token} FOR UPDATE OF s`,
        );
        if (!current) return;
        const now = accept(current);
        if (now === undefined) return;
        if (target !== undefined) {
          const owned =
            await tx.execute(sql`SELECT id FROM app.characters WHERE owner_id=${current.accountId}
            AND encode(sha256(convert_to('character:'||id::text,'UTF8')),'hex')=${target}`);
          if (!owned.rowCount) return "denied" as const;
        }
        const lastActiveAt = Math.max(now, current.lastActiveAt);
        await tx.execute(sql`UPDATE app.sign_in_sessions SET last_active_at=${new Date(lastActiveAt)}
          WHERE browser_digest=${browser} AND session_digest=${token}`);
        return sessionDeadline({ ...current, lastActiveAt }) - now;
      });
    },
    signOutTarget: (id) =>
      readSession(
        db,
        sql`encode(sha256(convert_to('sign-out:' || s.session_digest,'UTF8')),'hex')=${id}`,
      ),
    async expire(browser, session) {
      // Replacement between lookup and update means the original session already ended.
      await db.execute(sql`UPDATE app.sign_in_sessions SET last_active_at='-infinity'
        WHERE browser_digest=${browser} AND session_digest=${session} AND last_active_at <> '-infinity'`);
    },
    attempt({ browserDigest, sessionDigest, email, source, previous }, decide) {
      return db.transaction(async (tx) => {
        const addressKey = digest("address:" + email);
        const sourceKey = digest("source:" + source);
        // Missing rows must be serialized too. Acquire the same locks in the same order.
        for (const key of [addressKey, sourceKey, browserDigest].sort()) {
          await tx.execute(
            sql`SELECT pg_advisory_xact_lock(hashtextextended(${key},0))`,
          );
        }
        const current = await readSession(
          tx,
          sql`s.browser_digest=${browserDigest}`,
        );
        const rows = await tx.execute<{
          bucket: string;
          failures: string[];
        }>(sql`
 SELECT bucket,failures FROM app.sign_in_failures WHERE bucket IN (${sourceKey},${addressKey})`);
        const failures = (key: string) =>
          rows.rows.find((row) => row.bucket === key)?.failures.map(Number) ??
          [];
        const account = (
          await tx.execute<{
            id: string;
            passwordHash: string;
            suspended: boolean;
          }>(sql`
 SELECT id,password_hash AS "passwordHash",suspended FROM app.accounts WHERE email=${email}`)
        ).rows[0];
        const result = await decide(
          {
            account,
            addressFailures: failures(addressKey),
            sourceFailures: failures(sourceKey),
          },
          current,
        );
        if (result.kind === "invalid") {
          await recordFailures(tx, addressKey, result.addressFailures);
          await recordFailures(tx, sourceKey, result.sourceFailures);
        }
        if (result.kind === "signed-in") {
          // Serialize the final eligibility check with account suspension.
          await tx.execute(
            sql`SELECT pg_advisory_xact_lock(hashtextextended(${result.accountId},1))`,
          );
          const signedInAt = new Date(result.signedInAt);
          // If both cookies expired, admit sealed work only after a password
          // check for the same owner of a predecessor that was never revoked.
          const predecessor =
            previous && !current
              ? await readSession(
                  tx,
                  sql`s.account_id=${result.accountId} AND encode(sha256(convert_to('sign-out:' || s.session_digest,'UTF8')),'hex')=${previous} FOR UPDATE OF s`,
                )
              : undefined;
          const saved = await tx.execute(sql`
 INSERT INTO app.sign_in_sessions (browser_digest,session_digest,account_id,signed_in_at,last_active_at)
 SELECT ${browserDigest},${sessionDigest},id,${signedInAt},${signedInAt}
 FROM app.accounts WHERE id=${result.accountId} AND NOT suspended AND password_hash=${account?.passwordHash}
 ON CONFLICT (browser_digest) DO UPDATE SET session_digest=excluded.session_digest,
 return_from=CASE WHEN sign_in_sessions.account_id=excluded.account_id AND sign_in_sessions.last_active_at <> '-infinity'
 THEN encode(sha256(convert_to('sign-out:'||sign_in_sessions.session_digest,'UTF8')),'hex') END,
 account_id=excluded.account_id,signed_in_at=excluded.signed_in_at,last_active_at=excluded.last_active_at`);
          if (saved.rowCount !== 1) return { kind: "session-changed" } as const;
          if (predecessor)
            await tx.execute(sql`UPDATE app.sign_in_sessions SET return_from=${previous}
              WHERE browser_digest=${browserDigest} AND session_digest=${sessionDigest}`);
          if (failures(addressKey).length)
            await recordFailures(tx, addressKey, []);
        }
        return result;
      });
    },
  };
}
