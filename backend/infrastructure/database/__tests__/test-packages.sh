#!/bin/sh
set -eu

owner() {
    sh /migrator-psql.sh -qAt -v VERBOSITY=verbose -c 'SET ROLE mira_owner' -c 'SET search_path = compendium' -c "$1"
}

reject() {
    if error=$(owner "$2" 2>&1) || ! echo "$error" | grep -q "ERROR:  $1:"; then
        echo "SQLSTATE $1 erwartet für $2, erhalten $error" >&2
        exit 1
    fi
}

owner "INSERT INTO packages (namespace, version, schema_version, artifact_checksum) VALUES
    ('demo','A',1,repeat('a',64)), ('demo','B',1,repeat('b',64)), ('other','A',1,repeat('a',64));
    INSERT INTO entry_identities (id, type, edition) VALUES
    ('demo:spell:light:2024','spell','2024'), ('demo:item:lamp','item',NULL);
    INSERT INTO package_entries (namespace, version, entry_id, content_hash, data) VALUES
    ('demo','A','demo:spell:light:2024',repeat('c',64),'{\"name\":\"Alt\"}'),
    ('demo','B','demo:spell:light:2024',repeat('d',64),'{\"name\":\"Neu\"}'),
    ('demo','A','demo:item:lamp',repeat('e',64),'{\"spellId\":\"demo:spell:light:2024\"}');
    INSERT INTO entry_references (namespace, version, source_id, target_id, relationship, expected_type)
    VALUES ('demo','A','demo:item:lamp','demo:spell:light:2024','grantSpell','spell')"

versions=$(owner "SELECT version, data->>'name', pg_typeof(data) FROM package_entries
    WHERE entry_id='demo:spell:light:2024' ORDER BY version")
[ "$versions" = 'A|Alt|jsonb
B|Neu|jsonb' ] || { echo "Unerwartete Fassungen $versions" >&2; exit 1; }

reject 23505 "INSERT INTO packages VALUES ('demo','A',1,repeat('f',64))"
reject 23505 "INSERT INTO entry_identities VALUES ('demo:item:lamp','spell',NULL)"
reject 23505 "INSERT INTO package_entries VALUES ('demo','A','demo:item:lamp',repeat('f',64),'{}')"
reject 23505 "INSERT INTO entry_references SELECT * FROM entry_references"
reject 23503 "INSERT INTO package_entries VALUES ('demo','C','demo:item:lamp',repeat('f',64),'{}')"
reject 23503 "INSERT INTO package_entries VALUES ('demo','B','missing',repeat('f',64),'{}')"
reject 23503 "UPDATE entry_references SET version='B'"
reject 23503 "UPDATE entry_references SET namespace='other'"
reject 23503 "UPDATE entry_references SET target_id='missing'"
reject 23502 "UPDATE packages SET artifact_checksum=NULL"
reject 23502 "UPDATE package_entries SET content_hash=NULL"
reject 23502 "UPDATE package_entries SET data=NULL"
reject 23514 "UPDATE packages SET artifact_checksum='invalid'"
reject 23514 "UPDATE package_entries SET content_hash='invalid'"
reject 23514 "UPDATE packages SET schema_version=0"

# Dieselbe Beziehung ist in B erst mit der dortigen Quellfassung zulässig.
owner "INSERT INTO package_entries (namespace, version, entry_id, content_hash, data)
    SELECT namespace, 'B', entry_id, content_hash, data FROM package_entries
    WHERE namespace='demo' AND version='A' AND entry_id='demo:item:lamp';
    INSERT INTO entry_references (namespace, version, source_id, target_id, relationship, expected_type)
    VALUES ('demo','B','demo:item:lamp','demo:spell:light:2024','grantSpell','spell')"
links=$(owner "SELECT version FROM entry_references
    WHERE namespace='demo' AND source_id='demo:item:lamp' AND target_id='demo:spell:light:2024'
    AND relationship='grantSpell' AND expected_type='spell' ORDER BY version")
[ "$links" = 'A
B' ] || { echo "Quellfassungen für Eintragsverweise fehlen: $links" >&2; exit 1; }
echo 'Gleiche Beziehung in A und B bestanden'

# Ein Verweis braucht die Zielidentität, die Auswahl der Zielfassung folgt erst im Regelkontext.
owner "BEGIN;
    DELETE FROM package_entries WHERE version='A' AND entry_id='demo:spell:light:2024';
    ROLLBACK;"
echo 'Paketstände, Identitäten, Fassungen und Beziehungen bestanden'

context=$(owner 'INSERT INTO app.rule_contexts(id) VALUES(gen_random_uuid()) RETURNING id')
account=$(owner "INSERT INTO app.accounts(id,email,password_hash) VALUES(gen_random_uuid(),'owner@example.test','fixture') RETURNING id")
character="INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version) VALUES(gen_random_uuid(),'$account','$context','Probe','{}',1)"
id=$(owner "$character RETURNING id")
reject 23505 "$character"
reject 23503 "UPDATE app.characters SET owner_id=gen_random_uuid()"
reject 23502 "UPDATE app.characters SET owner_id=NULL"
reject 23503 "DELETE FROM app.accounts WHERE id='$account'"
reject 23503 "UPDATE app.characters SET rule_context_id=gen_random_uuid()"
reject 23502 "UPDATE app.characters SET rule_context_id=NULL"
reject 23514 "UPDATE app.characters SET revision=0"
reject 23514 "UPDATE app.characters SET schema_version=0"
item="INSERT INTO app.items(id,character_id,compendium_entry_id,quantity,equipped,attuned) VALUES(gen_random_uuid(),'$id','demo:item:lamp',1,true,false)"
owner "$item"
reject 23514 "UPDATE app.items SET compendium_entry_id=NULL"
reject 23514 "UPDATE app.items SET homebrew_entry_id=gen_random_uuid()"
reject 23503 "UPDATE app.items SET character_id=gen_random_uuid()"
reject 23503 "UPDATE app.items SET compendium_entry_id='missing'"
reject 23503 "UPDATE app.items SET compendium_entry_id=NULL,homebrew_entry_id=gen_random_uuid()"
reject 23514 "UPDATE app.items SET quantity=0"
reject 23514 "UPDATE app.items SET revision=0"
echo 'Fremdschlüssel, Revision, Menge und exklusive Herkunft geprüft'

owner "INSERT INTO app.accounts(id,email,password_hash) VALUES
    (gen_random_uuid(),'Sam@example.test','fixture'),(gen_random_uuid(),'sam@example.test','fixture');
    INSERT INTO app.sign_in_sessions(browser_digest,session_digest,account_id,signed_in_at,last_active_at)
    SELECT 'browser','session',id,now(),now() FROM app.accounts WHERE email='Sam@example.test'"
reject 23505 "INSERT INTO app.accounts(id,email,password_hash) VALUES (gen_random_uuid(),'Sam@example.test','fixture')"
reject 23505 "UPDATE app.accounts SET email='Sam@example.test' WHERE email='sam@example.test'"
reject 23505 "INSERT INTO app.sign_in_sessions SELECT 'browser','fresh',account_id,now(),now() FROM app.sign_in_sessions"
reject 23505 "INSERT INTO app.sign_in_sessions SELECT 'other','session',account_id,now(),now() FROM app.sign_in_sessions"
reject 23503 "UPDATE app.sign_in_sessions SET account_id=gen_random_uuid()"
reject 23502 "INSERT INTO app.sign_in_failures(bucket,failures) VALUES ('source',NULL)"
reject 23514 "INSERT INTO app.registration_links VALUES ('bad','Sam@example.test',gen_random_uuid(),now(),now())"
reject 23505 "INSERT INTO app.registration_approvals(email) VALUES('Sam@example.test'),('Sam@example.test')"
reject 23505 "INSERT INTO app.registration_links SELECT 'duplicate','Sam@example.test',gen_random_uuid(),now(),now()+interval '24 hours' FROM generate_series(1,2)"
echo 'Eindeutige Postfächer und Sitzungen, Kontobindung und Fehlversuche geprüft'
