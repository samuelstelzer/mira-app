import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { DrizzleQueryError } from "drizzle-orm";
import { SourceUnavailable } from "../../application/character.ts";
import { catalogueReader } from "./catalogue.ts";
import { readSnapshot } from "./character.ts";
class InvalidSnapshot extends Error {}

export function readerStore() {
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
    catalogue: catalogueReader(db),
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
