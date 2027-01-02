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

  const corrections = await client.query(`SELECT
    EXISTS(SELECT FROM pg_class WHERE relnamespace='app'::regnamespace AND relname='correction_receipts' AND relowner=current_user::regrole AND relkind='r') AS receipts,
    EXISTS(SELECT FROM pg_trigger WHERE tgrelid=to_regclass('app.characters') AND tgname='advance_character_revision' AND tgenabled='O' AND tgfoid=to_regprocedure('app.advance_character_revision()')) AS trigger`);
  if (
    corrections.rows[0].receipts !== applied.length >= 14 ||
    corrections.rows[0].trigger !== applied.length >= 14
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Korrekturen passen nicht zum Journal",
    );

  const receipts = await client.query(`
    SELECT count(*) AS present, count(*) FILTER (WHERE relkind='r' AND relowner=current_user::regrole) AS owned
    FROM pg_class WHERE relnamespace='app'::regnamespace AND relname='creation_receipts'`);
  if (
    applied.length >= 13
      ? receipts.rows[0].owned !== "1"
      : receipts.rows[0].present !== "0"
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Auftragsbelege passen nicht zum Journal",
    );

  const creation = await client.query(`
    SELECT count(*)::int AS columns FROM information_schema.columns WHERE table_schema='app'
    AND table_name='characters' AND column_name IN ('creation_id','creation_digest')`);
  if (creation.rows[0].columns !== (applied.length >= 12 ? 2 : 0))
    throw new Error(
      "Zieldatenbank ist nicht leer und die Erstanlage passt nicht zum Journal",
    );
  const play = await client.query(`
    SELECT relkind='r' AND relowner=current_user::regrole AS owned
    FROM pg_class WHERE oid=to_regclass('app.play_sessions')`);
  if (applied.length >= 15 ? !play.rows[0]?.owned : play.rows.length)
    throw new Error(
      "Zieldatenbank ist nicht leer und die Spielsitzungen passen nicht zum Journal",
    );

  const transitions = await client.query(`
    SELECT relkind='r' AND relowner=current_user::regrole AS owned
    FROM pg_class WHERE oid=to_regclass('app.play_transitions')`);
  if (
    applied.length >= 16 ? !transitions.rows[0]?.owned : transitions.rows.length
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Spielintervalle passen nicht zum Journal",
    );

  const finish = await client.query(`
    SELECT to_regclass('app.one_open_evening') IS NOT NULL AS open_index,
      to_regprocedure('app.record_play_end()') IS NOT NULL AS recorder,
      EXISTS (SELECT FROM pg_trigger WHERE tgrelid=to_regclass('app.play_sessions')
        AND tgname='record_play_end' AND tgenabled='O'
        AND tgfoid=to_regprocedure('app.record_play_end()')) AS enabled,
      (SELECT count(*) FROM information_schema.columns WHERE table_schema='app' AND
       ((table_name='play_sessions' AND column_name IN ('ended_at','played_ms','finish_reference','ending_state'))
        OR (table_name='play_transitions' AND column_name='checkpoint')))::int AS columns`);
  const end = finish.rows[0];
  const finished = applied.length >= 17;
  if (
    end.open_index !== finished ||
    end.recorder !== finished ||
    end.enabled !== finished ||
    end.columns !== (finished ? 5 : 0)
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und der Spielabschluss passt nicht zum Journal",
    );
  const spends = await client.query(`
    SELECT EXISTS (SELECT FROM pg_class WHERE oid=to_regclass('app.slot_spends')
      AND relkind='r' AND relowner=current_user::regrole) AS owned,
    EXISTS (SELECT FROM pg_proc WHERE oid=to_regprocedure('app.apply_slot_spend()')
      AND proowner=current_user::regrole AND prosecdef) AS function_present,
    EXISTS (SELECT FROM pg_trigger WHERE tgrelid=to_regclass('app.slot_spends')
      AND tgname='apply_slot_spend' AND tgenabled='O'
      AND tgfoid=to_regprocedure('app.apply_slot_spend()')) AS enabled`);
  if (
    Object.values(spends.rows[0]).some(
      (present) => present !== applied.length >= 18,
    )
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Platzbuchungen passen nicht zum Journal",
    );

  const dice = await client.query(`
 SELECT (SELECT count(*) FROM pg_attribute WHERE attrelid=to_regclass('app.slot_spends')
 AND attname IN ('class_id','die','amount') AND NOT attisdropped)::int AS columns,
 EXISTS(SELECT FROM pg_constraint WHERE conrelid=to_regclass('app.slot_spends') AND conname='spend_source' AND convalidated) AS constrained`);
  const hasDice = applied.length >= 19;
  if (
    dice.rows[0].columns !== (hasDice ? 3 : 0) ||
    dice.rows[0].constrained !== hasDice
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und die Würfelbuchungen passen nicht zum Journal",
    );

  const counters = await client.query(`
 SELECT count(*)::int AS columns FROM pg_attribute WHERE attrelid=to_regclass('app.slot_spends')
 AND attname IN ('counter_source','counter_key','link_key') AND NOT attisdropped`);
  if (counters.rows[0].columns !== (applied.length >= 20 ? 3 : 0))
    throw Error(
      "Zieldatenbank ist nicht leer und die Zählerbuchungen passen nicht zum Journal",
    );

  const guards = await client.query(`
    SELECT proowner=current_user::regrole AND prosecdef AND proconfig @> ARRAY['search_path=pg_catalog, pg_temp']
      AND has_function_privilege('mira_app',oid,'EXECUTE')
      AND NOT has_function_privilege('public',oid,'EXECUTE') AS restricted
    FROM pg_proc WHERE oid IN (to_regprocedure('app.lock_character(uuid,uuid)'),
      to_regprocedure('app.correct_character(uuid,uuid,bigint,jsonb,jsonb,text)'))`);
  if (
    guards.rows.length !== (applied.length >= 21 ? 2 : 0) ||
    guards.rows.some((row) => !row.restricted)
  )
    throw new Error(
      "Zieldatenbank ist nicht leer und der Schreibschutz passt nicht zum Journal",
    );
  if (applied.length >= 21) {
    const access =
      await client.query(`SELECT has_any_column_privilege('mira_app','app.characters','UPDATE') OR
      has_any_column_privilege('mira_app','app.correction_receipts','INSERT,UPDATE') AS writable`);
    if (access.rows[0].writable)
      throw new Error(
        "Zieldatenbank ist nicht leer und die Korrekturrechte sind zu weit",
      );
  }
  const history = await client.query(`
    SELECT EXISTS(SELECT FROM pg_class WHERE oid=to_regclass('app.play_states') AND relowner=current_user::regrole AND relkind='r') AS present,
    (SELECT count(*)::int FROM pg_trigger t JOIN pg_proc f ON f.oid=t.tgfoid
      WHERE t.tgenabled='O' AND f.proowner=current_user::regrole AND f.prosecdef AND
        f.proconfig @> ARRAY['search_path=pg_catalog, pg_temp'] AND
        ((t.tgname='verify_play_action' AND f.oid=to_regprocedure('app.guard_play_action()')
        AND t.tgrelid IN (to_regclass('app.slot_spends'),to_regclass('app.play_transitions'))) OR
        (t.tgname='capture_play_state' AND f.oid=to_regprocedure('app.capture_play_state()') AND
        t.tgrelid IN (to_regclass('app.play_sessions'),to_regclass('app.characters'),to_regclass('app.items'),
        to_regclass('app.rule_contexts'),to_regclass('app.rule_context_packages'),to_regclass('app.rule_context_rule_sets'))))) AS triggers,
    EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('app.finish_play(uuid,uuid,text,jsonb,integer,text,text,timestamptz,bigint)')
      AND proowner=current_user::regrole AND prosecdef AND proconfig @> ARRAY['search_path=pg_catalog, pg_temp']
      AND has_function_privilege('mira_app',oid,'EXECUTE') AND NOT has_function_privilege('public',oid,'EXECUTE')) AS finish,
    coalesce(has_table_privilege('mira_app',to_regclass('app.play_states'),'DELETE,TRUNCATE'),false) OR
    coalesce(has_any_column_privilege('mira_app',to_regclass('app.play_states'),'SELECT,UPDATE,INSERT'),false) OR
    coalesce(has_any_column_privilege('mira_app',to_regclass('app.play_sessions'),'UPDATE'),false) AS excessive`);
  const state = history.rows[0],
    required = applied.length >= 22;
  if (
    state.present !== required ||
    state.triggers !== (required ? 8 : 0) ||
    state.finish !== required ||
    (required && state.excessive)
  )
    throw Error(
      "Zieldatenbank ist nicht leer und die Spielhistorie passt nicht zum Journal",
    );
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
