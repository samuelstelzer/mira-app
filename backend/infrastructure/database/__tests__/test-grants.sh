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

for relation in app.correction_receipts app.creation_receipts app.registration_approvals app.characters app.items app.rule_contexts app.rule_context_packages app.rule_context_rule_sets homebrew.entries homebrew.entry_references; do
    schema=${relation%.*}
    table=${relation#*.}
    key=rule_context_id
    case "$table" in
        registration_approvals|characters|items|rule_contexts|entries) key=id ;;
        correction_receipts|creation_receipts) key=operation ;;
        entry_references) key=source_id ;;
    esac
    query mira_migrator -c 'SET ROLE mira_owner' -c "ALTER TABLE $relation ADD COLUMN hidden text"
    readable=$(query mira_importer -c "SELECT has_any_column_privilege(c.oid, 'SELECT')
        FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='$schema' AND c.relname='$table'")
    [ "$readable" = f ] || exit 1
    deny mira_importer "SELECT $key FROM $relation"
    for role in mira_app mira_importer; do
        # Über die OID prüfen, auch wenn mira_importer kein USAGE auf app hat.
        writable=$(query "$role" -c "SELECT has_any_column_privilege(c.oid, 'INSERT,UPDATE')
            FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
            WHERE n.nspname='$schema' AND c.relname='$table'")
        case "$role:$table" in
            mira_app:characters)
                deny "$role" "INSERT INTO $relation(hidden) VALUES ('x')"
                deny "$role" "UPDATE $relation SET hidden='x'"
                deny "$role" "UPDATE $relation SET revision=2"
                writable=$(query "$role" -c "SELECT NOT (array_agg(column_name::text ORDER BY column_name)=ARRAY['data']) FROM information_schema.column_privileges WHERE table_schema='app' AND table_name='characters' AND grantee='mira_app' AND privilege_type='UPDATE'") ;;
            mira_app:correction_receipts|mira_app:creation_receipts|mira_app:rule_contexts|mira_app:rule_context_packages|mira_app:rule_context_rule_sets)
                deny "$role" "INSERT INTO $relation(hidden) VALUES ('x')"
                writable=$(query "$role" -c "SELECT has_any_column_privilege('$relation','UPDATE')") ;;
            *) deny "$role" "INSERT INTO $relation DEFAULT VALUES" ;;
        esac
        [ "$writable" = f ] || { echo "$role: Schreibrecht auf Spalten von $relation" >&2; exit 1; }
        deny "$role" "SELECT hidden FROM $relation"
        deny "$role" "UPDATE $relation SET $key=NULL"
        deny "$role" "DELETE FROM $relation"
        deny "$role" "TRUNCATE $relation"
    done
done
query mira_app -c 'SELECT id,owner_id,rule_context_id,name,data,schema_version FROM app.characters' \
    -c 'SELECT id,character_id,compendium_entry_id,homebrew_entry_id,quantity,equipped,attuned FROM app.items' >/dev/null
deny mira_app 'INSERT INTO app.characters(revision) VALUES (9)'
deny mira_app 'INSERT INTO app.rule_contexts(revision) VALUES (9)'
deny mira_app 'UPDATE app.characters SET owner_id=gen_random_uuid()'
deny mira_importer 'SELECT owner_id FROM app.characters'
for relation in app.items app.characters; do
    for field in created_at updated_at revision; do
        if [ "$relation:$field" = app.characters:revision ]; then
            query mira_app -c 'SELECT revision FROM app.characters' >/dev/null
            continue
        fi
        if [ "$relation.$field" = app.items.revision ]; then continue; fi
        deny mira_app "SELECT $field FROM $relation"
    done
done
deny mira_importer 'SELECT count_seed FROM app.accounts'
deny mira_app 'UPDATE app.accounts SET count_seed=NULL'
query mira_app -c 'SELECT count_seed FROM app.accounts' -c 'SELECT revision FROM app.items' -c 'SELECT operation,fingerprint,outcome,owner_id FROM app.count_receipts' >/dev/null
deny mira_app 'UPDATE app.count_receipts SET outcome=NULL'
deny mira_app 'DELETE FROM app.count_receipts'
deny mira_importer 'SELECT operation FROM app.count_receipts'
deny mira_importer 'SELECT app.correct_stack(NULL,NULL,NULL,0)'
deny mira_importer 'SELECT app.create_copy(NULL,NULL,NULL,NULL)'
copy_acl=$(query mira_importer -c "SELECT has_function_privilege(p.oid,'EXECUTE'),has_function_privilege('mira_app',p.oid,'EXECUTE')
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='app' AND p.proname='create_copy'")
[ "$copy_acl" = 'f|t' ] || { echo "Unerwartete Ausführungsrechte für create_copy: $copy_acl" >&2; exit 1; }

# Test the owner function directly, without the application checks.
copy_owner=00000000-0000-4000-8000-000000000401
copy_character=00000000-0000-4000-8000-000000000402
other_owner=00000000-0000-4000-8000-000000000403
blade=00000000-0000-4000-8000-000000000404
foreign_blade=00000000-0000-4000-8000-000000000405
stack=00000000-0000-4000-8000-000000000406
spell=00000000-0000-4000-8000-000000000407
query mira_migrator -c 'SET ROLE mira_owner' -c "
    INSERT INTO app.accounts(id,email,password_hash) VALUES
        ('$copy_owner','Owner@example.test','fixture'),('$other_owner','Guest@example.test','fixture');
    INSERT INTO app.rule_contexts(id) VALUES ('$copy_owner'),('$other_owner');
    INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version)
        VALUES ('$copy_character','$copy_owner','$copy_owner','Probe','{}',1);
    INSERT INTO homebrew.entries(id,rule_context_id,type,data)
        SELECT id,ctx,kind,jsonb_build_object('translations',jsonb_build_object('de',jsonb_build_object('name','Probe')),
            'stackable',stackable,'spells','[]'::jsonb)
        FROM (VALUES
            ('$blade'::uuid,'$copy_owner'::uuid,'item',false),
            ('$foreign_blade','$other_owner','item',false),
            ('$stack','$copy_owner','item',true),
            ('$spell','$copy_owner','spell',false)
        ) AS definitions(id,ctx,kind,stackable)"
copy_check=$(query mira_app -c "BEGIN;
    SELECT app.create_copy('$other_owner','$copy_character','$blade',NULL) IS NULL,
        app.create_copy('$copy_owner','$copy_character','$foreign_blade',NULL) IS NULL,
        app.create_copy('$copy_owner','$copy_character','$stack',NULL) IS NULL,
        app.create_copy('$copy_owner','$copy_character','$spell',NULL) IS NULL;
    SELECT count(id) FROM app.items WHERE character_id='$copy_character';
    SELECT app.create_copy('$copy_owner','$copy_character','$blade',NULL) IS NOT NULL;
    ROLLBACK")
[ "$copy_check" = 't|t|t|t
0
t' ] || { echo "Unzulässige Einzelstücke: $copy_check" >&2; exit 1; }
echo 'Einzelzugang, Eigentümer, Regelkontext, Typ und Ausführungsrechte geprüft'
deny mira_importer 'SELECT app.set_equipped(NULL,NULL,NULL,true)'
deny mira_app 'UPDATE app.items SET equipped=true'
boots=00000000-0000-4000-8000-000000000408
query mira_migrator -c 'SET ROLE mira_owner' -c "
    INSERT INTO homebrew.entries(id,rule_context_id,type,data)
        VALUES ('$boots','$copy_owner','item','{\"spells\":[],\"speedBonusFeet\":5}');
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
        VALUES ('$boots','$copy_character','$boots',1,false,true),
               ('$blade','$copy_character','$blade',1,false,false)"
equipment=$(query mira_app -c "BEGIN;
    SELECT app.set_equipped('$other_owner','$copy_character','$boots',true),
           app.set_equipped('$copy_owner','$other_owner','$boots',true),
           app.set_equipped('$copy_owner','$copy_character','$blade',true);
    SELECT app.set_equipped('$copy_owner','$copy_character','$boots',true);
    SELECT app.set_equipped('$copy_owner','$copy_character','$boots',true);
    SELECT equipped,attuned,quantity,revision FROM app.items WHERE id='$boots';
    ROLLBACK;
    SELECT equipped,attuned,quantity,revision FROM app.items WHERE id='$boots'")
[ "$equipment" = 'f|f|f
t
f
t|t|1|2
f|t|1|1' ] || { echo "Ausrüstungsrechte oder Rücknahme fehlerhaft: $equipment" >&2; exit 1; }
echo 'Ausrüstungsrechte, Exemplar und Rücknahme geprüft'
shield=00000000-0000-4000-8000-000000000409
query mira_migrator -c 'SET ROLE mira_owner' -c "
    UPDATE homebrew.entries SET data='{\"spells\":[],\"armorClass\":{\"base\":18,\"modifiers\":[]}}'
       WHERE id IN ('$blade','$boots');
    INSERT INTO homebrew.entries(id,rule_context_id,type,data)
        VALUES ('$shield','$copy_owner','item','{\"spells\":[],\"armorClassBonus\":2}');
    INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
        VALUES ('$shield','$copy_character','$shield',1,false,false)"
armor=$(query mira_app -c "BEGIN;
    SELECT app.set_equipped('$copy_owner','$copy_character','$blade',true);
    SELECT app.set_equipped('$copy_owner','$copy_character','$boots',true);
    SELECT app.set_equipped('$copy_owner','$copy_character','$shield',true);
    SELECT app.set_equipped('$copy_owner','$copy_character','$blade',false);
    SELECT app.set_equipped('$copy_owner','$copy_character','$boots',true);
    SELECT app.set_equipped('$copy_owner','$copy_character','$blade',true);
    SELECT count(*) FROM app.items WHERE character_id='$copy_character' AND equipped;
    ROLLBACK")
[ "$armor" = 't
f
t
t
t
f
2' ] || { echo "Rüstungsformeln oder Schildbonus fehlerhaft: $armor" >&2; exit 1; }
deny mira_importer 'SELECT app.create_stack(NULL,NULL,NULL,NULL,1)'
query mira_app -c 'SELECT local_name FROM app.items' -c 'SELECT created_item FROM app.count_receipts' -c 'SELECT app.create_stack(NULL,NULL,NULL,NULL,1)' >/dev/null
echo 'Charakter- und Inventarrechte geprüft'
deny mira_app 'SELECT created_at FROM app.rule_contexts'
deny mira_app 'SELECT updated_at FROM app.rule_contexts'
query mira_app -c 'SELECT id,rule_context_id,revision,type,source,data FROM homebrew.entries' \
    -c 'SELECT source_id,compendium_entry_id,homebrew_entry_id,relationship,expected_type FROM homebrew.entry_references' >/dev/null
echo 'Kontext- und Homebrew-Rechte geprüft'

for table in accounts account_profiles sign_in_failures sign_in_sessions registration_sources registration_links; do
    key=bucket
    if [ "$table" = accounts ]; then key=email; fi
    if [ "$table" = account_profiles ]; then key=display_name; fi
    if [ "$table" = registration_links ]; then key=token_digest; fi
    if [ "$table" = sign_in_sessions ]; then key=browser_digest; fi
    query mira_migrator -c 'SET ROLE mira_owner' -c "ALTER TABLE app.$table ADD COLUMN hidden text"
    access=$(query mira_importer -c "SELECT has_any_column_privilege(c.oid, 'SELECT,INSERT,UPDATE')
        FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='app' AND c.relname='$table'")
    [ "$access" = f ] || { echo "mira_importer: Zugriff auf $table" >&2; exit 1; }
    deny mira_importer "SELECT $key FROM app.$table"
    deny mira_importer "INSERT INTO app.$table DEFAULT VALUES"
    deny mira_app "SELECT hidden FROM app.$table"
    deny mira_app "INSERT INTO app.$table(hidden) VALUES ('probe')"
    deny mira_app "UPDATE app.$table SET hidden=NULL"
    deny mira_app "UPDATE app.$table SET $key='other'"
    for role in mira_app mira_importer; do
        deny "$role" "DELETE FROM app.$table"
        deny "$role" "TRUNCATE app.$table"
    done
done
query mira_migrator -c 'SET ROLE mira_owner' -c "INSERT INTO app.accounts(id,email,password_hash)
    VALUES(gen_random_uuid(),'Sam@example.test','fixture')"
query mira_migrator -c 'SET ROLE mira_owner' -c "INSERT INTO app.registration_approvals(email) VALUES('New@example.test')"
query mira_app -c "INSERT INTO app.registration_links(token_digest,email,approval_id,issued_at,expires_at)
    SELECT 'probe',email,id,now(),now()+interval '24 hours' FROM app.registration_approvals"
query mira_app -c 'SELECT email,issued_at FROM app.registration_links' >/dev/null
query mira_app -c 'SELECT token_digest,approval_id,expires_at,consumed_at FROM app.registration_links' >/dev/null
query mira_app -c 'UPDATE app.registration_links SET consumed_at=now()'
query mira_app -c "WITH saved AS (INSERT INTO app.accounts(id,email,password_hash) VALUES(gen_random_uuid(),'Registered@example.test','fixture') RETURNING id)
    INSERT INTO app.account_profiles(account_id,display_name,email_verified_at) SELECT id,'Ana',now() FROM saved"
deny mira_app "INSERT INTO app.accounts(id,email,password_hash,suspended) VALUES(gen_random_uuid(),'Other@example.test','fixture',false)"
deny mira_app "UPDATE app.accounts SET id=gen_random_uuid()"
deny mira_app "SELECT display_name FROM app.account_profiles"
deny mira_app "UPDATE app.account_profiles SET email_verified_at=now()"
deny mira_app 'DELETE FROM app.registration_links'
deny mira_app 'UPDATE app.registration_links SET expires_at=now()'
deny mira_app "INSERT INTO app.registration_approvals(email) VALUES('Bad@example.test')"
query mira_app -c "INSERT INTO app.registration_sources(bucket,requests) VALUES('peer',ARRAY[1])" \
    -c "UPDATE app.registration_sources SET requests=ARRAY[2] WHERE bucket='peer'"
[ "$(query mira_app -c "SELECT requests FROM app.registration_sources WHERE bucket='peer'")" = '{2}' ] || exit 1
query mira_app -c 'SELECT id,email,password_hash,suspended FROM app.accounts' >/dev/null
deny mira_app 'UPDATE app.accounts SET suspended=true'
deny mira_app "INSERT INTO app.sign_in_sessions(return_from) VALUES ('foreign')"
query mira_app -c "UPDATE app.sign_in_sessions SET return_from=NULL WHERE return_from IS NOT NULL"
deny mira_app "UPDATE app.accounts SET password_hash='other'"
for value in 1797714975881 1797714975882; do
    query mira_app -c "INSERT INTO app.sign_in_failures(bucket,failures) VALUES ('source',ARRAY[$value])
        ON CONFLICT (bucket) DO UPDATE SET failures=excluded.failures"
    query mira_app -c "INSERT INTO app.sign_in_sessions(browser_digest,session_digest,account_id,signed_in_at,last_active_at)
        SELECT 'browser','$value',id,now(),now() FROM app.accounts WHERE NOT suspended AND email='Sam@example.test'
        ON CONFLICT (browser_digest) DO UPDATE SET session_digest=excluded.session_digest,
        account_id=excluded.account_id,signed_in_at=excluded.signed_in_at,last_active_at=excluded.last_active_at"
done
[ "$(query mira_app -c "SELECT failures FROM app.sign_in_failures WHERE bucket='source'")" = '{1797714975882}' ] || exit 1
session=$(query mira_app -c "SELECT session_digest FROM app.sign_in_sessions JOIN app.accounts ON account_id=id
    WHERE browser_digest='browser' AND signed_in_at=last_active_at AND email='Sam@example.test'")
[ "$session" = '1797714975882' ] || exit 1
echo 'Konten und Profile nur anlegbar, Anmeldung mit gezielten Schreibrechten geprüft'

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
    deny "$role" 'DROP TABLE compendium.entry_references'
    deny "$role" 'DROP FUNCTION compendium.install_package(jsonb)'
    deny "$role" 'ALTER FUNCTION compendium.install_package(jsonb) OWNER TO mira_app'
    deny "$role" 'CREATE SCHEMA forbidden'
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
echo 'Neue Spalte auf allen vier Tabellen für mira_app und mira_importer gesperrt'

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
    [ "$readable" = f ] || { echo "mira_importer: Leserecht auf $table" >&2; exit 1; }
    deny mira_importer "SELECT * FROM compendium.$table"
done
access=$(query mira_importer -c "SELECT has_schema_privilege('app','USAGE'), has_schema_privilege('homebrew','USAGE')")
[ "$access" = 'f|f' ] || exit 1
echo 'mira_owner, mira_app und mira_importer bestanden'

# Direkter Aufruf mit separatem Login, ohne TypeScript und ohne Tabellenrechte.
payload='{
  "manifest":{"namespace":"probe","version":"A","schemaVersion":1},
  "checksum":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "entries":[
    {"id":"probe:item:lamp","type":"item","schemaVersion":1,
     "contentHash":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
     "data":{"spells":[{"key":"light","spellId":"probe:spell:light"}]}},
    {"id":"probe:spell:light","type":"spell","schemaVersion":1,
     "contentHash":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
     "data":{"translations":{"de":{"name":"Licht"}}}}
  ],
  "references":[{"sourceId":"probe:item:lamp","targetId":"probe:spell:light",
    "relationship":"grantSpell","expectedType":"spell"}]
}'
install="SELECT compendium.install_package('$payload'::jsonb)"
deny mira_app "$install"
query mira_importer -c "$install"
result=$(query mira_importer -c "SELECT current_user, artifact_checksum=repeat('a',64)
    FROM compendium.packages WHERE namespace='probe' AND version='A'")
[ "$result" = 'mira_importer|t' ] || exit 1
result=$(query mira_app -c "SELECT count(*) FROM compendium.package_entries WHERE namespace='probe' AND version='A'" \
    -c "SELECT source_id, target_id, relationship, expected_type FROM compendium.entry_references
        WHERE namespace='probe' AND version='A'")
[ "$result" = '2
probe:item:lamp|probe:spell:light|grantSpell|spell' ] || exit 1
echo 'mira_importer installiert und liest, mira_app kann nicht installieren'

reject_install() {
    if error=$(query mira_importer -c "SELECT compendium.install_package($1)" 2>&1) ||
       ! echo "$error" | grep -q "ERROR:  $2:"; then
        echo "mira_importer: SQLSTATE $2 erwartet, erhalten $error" >&2
        exit 1
    fi
}
reject_install "'$payload'::jsonb" 23505
reject_install "jsonb_set('$payload','{entries,1,id}','\"probe:spell:later\"')" 23505
reject_install "jsonb_set('$payload','{references,0,relationship}','\"later\"')" 23505
next="jsonb_set('$payload','{manifest,version}','\"B\"')"
reject_install "jsonb_set($next,'{entries}','[]')" P0001
reject_install "jsonb_set($next,'{entries,0,schemaVersion}','2')" P0001
reject_install "jsonb_set($next,'{entries,1,edition}','\"2024\"')" P0001
reject_install "jsonb_set($next,'{references,0,expectedType}','\"rule\"')" P0001
reject_install "jsonb_set($next,'{references,0,targetId}','\"demo:spell:light:2024\"')" P0001
[ "$(query mira_importer -c "SELECT version FROM compendium.packages WHERE namespace='probe'")" = A ] || exit 1

# Nur der Paketschlüssel kollidiert. Beide Fassungen und die Beziehung sind neu.
addition=$(printf '%s' "$payload" | sed 's/probe:item:lamp/probe:item:ring/g;s/probe:spell:light/probe:spell:glow/g')
package_rows() {
    query mira_migrator -c 'SET ROLE mira_owner' -c "
        SELECT 'packages', xmin, to_jsonb(p) FROM compendium.packages p
        UNION ALL SELECT 'identities', xmin, to_jsonb(i) FROM compendium.entry_identities i
        UNION ALL SELECT 'entries', xmin, to_jsonb(e) FROM compendium.package_entries e
        UNION ALL SELECT 'references', xmin, to_jsonb(r) FROM compendium.entry_references r
        ORDER BY 1, 3"
}
before=$(package_rows)
reject_install "'$addition'::jsonb" 23505
after=$(package_rows)
[ "$before" = "$after" ] || { echo 'Nachtrag änderte den Bestand' >&2; exit 1; }

query mira_importer -c "SELECT compendium.install_package(jsonb_set('$addition','{manifest,version}','\"B\"'))"
link=$(query mira_app -c "SELECT source_id, target_id FROM compendium.entry_references
    WHERE namespace='probe' AND version='B'")
[ "$link" = 'probe:item:ring|probe:spell:glow' ] || exit 1
echo 'Neue Fassungen mit neuer Beziehung in A abgewiesen und in B installiert'

for role in mira_importer mira_app; do
    deny "$role" "INSERT INTO compendium.package_entries (namespace,version,entry_id,content_hash,data)
        VALUES ('probe','A','demo:item:lamp',repeat('a',64),'{}')"
    deny "$role" "INSERT INTO compendium.entry_references
        (namespace,version,source_id,target_id,relationship,expected_type)
        VALUES ('probe','A','probe:item:lamp','probe:spell:light','later','spell')"
done
echo 'Nachträge, Änderungen, Löschen, DDL und Rollenwechsel verweigert'
