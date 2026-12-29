import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import type { AccountProfileRead } from "../../application/account-profile.ts";
import { sessionActive, sessionDeadline } from "../../application/sign-in.ts";
import { digest } from "../session-secrets.ts";
import { readSession } from "./sign-in.ts";
import type { runtimePool } from "./runtime-pool.ts";

export function accountProfileStore(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): AccountProfileRead {
  const db = drizzle(pool);
  return ({ browser, token, session }) =>
    db.transaction(
      async (tx) => {
        const current = await readSession(
          tx,
          sql`s.browser_digest=${digest(browser)} AND s.session_digest=${digest(token)}`,
        );
        if (
          !current ||
          !sessionActive(current, clock()) ||
          digest("sign-out:" + current.sessionDigest) !== session
        )
          return { kind: "unauthorized" } as const;
        const profile = (
          await tx.execute<{
            displayName: string;
            player: boolean;
            dungeonMaster: boolean;
          }>(sql`
 SELECT display_name AS "displayName",player,dungeon_master AS "dungeonMaster"
 FROM app.account_profiles WHERE account_id=${current.accountId}`)
        ).rows[0];
        const remainingMs = sessionDeadline(current) - clock();
        if (remainingMs <= 0) return { kind: "unauthorized" } as const;
        if (!profile) return { kind: "unavailable" } as const;
        return { kind: "profile", profile, remainingMs } as const;
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
}
