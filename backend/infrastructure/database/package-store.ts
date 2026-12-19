import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import type { PackageStore } from "../../application/install-package.ts";

export async function withPackageStore(
  work: (store: PackageStore) => Promise<void>,
) {
  const password = process.env.MIRA_DB_IMPORTER_PASSWORD;
  if (!password) throw new Error("MIRA_DB_IMPORTER_PASSWORD fehlt");
  const port = Number(process.env.MIRA_DB_PORT ?? 55432);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Ungültiger MIRA_DB_PORT");
  const client = new Client({
    host: "127.0.0.1",
    port,
    database: "mira",
    user: "mira_importer",
    password,
  });
  try {
    await client.connect();
    const db = drizzle(client);
    await db.transaction(async (tx) => {
      await work({
        async checksum(namespace, version) {
          const result = await tx.execute<{ artifact_checksum: string }>(sql`
            SELECT artifact_checksum FROM compendium.packages
            WHERE namespace=${namespace} AND version=${version}`);
          return result.rows[0]?.artifact_checksum;
        },
        async install(value) {
          await tx.execute(
            sql`SELECT compendium.install_package(${JSON.stringify(value)}::jsonb)`,
          );
        },
      });
    });
  } finally {
    await client.end();
  }
}
