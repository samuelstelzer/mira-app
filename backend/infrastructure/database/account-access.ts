import type { Access, AccessStore } from "../../application/account-access.ts";
import { withOwner } from "./owner.ts";

interface Change {
  id: string;
  version: string;
  suspended: boolean;
}

async function access(email: string, change?: Change) {
  let confirmed: Access | undefined;
  await withOwner(async (client) => {
    await client.query("BEGIN");
    try {
      // Wait for earlier decisions, including a commit whose reply was lost.
      // Acquire the sign-in lock before taking any account row lock.
      const target = await client.query<{ id: string }>(
        "SELECT id, pg_advisory_xact_lock(hashtextextended(id::text,1)) FROM app.accounts WHERE email=$1",
        [email],
      );
      const id = target.rows[0]?.id;
      if (id && (!change || change.id === id)) {
        if (change) {
          await client.query(
            `UPDATE app.accounts SET suspended=$3, suspension_version=suspension_version+1
             WHERE id=$1 AND email=$2 AND suspended<>$3 AND suspension_version=$4`,
            [id, email, change.suspended, change.version],
          );
        }
        const result = await client.query<Access>(
          `SELECT id,email,suspended,suspension_version::text AS version
           FROM app.accounts WHERE id=$1 AND email=$2`,
          [id, email],
        );
        confirmed = result.rows[0];
        if (confirmed?.suspended) {
          const live = await client.query(
            "SELECT FROM app.sign_in_sessions WHERE account_id=$1 AND last_active_at <> '-infinity' LIMIT 1",
            [id],
          );
          if (live.rowCount) throw Error("Incomplete session revocation");
        }
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
  return confirmed;
}

export const accessStore: AccessStore = {
  inspect: (email) => access(email),
  change: (email, id, version, suspended) =>
    access(email, { id, version, suspended }),
};
