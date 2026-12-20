import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql, DrizzleQueryError } from "drizzle-orm";
import { contextReader } from "./rule-context.ts";
import { parseCharacter, validateOverview } from "../character-contract.ts";
import {
  readCharacter,
  SourceUnavailable,
} from "../../application/character.ts";

export async function readSnapshot(
  db: Pick<ReturnType<typeof drizzle>, "execute">,
) {
  const result = await readCharacter({
    ...contextReader(db),
    async character(id) {
      const row = (
        await db.execute<{
          name: string;
          contextId: string;
          data: unknown;
          version: number;
        }>(sql`
 SELECT name,rule_context_id AS "contextId",data,schema_version AS version FROM app.characters WHERE id=${id}`)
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
    async items(id) {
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

export function characterStore() {
  const password = process.env.MIRA_DB_PASSWORD;
  const port = Number(process.env.MIRA_DB_PORT ?? 55432);
  if (!password || !Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Ungültige DB20-Konfiguration");
  const pool = new Pool({
    user: "mira_app",
    database: "mira",
    host: process.env.MIRA_DB_HOST ?? "127.0.0.1",
    port,
    password,
    connectionTimeoutMillis: 5000,
  });
  pool.on("error", () => console.error("Datenbankverbindung unterbrochen"));
  const db = drizzle(pool);
  return {
    async read() {
      try {
        return await db.transaction(
          async (tx) => {
            try {
              return await readSnapshot(tx);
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
    },
    close: () => pool.end(),
  };
}
