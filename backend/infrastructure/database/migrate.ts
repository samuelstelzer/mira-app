import { resolve } from "node:path";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { Client } from "pg";
import { withOwner } from "./owner.ts";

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

  const contexts = await client.query(`
    SELECT count(*) AS present, count(*) FILTER (WHERE relkind='r' AND relowner=current_user::regrole) AS owned
    FROM pg_class WHERE relnamespace='app'::regnamespace
    AND relname IN ('rule_contexts','rule_context_packages','rule_context_rule_sets')`);
  if (
    applied.length >= 3
      ? contexts.rows[0].owned !== "3"
      : contexts.rows[0].present !== "0"
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Kontexttabellen passen nicht zum Journal",
    );

  const ownEntries = await client.query(`
    SELECT count(*) AS present, count(*) FILTER (WHERE relkind='r' AND relowner=current_user::regrole) AS owned
    FROM pg_class WHERE relnamespace='homebrew'::regnamespace
    AND relname IN ('entries','entry_references')`);
  if (
    applied.length >= 4
      ? ownEntries.rows[0].owned !== "2"
      : ownEntries.rows[0].present !== "0"
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Homebrew-Tabellen passen nicht zum Journal",
    );

  const characters = await client.query(`
    SELECT count(*) AS present, count(*) FILTER (WHERE relkind='r' AND relowner=current_user::regrole) AS owned
    FROM pg_class WHERE relnamespace='app'::regnamespace
    AND relname IN ('characters','items')`);
  if (
    applied.length >= 5
      ? characters.rows[0].owned !== "2"
      : characters.rows[0].present !== "0"
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Charaktertabellen passen nicht zum Journal",
    );

  const signIn = await client.query(`
    SELECT count(*) AS present, count(*) FILTER (WHERE relkind='r' AND relowner=current_user::regrole) AS owned
    FROM pg_class WHERE relnamespace='app'::regnamespace
    AND relname IN ('accounts','sign_in_failures','sign_in_sessions')`);
  if (
    applied.length >= 6
      ? signIn.rows[0].owned !== "3"
      : signIn.rows[0].present !== "0"
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Anmeldetabellen passen nicht zum Journal",
    );

  const registration = await client.query(`
    SELECT count(*) AS present, count(*) FILTER (WHERE relkind='r' AND relowner=current_user::regrole) AS owned
    FROM pg_class WHERE relnamespace='app'::regnamespace
    AND relname IN ('registration_approvals','registration_links','registration_sources')`);
  if (
    applied.length >= 7
      ? registration.rows[0].owned !== "3"
      : registration.rows[0].present !== "0"
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Registrierungstabellen passen nicht zum Journal",
    );

  const consumption = await client.query(`
    SELECT EXISTS (SELECT FROM information_schema.columns
      WHERE table_schema='app' AND table_name='registration_links'
        AND column_name='consumed_at') AS present`);
  if (consumption.rows[0].present !== applied.length >= 8)
    throw new Error(
      "Zieldatenbank ist nicht leer und der Linkverbrauch passt nicht zum Journal",
    );

  const ownership = await client.query(`
    SELECT EXISTS (SELECT FROM information_schema.columns
      WHERE table_schema='app' AND table_name='characters'
        AND column_name='owner_id') AS present`);
  if (ownership.rows[0].present !== applied.length >= 9)
    throw new Error(
      "Zieldatenbank ist nicht leer und das Eigentum passt nicht zum Journal",
    );

  const profiles = await client.query(`
    SELECT relkind='r' AND relowner=current_user::regrole AS owned
    FROM pg_class WHERE oid=to_regclass('app.account_profiles')`);
  if (applied.length >= 10 ? !profiles.rows[0]?.owned : profiles.rows.length)
    throw new Error(
      "Zieldatenbank ist nicht leer und die Kontoprofile passen nicht zum Journal",
    );

  const suspension = await client.query(`
    SELECT EXISTS (SELECT FROM information_schema.columns WHERE table_schema='app'
      AND table_name='sign_in_sessions' AND column_name='return_from') AS column_present,
      to_regprocedure('app.end_suspended_sessions()') IS NOT NULL AS function_present,
      EXISTS (SELECT FROM pg_trigger WHERE tgrelid=to_regclass('app.accounts')
        AND tgname='end_suspended_sessions' AND tgenabled='O'
        AND tgfoid=to_regprocedure('app.end_suspended_sessions()')) AS trigger_present`);
  if (
    Object.values(suspension.rows[0]).some(
      (present) => present !== applied.length >= 11,
    )
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Sitzungssperre passt nicht zum Journal",
    );

  const selections = await client.query(`
      SELECT count(*) AS present, count(*) FILTER(WHERE data_type='boolean' AND is_nullable='NO' AND column_default='false') AS valid
      FROM information_schema.columns WHERE table_schema='app' AND table_name='account_profiles'
      AND column_name IN ('player','dungeon_master')`);
  if (
    applied.length >= 12
      ? selections.rows[0].valid !== "2"
      : selections.rows[0].present !== "0"
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Profilrollen passen nicht zum Journal",
    );

  const changes = await client.query(`
    SELECT relkind='r' AND relowner=current_user::regrole AND
      (SELECT count(*)=3 FROM information_schema.columns WHERE table_schema='app' AND table_name='profile_changes' AND is_nullable='NO'
      AND ((column_name IN ('account_id','operation') AND data_type='uuid') OR (column_name='revision' AND data_type='integer'))) AS valid
    FROM pg_class WHERE oid=to_regclass('app.profile_changes')`);
  if (applied.length >= 13 ? !changes.rows[0]?.valid : changes.rows.length)
    throw Error(
      "Zieldatenbank ist nicht leer und die Profiländerungen passen nicht zum Journal",
    );

  if (applied.length >= 13) {
    const receipt = await client.query(`
      SELECT has_column_privilege('mira_app','app.profile_changes','operation','SELECT') AS allowed`);
    if (receipt.rows[0].allowed !== applied.length >= 15)
      throw Error(
        "Zieldatenbank ist nicht leer und das Leserecht für Profilvorgänge passt nicht zum Journal",
      );
  }
  if (applied.length >= 12) {
    const grants = await client.query(`
      SELECT has_column_privilege('mira_app','app.account_profiles','player','UPDATE') AS player,
             has_column_privilege('mira_app','app.account_profiles','dungeon_master','UPDATE') AS dm`);
    if (
      Object.values(grants.rows[0]).some(
        (allowed) => allowed !== applied.length >= 14,
      )
    )
      throw Error(
        "Zieldatenbank ist nicht leer und die Schreibrechte für Profilrollen passen nicht zum Journal",
      );
  }

  // Migration 0001 introduces the importer's only write operation.
  const installer = await client.query(`
    SELECT proowner = current_user::regrole AND prosecdef AS owned
    FROM pg_proc WHERE oid = to_regprocedure('compendium.install_package(jsonb)')`);
  if (applied.length >= 2 ? !installer.rows[0]?.owned : installer.rows.length)
    throw new Error(
      "Zieldatenbank ist nicht leer und die Installationsfunktion passt nicht zum Journal",
    );
}

export async function migrateDatabase() {
  await withOwner(async (client) => {
    await assertMigrationTarget(client);
    await migrate(drizzle(client), migrations);
  });
}
