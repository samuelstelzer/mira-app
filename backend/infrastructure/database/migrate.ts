import { resolve } from "node:path";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

const migrations = {
  migrationsFolder: resolve(import.meta.dirname, "migrations"),
};

async function assertMigrationTarget(client: Client) {
  const { rows } = await client.query<{
    initialized: boolean;
    occupied: boolean;
  }>(`
    SELECT to_regnamespace('app') IS NOT NULL
           AND to_regnamespace('homebrew') IS NOT NULL
           AND (SELECT count(*) = 5 FROM pg_class
                WHERE relkind = 'r' AND relowner = current_user::regrole AND oid IN (
                  to_regclass('drizzle.__drizzle_migrations'),
                  to_regclass('compendium.packages'),
                  to_regclass('compendium.entry_identities'),
                  to_regclass('compendium.package_entries'),
                  to_regclass('compendium.entry_references')
                )) AS initialized,
           EXISTS (SELECT FROM pg_namespace
                   WHERE nspname !~ '^pg_' AND nspname NOT IN ('information_schema', 'public'))
           OR EXISTS (SELECT FROM pg_depend
                      WHERE refclassid = 'pg_namespace'::regclass
                        AND refobjid = 'public'::regnamespace) AS occupied`);
  const target = rows[0];
  if (!target) throw new Error("Zieldatenbank konnte nicht geprüft werden");
  if (!target.occupied) return;
  if (!target.initialized) throw new Error("Zieldatenbank ist nicht leer");

  // Drizzle entscheidet allein anhand des jüngsten Zeitstempels über offene Migrationen.
  const expected = readMigrationFiles(migrations);
  const { rows: applied } = await client.query<{
    hash: string;
    created_at: string;
  }>("SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id");
  const matches = applied.every(({ hash, created_at }, index) => {
    const entry = expected[index];
    return (
      entry && hash === entry.hash && created_at === String(entry.folderMillis)
    );
  });
  if (!applied.length || !matches)
    throw new Error(
      "Zieldatenbank ist nicht leer und das Migrationsjournal passt nicht",
    );

  // 0001 führt die einzige Schreibschnittstelle für DB21 ein.
  const installer = await client.query(`
    SELECT proowner = current_user::regrole AND prosecdef AS owned
    FROM pg_proc WHERE oid = to_regprocedure('compendium.install_package(jsonb)')`);
  if (applied.length >= 2 ? !installer.rows[0]?.owned : installer.rows.length)
    throw new Error(
      "Zieldatenbank ist nicht leer und die Installationsfunktion passt nicht zum Journal",
    );
}

export async function migrateDatabase() {
  const password = process.env.MIRA_DB_MIGRATOR_PASSWORD;
  if (!password) throw new Error("MIRA_DB_MIGRATOR_PASSWORD fehlt");
  const port = Number(process.env.MIRA_DB_PORT ?? 55432);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Ungültiger MIRA_DB_PORT");

  const client = new Client({
    host: "127.0.0.1",
    port,
    database: "mira",
    user: "mira_migrator",
    password,
  });

  try {
    await client.connect();
    const login = await client.query("SELECT session_user, current_user");
    if (
      login.rows[0].session_user !== "mira_migrator" ||
      login.rows[0].current_user !== "mira_migrator"
    )
      throw new Error("DB19 muss ohne aktive Eigentümerrolle starten");
    await client.query("SET ROLE mira_owner");
    await assertMigrationTarget(client);
    await migrate(drizzle(client), migrations);
  } finally {
    await client.end();
  }
}
