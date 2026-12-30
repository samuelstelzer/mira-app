import { drizzle } from "drizzle-orm/node-postgres";
import { sql, type SQL } from "drizzle-orm";
import type {
  RegistrationStore,
  StoredSession,
} from "../../application/registration.ts";
import type { runtimePool } from "./runtime-pool.ts";
import { digest } from "../session-secrets.ts";

export function registrationStore(
  pool: ReturnType<typeof runtimePool>,
  readSession: (
    query: Pick<ReturnType<typeof drizzle>, "execute">,
    condition: SQL,
  ) => Promise<StoredSession | undefined>,
): RegistrationStore {
  const db = drizzle(pool);
  async function lookup(
    query: Pick<typeof db, "execute">,
    tokenDigest: string,
  ) {
    const result = await query.execute<{
      email: string;
      expires_at: string;
    }>(sql`
        SELECT l.email, l.expires_at FROM app.registration_links l
        JOIN app.registration_approvals a ON a.id=l.approval_id AND a.email=l.email
        WHERE l.token_digest=${tokenDigest} AND l.consumed_at IS NULL
          AND NOT EXISTS (SELECT email FROM app.accounts WHERE email=l.email)`);
    const link = result.rows[0];
    if (link)
      return {
        email: link.email,
        expiresAt: new Date(link.expires_at).getTime(),
      };
  }
  return {
    lookup: (tokenDigest) => lookup(db, tokenDigest),
    async redeem({ tokenDigest, browserDigest }, decide) {
      const initial = await lookup(db, tokenDigest);
      if (!initial) return { kind: "invalid" };
      return db.transaction(async (tx) => {
        // Match sign-in lock ordering, including when neither row exists yet.
        for (const key of [
          digest("address:" + initial.email),
          browserDigest,
        ].sort()) {
          await tx.execute(
            sql`SELECT pg_advisory_xact_lock(hashtextextended(${key},0))`,
          );
        }
        const link = await lookup(tx, tokenDigest);
        if (!link || link.email !== initial.email)
          return { kind: "invalid" } as const;
        const existing = await readSession(
          tx,
          sql`s.browser_digest=${browserDigest}`,
        );
        const result = await decide(link, existing);
        if (result.kind !== "create") return result;
        const verifiedAt = new Date(result.verifiedAt);
        const account = (
          await tx.execute<{ id: string }>(sql`
          INSERT INTO app.accounts(id,email,password_hash)
          VALUES(gen_random_uuid(),${link.email},${result.passwordHash}) RETURNING id`)
        ).rows[0];
        if (!account) throw Error("Account creation failed");
        await tx.execute(sql`INSERT INTO app.account_profiles(account_id,display_name,email_verified_at)
          VALUES(${account.id},${result.displayName},${verifiedAt})`);
        await tx.execute(sql`UPDATE app.registration_links SET consumed_at=${verifiedAt}
          WHERE email=${link.email} AND consumed_at IS NULL`);
        return {
          kind: "created",
          passwordHash: result.passwordHash,
          email: link.email,
          accountId: account.id,
        } as const;
      });
    },
    admit(source, decide) {
      const bucket = digest("registration-source:" + source);
      return db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${bucket},0))`,
        );
        const prior = await tx.execute<{ requests: string[] }>(
          sql`SELECT requests FROM app.registration_sources WHERE bucket=${bucket}`,
        );
        const times = decide(prior.rows[0]?.requests.map(Number) ?? []);
        if (!times) return false;
        await tx.execute(sql`INSERT INTO app.registration_sources(bucket,requests) VALUES (${bucket},${sql.param(times)}::bigint[])
 ON CONFLICT(bucket) DO UPDATE SET requests=excluded.requests`);
        return true;
      });
    },
    issue(email, decide) {
      return db.transaction(async (tx) => {
        const key = digest("address:" + email);
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${key},0))`,
        );
        const state = (
          await tx.execute<{
            approval: string | null;
            registered: boolean;
          }>(sql`
 SELECT (SELECT id FROM app.registration_approvals WHERE email=${email}) AS approval,
 EXISTS(SELECT email FROM app.accounts WHERE email=${email}) AS registered`)
        ).rows[0];
        if (!state) throw Error("Registration lookup failed");
        const previous = await tx.execute<{
          issued_ms: number;
        }>(sql`SELECT floor(extract(epoch from issued_at)*1000)::float8 AS issued_ms FROM app.registration_links
 WHERE email=${email} ORDER BY issued_at DESC LIMIT 5`);
        const issue = decide({
          approved: state.approval !== null,
          accountExists: state.registered,
          issues: previous.rows.map((row) => row.issued_ms),
        });
        if (!issue) return;
        await tx.execute(sql`INSERT INTO app.registration_links(token_digest,email,approval_id,issued_at,expires_at)
 VALUES(${issue.tokenDigest},${email},${state.approval},${new Date(issue.issuedAt)},${new Date(issue.expiresAt)})`);
        return issue;
      });
    },
  };
}
