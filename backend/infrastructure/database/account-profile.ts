import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import {
  changeProfile,
  type AccountProfileAccess,
} from "../../application/account-profile.ts";
import { sessionActive, sessionDeadline } from "../../application/sign-in.ts";
import { digest } from "../session-secrets.ts";
import { readSession } from "./sign-in.ts";
import type { runtimePool } from "./runtime-pool.ts";

export function accountProfileStore(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): AccountProfileAccess {
  const db = drizzle(pool);
  return async ({ browser, token, session, edit, operation }) => {
    let committing = false;
    try {
      return await db.transaction(
        async (tx) => {
          const current = await readSession(
            tx,
            sql`s.browser_digest=${digest(browser)} AND s.session_digest=${digest(token)} ${edit ? sql`FOR UPDATE OF s` : sql``}`,
          );
          if (
            !current ||
            !sessionActive(current, clock()) ||
            digest("sign-out:" + current.sessionDigest) !== session
          )
            return { kind: "unauthorized" } as const;
          const account = current.accountId;
          const owner = digest("profile:" + account);
          if (edit && owner !== edit.owner) return { kind: "foreign" } as const;
          const row = (
            await tx.execute<{
              displayName: string;
              player: boolean;
              dungeonMaster: boolean;
            }>(sql`
 SELECT display_name AS "displayName",player,dungeon_master AS "dungeonMaster"
 FROM app.account_profiles WHERE account_id=${account} ${edit ? sql`FOR UPDATE` : sql``}`)
          ).rows[0];
          if (!row) return { kind: "unavailable" } as const;
          // Read the latest receipt after acquiring the profile lock, including any writer we waited for.
          let revision =
            (
              await tx.execute<{ revision: number }>(
                sql`SELECT revision FROM app.profile_changes WHERE account_id=${account} ORDER BY revision DESC LIMIT 1`,
              )
            ).rows[0]?.revision ?? 0;
          // A later profile revision cannot tell us whether this particular save committed.
          let receipt: "applied" | "missing" | undefined;
          if (operation) {
            const match = await tx.execute(
              sql`SELECT 1 FROM app.profile_changes WHERE account_id=${account} AND operation=${operation}`,
            );
            receipt = match.rowCount ? "applied" : "missing";
          }
          const remainingMs = sessionDeadline(current) - clock();
          if (remainingMs <= 0) return { kind: "unauthorized" } as const;
          const snapshot = () => ({
            ...row,
            version: digest(
              JSON.stringify([
                owner,
                revision,
                row.displayName,
                row.player,
                row.dungeonMaster,
              ]),
            ),
          });
          const result = {
            owner,
            ...(receipt ? { receipt } : {}),
            remainingMs,
            draftKey: digest("profile-draft:" + browser + ":" + account),
          };
          if (edit) {
            const decision = changeProfile(snapshot(), edit);
            if (decision.kind === "invalid") return decision;
            if (decision.kind === "conflict")
              return {
                ...result,
                kind: "conflict",
                profile: snapshot(),
              } as const;
            if (decision.kind === "change") {
              revision++;
              const receipt = await tx.execute(
                sql`INSERT INTO app.profile_changes(account_id,revision,operation) VALUES(${account},${revision},${edit.operation}) ON CONFLICT DO NOTHING`,
              );
              if (!receipt.rowCount) return { kind: "unavailable" } as const;
              row.displayName = decision.displayName;
              row.player = decision.player;
              row.dungeonMaster = decision.dungeonMaster;
              const saved = await tx.execute(
                sql`UPDATE app.account_profiles SET display_name=${row.displayName}, player=${row.player}, dungeon_master=${row.dungeonMaster} WHERE account_id=${account}`,
              );
              if (saved.rowCount !== 1)
                throw Error("Profil nicht aktualisiert");
              committing = true;
            }
          }
          return { ...result, kind: "profile", profile: snapshot() } as const;
        },
        edit
          ? { isolationLevel: "read committed" }
          : { isolationLevel: "repeatable read", accessMode: "read only" },
      );
    } catch (error) {
      // Once COMMIT may have reached PostgreSQL, a connection error is not a confirmed rollback.
      if (committing) throw error;
      return { kind: "unavailable" };
    }
  };
}
