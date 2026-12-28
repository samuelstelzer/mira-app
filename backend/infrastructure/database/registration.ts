import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import type { RegistrationStore } from "../../application/registration.ts";
import type { runtimePool } from "./runtime-pool.ts";
import { digest } from "../session-secrets.ts";

export function registrationStore(
  pool: ReturnType<typeof runtimePool>,
): RegistrationStore {
  const db = drizzle(pool);
  return {
    async lookup(tokenDigest) {
      const result = await db.execute<{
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
