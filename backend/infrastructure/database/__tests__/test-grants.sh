#!/bin/sh
set -eu

query() {
    login=$1
    shift
    sh /role-psql.sh "$login" -qAt -v VERBOSITY=verbose "$@"
}

deny() {
    if error=$(query "$1" -c "$2" 2>&1) || ! echo "$error" | grep -q 'ERROR:  42501:'; then
        echo "$1: SQLSTATE 42501 erwartet für $2, erhalten $error" >&2
        exit 1
    fi
}

owners=$(query mira_migrator -c "SELECT DISTINCT pg_get_userbyid(owner) FROM (
    SELECT nspowner AS owner FROM pg_namespace WHERE nspname IN ('app','homebrew','compendium','drizzle')
    UNION ALL SELECT relowner FROM pg_class JOIN pg_namespace ON relnamespace=pg_namespace.oid
    WHERE nspname IN ('app','homebrew','compendium','drizzle')) AS objects")
[ "$owners" = mira_owner ] || { echo "Eigentümer: $owners" >&2; exit 1; }

tables='packages entry_identities package_entries entry_references'
for table in $tables; do
    query mira_migrator -c 'SET ROLE mira_owner' -c "ALTER TABLE compendium.$table ADD COLUMN hidden text"
done
for role in mira_app mira_importer; do
    result=$(query "$role" -c "SELECT current_user, namespace, version FROM compendium.packages
        WHERE namespace='demo' AND version='A'")
    [ "$result" = "$role|demo|A" ] || exit 1
    deny "$role" 'SELECT * FROM drizzle.__drizzle_migrations'
    deny "$role" 'CREATE TABLE compendium.forbidden (id int)'
    deny "$role" 'ALTER TABLE compendium.packages ADD COLUMN forbidden text'
    deny "$role" 'SET ROLE mira_owner'
    writable=$(query "$role" -c "SELECT count(*) FROM pg_class
        WHERE relnamespace='compendium'::regnamespace AND relkind='r'
        AND has_any_column_privilege(oid, 'INSERT,UPDATE')")
    [ "$writable" = 0 ] || { echo "$role: Schreibrecht auf Spalten" >&2; exit 1; }
    for table in $tables; do
        deny "$role" "SELECT hidden FROM compendium.$table"
        deny "$role" "INSERT INTO compendium.$table DEFAULT VALUES"
        deny "$role" "DELETE FROM compendium.$table"
        deny "$role" "TRUNCATE compendium.$table"
    done
    deny "$role" "UPDATE compendium.packages SET version='C'"
    deny "$role" "UPDATE compendium.package_entries SET data='{}'"
    deny "$role" "UPDATE compendium.entry_identities SET type='item'"
    deny "$role" "UPDATE compendium.entry_references SET relationship='other'"
done
echo '05c P3 Neue Spalte auf allen vier Tabellen für DB20 und DB21 gesperrt'

query mira_app -c 'SELECT schema_version FROM compendium.packages' \
    -c 'SELECT id, type, edition FROM compendium.entry_identities' \
    -c 'SELECT namespace, version, entry_id, data FROM compendium.package_entries' \
    -c 'SELECT namespace, version, source_id, target_id, relationship, expected_type FROM compendium.entry_references' >/dev/null
deny mira_app 'SELECT artifact_checksum FROM compendium.packages'
deny mira_app 'SELECT content_hash FROM compendium.package_entries'

checksum=$(query mira_importer -c "SELECT artifact_checksum = repeat('a',64) FROM compendium.packages
    WHERE namespace='demo' AND version='A'")
[ "$checksum" = t ] || exit 1
deny mira_importer 'SELECT schema_version FROM compendium.packages'
for table in entry_identities package_entries entry_references; do
    readable=$(query mira_importer -c "SELECT has_any_column_privilege('compendium.$table','SELECT')")
    [ "$readable" = f ] || { echo "DB21: Leserecht auf $table" >&2; exit 1; }
    deny mira_importer "SELECT * FROM compendium.$table"
done
access=$(query mira_importer -c "SELECT has_schema_privilege('app','USAGE'), has_schema_privilege('homebrew','USAGE')")
[ "$access" = 'f|f' ] || exit 1
echo '05c DB18, DB20 und DB21 bestanden'
