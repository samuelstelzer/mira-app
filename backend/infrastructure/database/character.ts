import { readSession } from "./sign-in.ts";
import { digest } from "../session-secrets.ts";
import { sessionActive, sessionDeadline } from "../../application/sign-in.ts";
import type { runtimePool } from "./runtime-pool.ts";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql, DrizzleQueryError } from "drizzle-orm";
import { contextReader } from "./rule-context.ts";
import { parseCharacter, validateOverview } from "../character-contract.ts";
import {
  readCharacter,
  resolveEntry,
  type CharacterRead,
  SourceUnavailable,
} from "../../application/character.ts";

export async function readSnapshot(
  db: Pick<ReturnType<typeof drizzle>, "execute">,
  id: string,
  owner: string,
) {
  const result = await readCharacter({
    ...contextReader(db),
    async character() {
      const row = (
        await db.execute<{
          name: string;
          contextId: string;
          data: unknown;
          version: number;
        }>(sql`
 SELECT name,rule_context_id AS "contextId",data,schema_version AS version FROM app.characters WHERE id=${id} AND owner_id=${owner}`)
      ).rows[0];
      if (!row) return;
      if (
        row.version !== 1 ||
        !row.data ||
        typeof row.data !== "object" ||
        "name" in row.data
      )
        throw new Error("Ungültiges Charakterdokument");
      return {
        contextId: row.contextId,
        ...parseCharacter({ name: row.name, ...row.data }),
      };
    },
    async items() {
      const rows = await db.execute<{
        id: string;
        definitionId: string;
        origin: "compendium" | "homebrew";
        quantity: number;
        equipped: boolean;
        attuned: boolean;
      }>(sql`
 SELECT id,coalesce(compendium_entry_id,homebrew_entry_id::text) AS "definitionId",
 CASE WHEN homebrew_entry_id IS NULL THEN 'compendium' ELSE 'homebrew' END AS origin,
 quantity,equipped,attuned FROM app.items WHERE character_id=${id} ORDER BY id`);
      return rows.rows;
    },
  });
  if (result) validateOverview(result);
  return result;
}

class InvalidSnapshot extends Error {}

export function characterStore(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): CharacterRead {
  const db = drizzle(pool);
  return async ({ browser, token, session, target, item }) => {
    try {
      return await db.transaction(
        async (tx) => {
          const current = await readSession(
            tx,
            sql`s.browser_digest=${digest(browser)} AND s.session_digest=${digest(token)}`,
          );
          const now = clock();
          if (
            !current ||
            !sessionActive(current, now) ||
            digest("sign-out:" + current.sessionDigest) !== session
          )
            return { kind: "unauthorized" } as const;
          const remainingMs = sessionDeadline(current) - now;
          const owner = current.accountId;
          // Limit the ordinary entry to the two rows needed to detect ambiguity.
          const reference = sql`encode(sha256(convert_to('character:'||c.id::text,'UTF8')),'hex')`;
          const { rows } = await tx.execute<{
            id: string;
            reference: string;
          }>(sql`
          SELECT c.id,${reference} AS reference FROM app.characters c
          WHERE c.owner_id=${owner}
          ${target === undefined ? sql`` : sql`AND ${reference}=${target}`}
          ${item === undefined ? sql`` : sql`AND EXISTS (SELECT FROM app.items i WHERE i.character_id=c.id AND i.id::text=${item})`}
          LIMIT 2`);
          const entry = resolveEntry(
            rows.map((row) => row.reference),
            target,
          );
          if (entry === "empty" || entry === "multiple" || entry === "denied")
            return { kind: entry, remainingMs } as const;
          const id = rows.find((row) => row.reference === entry)?.id;
          if (!id) throw new InvalidSnapshot();
          try {
            const snapshot = await readSnapshot(tx, id, owner);
            if (!snapshot) throw new InvalidSnapshot();
            if (!sessionActive(current, clock()))
              return { kind: "unauthorized" } as const;
            return {
              kind: "sheet",
              reference: entry,
              remainingMs,
              snapshot,
            } as const;
          } catch (error) {
            if (error instanceof DrizzleQueryError) throw error;
            throw new InvalidSnapshot("Inkonsistenter Charakterstand", {
              cause: error,
            });
          }
        },
        { isolationLevel: "repeatable read", accessMode: "read only" },
      );
    } catch (error) {
      if (error instanceof InvalidSnapshot) throw error;
      throw new SourceUnavailable();
    }
  };
}
