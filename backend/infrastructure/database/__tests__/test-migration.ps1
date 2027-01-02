param([Parameter(Mandatory)][ValidatePattern('^mira-roles-[a-f0-9]{32}$')][string]$Project, [switch]$PackageImport)
$ErrorActionPreference = 'Stop'
$compose = @('compose', '--env-file', '.env.example', '-f', 'compose.yaml', '-p', $Project)
$endpoint = docker @compose port db 5432
if ($LASTEXITCODE -or $endpoint -notmatch '^127\.0\.0\.1:(\d+)$') { throw 'Kein isolierter Testport.' }
$port = $Matches[1]

function Invoke-OwnerSql([string]$Sql) {
    docker @compose exec -T db sh /migrator-psql.sh -qAt -c 'SET ROLE mira_owner' -c $Sql
    if ($LASTEXITCODE) { throw 'SQL als mira_owner fehlgeschlagen.' }
}

function Assert-DatabaseState([string]$Expected) {
    $actual = Invoke-OwnerSql "SELECT string_agg(nspname, ',' ORDER BY nspname)
        FROM pg_namespace WHERE nspname !~ '^pg_' AND nspname <> 'information_schema'"
    if ($actual -cne $Expected) { throw "Schemas erwartet $Expected, erhalten $actual" }
}

function Invoke-TestCommand([string[]]$Arguments, [string]$PasswordName, [string]$ExpectedError) {
    $start = [Diagnostics.ProcessStartInfo]::new('mise')
    $start.WorkingDirectory = $PWD.Path
    $start.RedirectStandardError = $true
    $start.CreateNoWindow = $true
    foreach ($name in 'MIRA_DB_PASSWORD','MIRA_DB_ADMIN_PASSWORD','MIRA_DB_IMPORTER_PASSWORD','MIRA_DB_MIGRATOR_PASSWORD') {
        if ($name -ne $PasswordName) { [void]$start.Environment.Remove($name) }
    }
    $start.Environment['MIRA_DB_HOST'] = '127.0.0.1'
    $start.Environment['MIRA_DB_PORT'] = $port
    foreach ($argument in $arguments) { $start.ArgumentList.Add($argument) }
    $process = [Diagnostics.Process]::Start($start)
    try {
        $stderr = $process.StandardError.ReadToEndAsync()
        if (!$process.WaitForExit(30000)) {
            $process.Kill($true)
            throw 'Testprozess beendet sich nicht.'
        }
        $output = $stderr.GetAwaiter().GetResult()
        if ($ExpectedError) {
            if (!$process.ExitCode -or !$output.Contains($ExpectedError)) {
                throw "Fehler erwartet ($ExpectedError), erhalten $output"
            }
        } elseif ($process.ExitCode) { throw "Testprozess fehlgeschlagen. $output" }
    } finally {
        $process.Dispose()
    }
}

function Invoke-Migration([switch]$ExpectNonEmpty, [switch]$ImportOnly) {
    $arguments = 'run','db:migrate'
    if ($ImportOnly) {
        $arguments = 'exec','--','node','--input-type=module','--eval',"import './backend/app/migrate.ts'"
    }
    $expected = if ($ExpectNonEmpty) { 'Zieldatenbank ist nicht leer' }
    Invoke-TestCommand $arguments 'MIRA_DB_MIGRATOR_PASSWORD' $expected
}

if ($PackageImport) {
    # Ein geerbter Host darf den mira_app-Abruf nicht aus dem Compose-Projekt leiten.
    $env:MIRA_DB_HOST = 'db.invalid'
    Invoke-TestCommand @('exec','--','node','--eval',"require('node:assert/strict').equal(process.env.MIRA_DB_HOST, '127.0.0.1')")
    Invoke-Migration
    & "$PSScriptRoot/test-import.ps1"
    return
}

Invoke-Migration -ImportOnly
Assert-DatabaseState 'public'
Write-Output 'Modul geladen ohne Migration'
Invoke-OwnerSql 'CREATE TABLE public.marker AS SELECT 42 AS value'
Invoke-Migration -ExpectNonEmpty
Assert-DatabaseState 'public'
if ((Invoke-OwnerSql 'SELECT value FROM public.marker') -ne '42') { throw 'Marker verändert.' }
Invoke-OwnerSql 'DROP TABLE public.marker'
Write-Output 'Fremder Bestand geschützt'

$journal = (Get-Content -Raw "$PSScriptRoot/../migrations/meta/_journal.json" | ConvertFrom-Json).entries
$initial = $journal[0]
$hashes = @(foreach ($entry in $journal) {
    (Get-FileHash "$PSScriptRoot/../migrations/$($entry.tag).sql" -Algorithm SHA256).Hash.ToLowerInvariant()
})
$hash = $hashes[0]
function Assert-Journal {
    $actual = @(Invoke-OwnerSql 'SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id')
    if ($actual.Count -ne $journal.Count) { throw 'Journal unvollständig.' }
    foreach ($entry in $journal) {
        if ($actual[$entry.idx] -cne "$($hashes[$entry.idx])|$($entry.when)") { throw "Journalfehler $($entry.tag)" }
    }
}
Invoke-OwnerSql "CREATE SCHEMA drizzle;
    CREATE TABLE drizzle.__drizzle_migrations (id serial PRIMARY KEY, hash text NOT NULL, created_at bigint);
    INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (repeat('f',64), $($initial.when))"
Invoke-Migration -ExpectNonEmpty
Assert-DatabaseState 'drizzle,public'
Invoke-OwnerSql 'DELETE FROM drizzle.__drizzle_migrations'
Invoke-Migration -ExpectNonEmpty
Assert-DatabaseState 'drizzle,public'
Write-Output 'Fremdes und leeres Journal abgewiesen'
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('$hash', $($initial.when))"
Invoke-Migration -ExpectNonEmpty
Assert-DatabaseState 'drizzle,public'
Invoke-OwnerSql 'DROP TABLE drizzle.__drizzle_migrations; DROP SCHEMA drizzle'
Write-Output 'Kopiertes Journal ohne Mira-Tabellen abgewiesen'

Invoke-Migration
Assert-DatabaseState 'app,compendium,drizzle,homebrew,public'
Write-Output 'Schemas erstellt'
Assert-Journal
docker @compose exec -T db sh -c (Get-Content -Raw "$PSScriptRoot/test-packages.sh")
if ($LASTEXITCODE) { throw 'Paketprobe fehlgeschlagen.' }

$packageTables = 'compendium.packages', 'compendium.entry_identities',
    'compendium.package_entries', 'compendium.entry_references'
$tables = $packageTables + 'drizzle.__drizzle_migrations'
function Get-RowSnapshotSql([string[]]$Names) {
    ($Names | ForEach-Object { "SELECT '$_', t.xmin, to_jsonb(t) FROM $_ t" }) -join ' UNION ALL '
}
$snapshot = Get-RowSnapshotSql $tables
$dropRegistration = 'DROP TABLE app.registration_sources, app.registration_links, app.registration_approvals;'
$forgetOwnership = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[8].when);"
$forgetProfiles = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[9].when);"
$forgetState = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[21].when);"
$removeState = @'
DROP FUNCTION app.finish_play(uuid,uuid,text,jsonb,integer,text,text,timestamptz,bigint);
DROP TRIGGER verify_play_action ON app.slot_spends;
DROP TRIGGER verify_play_action ON app.play_transitions;
DROP FUNCTION app.guard_play_action();
DROP TRIGGER capture_play_state ON app.play_sessions;
DROP TRIGGER capture_play_state ON app.characters;
DROP TRIGGER capture_play_state ON app.items;
DROP TRIGGER capture_play_state ON app.rule_contexts;
DROP TRIGGER capture_play_state ON app.rule_context_packages;
DROP TRIGGER capture_play_state ON app.rule_context_rule_sets;
DROP FUNCTION app.capture_play_state();
DROP TABLE app.play_states;
DROP FUNCTION app.play_state(uuid);
DROP FUNCTION app.play_context(uuid);
DROP FUNCTION app.play_clock();
GRANT UPDATE (ended_at,played_ms,finish_reference) ON app.play_sessions TO mira_app;
'@
$oldEnd = ((Get-Content -Raw "$PSScriptRoot/../migrations/$($journal[16].tag).sql") -split '--> statement-breakpoint' | Where-Object { $_ -match 'CREATE FUNCTION app.record_play_end' }).Replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION')
$oldRevision = ((Get-Content -Raw "$PSScriptRoot/../migrations/$($journal[13].tag).sql") -split '--> statement-breakpoint' | Where-Object { $_ -match 'CREATE FUNCTION app.advance_character_revision' }).Replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION')
$dropState = "$removeState $oldEnd $oldRevision $forgetState"
Invoke-OwnerSql $forgetState
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[21])',$($journal[21].when)); ALTER TABLE app.slot_spends DISABLE TRIGGER verify_play_action"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql $dropState
$forgetGuard = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[20].when);"
$dropGuard = "DROP FUNCTION app.correct_character(uuid,uuid,bigint,jsonb,jsonb,text); DROP FUNCTION app.lock_character(uuid,uuid); $forgetGuard"
Invoke-OwnerSql $forgetGuard
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[20])',$($journal[20].when)); GRANT UPDATE(data) ON app.characters TO mira_app"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "REVOKE UPDATE(data) ON app.characters FROM mira_app; $dropGuard"
Invoke-OwnerSql "GRANT UPDATE ON app.characters TO mira_app"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "REVOKE UPDATE ON app.characters FROM mira_app"
$forgetCounters = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[19].when);"
Invoke-OwnerSql $forgetCounters
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[19])',$($journal[19].when)); ALTER TABLE app.slot_spends DROP COLUMN link_key"
Invoke-Migration -ExpectNonEmpty
$previous = (Get-Content -Raw "$PSScriptRoot/../migrations/$($journal[18].tag).sql") -split '--> statement-breakpoint'
Invoke-OwnerSql "ALTER TABLE app.slot_spends DROP COLUMN counter_source, DROP COLUMN counter_key; $forgetCounters $($previous[4]) $($previous[-1])"
$forgetDice = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[18].when);"
Invoke-OwnerSql $forgetDice
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[18])',$($journal[18].when)); ALTER TABLE app.slot_spends DROP CONSTRAINT spend_source"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "ALTER TABLE app.slot_spends DROP COLUMN class_id, DROP COLUMN die, DROP COLUMN amount, ALTER COLUMN rank SET NOT NULL; $forgetDice"
$forgetSpends = "$forgetCounters $forgetDice DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[17].when);"
Invoke-OwnerSql $forgetSpends
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[17])',$($journal[17].when)); ALTER TABLE app.slot_spends DISABLE TRIGGER apply_slot_spend"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "DROP TABLE app.slot_spends; DROP FUNCTION app.apply_slot_spend(); $forgetSpends"
$forgetPlay = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[14].when);"
$forgetTransitions = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[15].when);"
$forgetFinish = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[16].when);"
$dropFinish = "DROP TRIGGER record_play_end ON app.play_sessions; DROP FUNCTION app.record_play_end();
 ALTER TABLE app.play_sessions DROP COLUMN ended_at, DROP COLUMN played_ms, DROP COLUMN finish_reference, DROP COLUMN ending_state;
 ALTER TABLE app.play_transitions DROP COLUMN checkpoint; $forgetFinish"
Invoke-OwnerSql $forgetFinish
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[16])',$($journal[16].when)); ALTER TABLE app.play_sessions DISABLE TRIGGER record_play_end"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql $dropFinish
$dropTransitions = "$dropFinish DROP TABLE app.play_transitions; $forgetTransitions"
Invoke-OwnerSql $forgetTransitions
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[15])',$($journal[15].when)); DROP TABLE app.play_transitions"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql $forgetTransitions
$dropPlay = "$dropState $dropGuard DROP TABLE app.slot_spends; DROP FUNCTION app.apply_slot_spend(); $forgetSpends $dropTransitions DROP TABLE app.play_sessions; $forgetPlay"
Invoke-OwnerSql $forgetPlay
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[14])',$($journal[14].when)); DROP TABLE app.play_sessions"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql $forgetPlay
$dropReceipts = "$dropPlay DROP TRIGGER advance_character_revision ON app.characters; DROP FUNCTION app.advance_character_revision();
DROP TABLE app.correction_receipts; REVOKE SELECT (revision), UPDATE (data) ON app.characters FROM mira_app;
DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[13].when); DROP TABLE app.creation_receipts; DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[12].when);"
$dropCreation = "$dropReceipts
REVOKE INSERT (id) ON app.rule_contexts FROM mira_app;
REVOKE INSERT (rule_context_id,namespace,version) ON app.rule_context_packages FROM mira_app;
REVOKE INSERT (rule_context_id,compendium_entry_id) ON app.rule_context_rule_sets FROM mira_app;
REVOKE INSERT (id,owner_id,rule_context_id,name,data,schema_version) ON app.characters FROM mira_app;
ALTER TABLE app.characters DROP COLUMN creation_id, DROP COLUMN creation_digest; DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[11].when);"
Invoke-OwnerSql 'ALTER TABLE app.characters DROP COLUMN creation_id'
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql ($dropCreation.Replace($dropPlay,'').Replace('DROP COLUMN creation_id, ', ''))
$forgetReturn = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[10].when);"
$dropReturn = "DROP TRIGGER end_suspended_sessions ON app.accounts; DROP FUNCTION app.end_suspended_sessions(); ALTER TABLE app.sign_in_sessions DROP COLUMN return_from; $forgetReturn"
$dropProfiles = "$dropReturn DROP TABLE app.account_profiles; $forgetProfiles"
Invoke-OwnerSql $forgetReturn
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[10])',$($journal[10].when)); ALTER TABLE app.accounts DISABLE TRIGGER end_suspended_sessions"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql $dropReturn
Invoke-OwnerSql $forgetProfiles
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[9])',$($journal[9].when)); DROP TABLE app.account_profiles"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql $forgetProfiles
$dropOwnership = "$dropCreation $dropProfiles ALTER TABLE app.characters DROP COLUMN owner_id; $forgetOwnership"
Invoke-OwnerSql $forgetOwnership
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[8])',$($journal[8].when))"
Invoke-OwnerSql 'ALTER TABLE app.characters DROP COLUMN owner_id'
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql $forgetOwnership
$forgetPreview = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[7].when);"
$forgetRegistration = "$forgetPreview DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[6].when);"
Invoke-OwnerSql $forgetPreview
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql 'ALTER TABLE app.registration_links DROP COLUMN consumed_at'
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[7])',$($journal[7].when))"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql $forgetRegistration
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[6])',$($journal[6].when))"
Invoke-OwnerSql 'DROP TABLE app.registration_links'
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "DROP TABLE app.registration_sources, app.registration_approvals; $forgetRegistration"
$dropSignIn = 'DROP TABLE app.sign_in_sessions, app.sign_in_failures, app.accounts;'
$forgetSignIn = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[5].when);"
Invoke-OwnerSql $forgetSignIn
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[5])',$($journal[5].when))"
Invoke-OwnerSql 'DROP TABLE app.sign_in_failures'
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "DROP TABLE app.sign_in_sessions, app.accounts; $forgetSignIn"
$dropCharacters = 'DROP TABLE app.items, app.characters;'
$forgetCharacters = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[4].when);"
Invoke-OwnerSql $forgetCharacters
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[4])',$($journal[4].when))"
Invoke-OwnerSql $dropCharacters
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql $forgetCharacters
Invoke-OwnerSql @'
INSERT INTO compendium.entry_identities (id,type,edition) VALUES
    ('demo:rule-set:standard:2024','rule-set','2024'), ('demo:rule:maximum','rule',NULL);
INSERT INTO compendium.package_entries (namespace,version,entry_id,content_hash,data) VALUES
    ('demo','A','demo:rule-set:standard:2024',repeat('1',64),'{"rules":{"abilityScoreMaximum":"demo:rule:maximum"}}'),
    ('demo','A','demo:rule:maximum',repeat('2',64),'{"mechanic":"abilityScoreMaximum","default":20}');
INSERT INTO compendium.entry_references VALUES
    ('demo','A','demo:rule-set:standard:2024','demo:rule:maximum','abilityScoreMaximum','rule');
INSERT INTO app.rule_context_packages SELECT id,'demo','A' FROM app.rule_contexts;
INSERT INTO app.rule_context_rule_sets SELECT id,'demo:rule-set:standard:2024' FROM app.rule_contexts;
INSERT INTO homebrew.entries(id,rule_context_id,type,data)
    SELECT gen_random_uuid(),id,'item','{"spells":[{"key":"light","spellId":"demo:spell:light:2024"}]}' FROM app.rule_contexts;
INSERT INTO homebrew.entry_references(source_id,compendium_entry_id,relationship,expected_type)
    SELECT id,'demo:spell:light:2024','grantSpell','spell' FROM homebrew.entries;
'@
$contextTables = 'app.rule_contexts','app.rule_context_packages','app.rule_context_rule_sets',
    'homebrew.entries','homebrew.entry_references'
# Nur neue Journaleinträge dürfen beim Vergleich hinzukommen.
$oldRows = "$(Get-RowSnapshotSql ($contextTables + $tables)) WHERE created_at < $($journal[4].when)"
$previous = @(Invoke-OwnerSql $oldRows)
foreach ($table in $contextTables) {
    if (!($previous -like "$table|*")) { throw "0003 ohne Testbestand in $table." }
}
Invoke-Migration
Assert-Journal
if (Compare-Object $previous @(Invoke-OwnerSql $oldRows) -CaseSensitive) { throw '0004 änderte Altbestand.' }
Invoke-OwnerSql "$dropOwnership $dropRegistration $forgetRegistration $dropSignIn $forgetSignIn"
$insertCharacter = @'
INSERT INTO app.characters(id,rule_context_id,name,data,schema_version)
    SELECT gen_random_uuid(),id,'Probe','{}',1 FROM app.rule_contexts;
INSERT INTO app.items(id,character_id,homebrew_entry_id,quantity,equipped,attuned)
    SELECT gen_random_uuid(),c.id,e.id,1,true,false FROM app.characters c JOIN homebrew.entries e USING(rule_context_id);
'@
$characterTables = $contextTables + 'app.characters' + 'app.items'
Invoke-OwnerSql $insertCharacter
$oldRows = "$(Get-RowSnapshotSql ($characterTables + $tables)) WHERE created_at < $($journal[5].when)"
$previous = @(Invoke-OwnerSql $oldRows)
if (!($previous -like 'app.items|*')) { throw '0004 ohne Inventar.' }
Invoke-TestCommand @('run','db:migrate') 'MIRA_DB_MIGRATOR_PASSWORD' 'Eigentümerzuordnung'
if (Compare-Object $previous @(Invoke-OwnerSql $oldRows) -CaseSensitive) { throw 'Fehlende Zuordnung änderte Altbestand.' }
Invoke-OwnerSql 'CREATE TABLE app.character_owner_mapping(character_id uuid PRIMARY KEY, account_id uuid NOT NULL);
    INSERT INTO app.character_owner_mapping SELECT id,gen_random_uuid() FROM app.characters'
Invoke-TestCommand @('run','db:migrate') 'MIRA_DB_MIGRATOR_PASSWORD' 'Eigentümerzuordnung'
Invoke-OwnerSql 'DROP TABLE app.character_owner_mapping; DELETE FROM app.items; DELETE FROM app.characters'
Invoke-Migration
Assert-Journal
Invoke-OwnerSql "$dropOwnership $insertCharacter"
Invoke-OwnerSql @'
INSERT INTO app.accounts(id,email,password_hash) VALUES(gen_random_uuid(),'Jo@example.test','fixture');
INSERT INTO app.sign_in_sessions SELECT 'browser','session',id,now(),now() FROM app.accounts;
INSERT INTO app.sign_in_failures VALUES ('source',ARRAY[1797714975881]);
'@
Invoke-OwnerSql 'CREATE TABLE app.character_owner_mapping AS SELECT c.id AS character_id,a.id AS account_id FROM app.characters c CROSS JOIN app.accounts a'
$signInTables = 'app.accounts','app.sign_in_sessions','app.sign_in_failures'
Invoke-OwnerSql "$dropRegistration $forgetRegistration"
$characterRows = "SELECT id,rule_context_id,name,data,schema_version,revision,created_at,updated_at FROM app.characters"
$priorCharacters = @(Invoke-OwnerSql $characterRows)
$oldRows = "$(Get-RowSnapshotSql ($contextTables + 'app.items' + $signInTables + $tables)) WHERE created_at < $($journal[6].when)" -replace 'to_jsonb\(t\) FROM app.sign_in_sessions', "to_jsonb(t)-'return_from' FROM app.sign_in_sessions"
$previous = @(Invoke-OwnerSql $oldRows)
Invoke-Migration
Assert-Journal
if (Compare-Object $previous @(Invoke-OwnerSql $oldRows) -CaseSensitive) { throw '0006 änderte Altbestand.' }
Invoke-OwnerSql @'
DO $$ BEGIN
 IF NOT EXISTS (SELECT FROM app.characters)
 OR EXISTS (SELECT FROM app.characters c WHERE owner_id IS DISTINCT FROM
 (SELECT account_id FROM app.character_owner_mapping WHERE character_id=c.id))
 THEN RAISE EXCEPTION 'Eigentümer falsch'; END IF;
END $$;
INSERT INTO app.registration_approvals(email) VALUES('Test@example.test');
INSERT INTO app.registration_links SELECT 'probe',email,id,now(),now()+interval '24 hours' FROM app.registration_approvals;
INSERT INTO app.registration_sources VALUES('peer',ARRAY[1797714975881]);
'@
if (Compare-Object $priorCharacters @(Invoke-OwnerSql $characterRows) -CaseSensitive) { throw 'Eigentümermigration änderte Figur.' }
$registrationTables = 'app.registration_links','app.registration_approvals','app.registration_sources'
Invoke-OwnerSql "$dropOwnership $forgetPreview ALTER TABLE app.registration_links DROP COLUMN consumed_at"
$issues = 'SELECT xmin,token_digest,email,approval_id,issued_at,expires_at FROM app.registration_links'
$previous = @(Invoke-OwnerSql $issues)
Invoke-Migration
Assert-Journal
if (Compare-Object $previous @(Invoke-OwnerSql $issues) -CaseSensitive) { throw '0007 änderte bestehende Links.' }
if ((Invoke-OwnerSql 'SELECT count(consumed_at) FROM app.registration_links') -ne '0') { throw '0007 verbrauchte Links.' }
Invoke-OwnerSql 'DROP TABLE app.character_owner_mapping'
Invoke-OwnerSql "INSERT INTO app.account_profiles SELECT id,'Jo',now() FROM app.accounts"
$signInTables += 'app.account_profiles'
Invoke-OwnerSql "$dropReceipts UPDATE app.characters SET creation_id=gen_random_uuid(),creation_digest=repeat('a',64) WHERE id=(SELECT id FROM app.characters LIMIT 1)"
Invoke-Migration
Assert-Journal
$backfill = Invoke-OwnerSql "SELECT count(*) FROM app.creation_receipts r JOIN app.characters c ON (c.owner_id,c.creation_id,c.creation_digest,c.id)=(r.owner_id,r.operation,r.fingerprint,r.character_id) WHERE r.outcome='saved'"
if ($backfill -ne '1' -or (Invoke-OwnerSql 'SELECT count(*) FROM app.creation_receipts') -ne '1') { throw '0012 übernahm die Erstanlage nicht eindeutig.' }
# Exercise the actual constraints without modifying the backfill or repeat snapshot.
Invoke-OwnerSql @'
BEGIN;
DO $body$
DECLARE
 original app.characters%ROWTYPE;
 other uuid := gen_random_uuid();
 ctx uuid := gen_random_uuid();
 second_id uuid := gen_random_uuid();
 invalid text;
BEGIN
 SELECT * INTO STRICT original FROM app.characters WHERE creation_id IS NOT NULL;
 BEGIN
   UPDATE app.characters SET creation_digest=NULL WHERE id=original.id;
   RAISE EXCEPTION 'Missing creation digest accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
   UPDATE app.characters SET creation_id=NULL WHERE id=original.id;
   RAISE EXCEPTION 'Unpaired creation digest accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO app.accounts(id,email,password_hash) VALUES(other,'Separate@example.test','fixture');
 INSERT INTO app.rule_contexts(id) VALUES(ctx);
 INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version,creation_id,creation_digest)
 VALUES(second_id,other,ctx,'Second',original.data,original.schema_version,original.creation_id,original.creation_digest);
 BEGIN
   UPDATE app.characters SET owner_id=original.owner_id WHERE id=second_id;
   RAISE EXCEPTION 'Duplicate owner creation accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;

 INSERT INTO app.creation_receipts VALUES(other,original.creation_id,'second','saved',second_id);
 BEGIN
   INSERT INTO app.creation_receipts VALUES(other,original.creation_id,'again','rules',NULL);
   RAISE EXCEPTION 'Duplicate creation receipt accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
   INSERT INTO app.creation_receipts VALUES(gen_random_uuid(),gen_random_uuid(),'missing','conflict',NULL);
   RAISE EXCEPTION 'Unknown creation owner accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 FOREACH invalid IN ARRAY ARRAY['saved','rules','conflict','unknown'] LOOP
   BEGIN
     INSERT INTO app.creation_receipts VALUES(other,gen_random_uuid(),'bad',invalid,
       CASE WHEN invalid='saved' THEN NULL ELSE second_id END);
     RAISE EXCEPTION 'Invalid creation outcome accepted: %',invalid;
   EXCEPTION WHEN check_violation THEN NULL; END;
 END LOOP;

 INSERT INTO app.correction_receipts VALUES
   (original.owner_id,original.creation_id,'original','saved'),
   (other,original.creation_id,'other','invalid'),
   (other,gen_random_uuid(),'conflict','conflict');
 BEGIN
   INSERT INTO app.correction_receipts VALUES(other,original.creation_id,'again','saved');
   RAISE EXCEPTION 'Duplicate correction receipt accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
   INSERT INTO app.correction_receipts VALUES(gen_random_uuid(),gen_random_uuid(),'missing','invalid');
   RAISE EXCEPTION 'Unknown correction owner accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 BEGIN
   INSERT INTO app.correction_receipts VALUES(other,gen_random_uuid(),'bad','rules');
   RAISE EXCEPTION 'Invalid correction outcome accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $body$;
ROLLBACK;
'@
Write-Output 'Eigentümerbindung, Operationsidentität, Spaltenpaare und Belegzustände für 0011 bis 0013 bestanden'
Invoke-OwnerSql @'
INSERT INTO app.play_sessions(owner_id,character_id,operation,number,started_at,last_activity_at,starting_state)
 SELECT owner_id,id,'first',1,now(),now(),'{}' FROM app.characters;
DO $$ BEGIN
 BEGIN
  UPDATE app.play_sessions SET number=0;
  RAISE EXCEPTION 'Ungültige Nummer akzeptiert';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO app.play_sessions(owner_id,character_id,operation,number,started_at,last_activity_at,starting_state)
   SELECT owner_id,character_id,'duplicate',2,now(),now(),'{}' FROM app.play_sessions;
  RAISE EXCEPTION 'Doppelstart akzeptiert';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  UPDATE app.play_sessions SET ended_at=started_at, played_ms=1, finish_reference='bad';
  RAISE EXCEPTION 'Zu lange Spielzeit akzeptiert';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
'@
Invoke-OwnerSql @'
INSERT INTO app.play_transitions SELECT operation,1,'pause',now() FROM app.play_sessions;
DO $$ BEGIN
 BEGIN
  INSERT INTO app.play_transitions SELECT operation,1,'other',now() FROM app.play_sessions;
  RAISE EXCEPTION 'Doppelter Wechsel';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  INSERT INTO app.play_transitions SELECT operation,0,'zero',now() FROM app.play_sessions;
  RAISE EXCEPTION 'Ungültige Position';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
'@
Invoke-OwnerSql @'
DO $$ BEGIN
  INSERT INTO app.slot_spends(session,action,proposal,rank,remaining,occurred_at)
    SELECT operation,gen_random_uuid(),'invalid',10,0,now() FROM app.play_sessions;
  RAISE EXCEPTION 'Invalid slot rank accepted';
EXCEPTION WHEN check_violation THEN NULL; END $$;
'@
Invoke-OwnerSql @'
DO $$ BEGIN
 BEGIN
  INSERT INTO app.slot_spends(session,action,proposal,class_id,die,amount,remaining,occurred_at)
  SELECT operation,gen_random_uuid(),'zero','test',8,0,1,now() FROM app.play_sessions;
  RAISE EXCEPTION 'Zero dice accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO app.slot_spends(session,action,proposal,class_id,die,rank,remaining,occurred_at)
  SELECT operation,gen_random_uuid(),'mixed','test',8,1,1,now() FROM app.play_sessions;
  RAISE EXCEPTION 'Mixed receipt accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO app.slot_spends(session,action,proposal,class_id,die,balance_index,remaining,occurred_at)
  SELECT operation,gen_random_uuid(),'missing','test',8,0,1,now() FROM app.play_sessions;
  RAISE EXCEPTION 'Missing dice accepted';
 EXCEPTION WHEN serialization_failure THEN NULL; END;
END $$;
'@
Invoke-OwnerSql @'
DO $$ BEGIN
 BEGIN
  INSERT INTO app.slot_spends(session,action,proposal,counter_source,counter_key,rank,remaining,occurred_at)
  SELECT operation,gen_random_uuid(),'mixed','ranger','focus',1,1,now() FROM app.play_sessions;
  RAISE EXCEPTION 'Mixed counter accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO app.slot_spends(session,action,proposal,counter_source,counter_key,balance_index,remaining,occurred_at)
  SELECT operation,gen_random_uuid(),'missing','ranger','focus',0,1,now() FROM app.play_sessions;
  RAISE EXCEPTION 'Missing counter accepted';
 EXCEPTION WHEN serialization_failure THEN NULL; END;
END $$;
'@
# A genuine spend followed by a pause has a provable lower bound even if the
# character differs from its start. Older inputs only contain resolved definitions.
Invoke-OwnerSql @'
UPDATE app.characters SET data=data||'{"slotBalances":[{"rank":1,"remaining":2}]}';
UPDATE app.play_sessions p SET starting_state=
  ((app.play_state(p.character_id) - ARRAY['ruleContext','schemaVersion']) #- '{revisions,context}')
  || '{"definitions":[],"classOptions":[],"originOptions":[]}'::jsonb;
'@
Invoke-OwnerSql $dropState
Invoke-OwnerSql @'
INSERT INTO app.slot_spends(session,action,proposal,rank,remaining,balance_index,occurred_at)
SELECT operation,gen_random_uuid(),'legacy',1,1,0,started_at FROM app.play_sessions;
UPDATE app.play_transitions t SET checkpoint=jsonb_set(jsonb_set(p.starting_state,
  '{character,slotBalances,0,remaining}','1'),'{revisions,character}',to_jsonb(c.revision::text))
FROM app.play_sessions p JOIN app.characters c ON c.id=p.character_id WHERE t.session=p.operation;
'@
Invoke-OwnerSql 'GRANT UPDATE ON app.play_sessions TO mira_app'
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql 'REVOKE UPDATE ON app.play_sessions FROM mira_app; GRANT UPDATE (ended_at,played_ms,finish_reference) ON app.play_sessions TO mira_app'
Invoke-OwnerSql "UPDATE app.characters SET name=name||'!',revision=revision+1 WHERE id IN (SELECT character_id FROM app.play_sessions)"
$legacy = Get-RowSnapshotSql @('app.play_sessions','app.play_transitions','app.slot_spends','app.characters','app.items','drizzle.__drizzle_migrations')
$unchanged = @(Invoke-OwnerSql $legacy)
foreach ($attempt in 1,2) {
    Invoke-TestCommand @('run','db:migrate') 'MIRA_DB_MIGRATOR_PASSWORD' 'Offener Spielabend ohne belegbare Historie'
    if ((Invoke-OwnerSql "SELECT to_regclass('app.play_states') IS NULL") -ne 't' -or
        (Compare-Object $unchanged @(Invoke-OwnerSql $legacy) -CaseSensitive)) { throw 'Ablehnung änderte den Altbestand.' }
}
# Independently exercise a provably unchanged paused fixture.
Invoke-OwnerSql "UPDATE app.characters c SET name=t.checkpoint#>>'{character,name}',revision=(t.checkpoint#>>'{revisions,character}')::bigint FROM app.play_sessions p JOIN app.play_transitions t ON t.session=p.operation WHERE p.character_id=c.id"
Invoke-OwnerSql 'UPDATE app.items SET equipped=NOT equipped'
Invoke-TestCommand @('run','db:migrate') 'MIRA_DB_MIGRATOR_PASSWORD' 'Offener Spielabend ohne belegbare Historie'
Invoke-OwnerSql 'UPDATE app.items SET equipped=NOT equipped'
Invoke-Migration
Assert-Journal
if ((Invoke-OwnerSql 'SELECT count(*) FROM app.play_states h JOIN app.play_transitions t USING(session) WHERE h.state=t.checkpoint AND h.effective_at=t.occurred_at') -ne '1') { throw 'Belegten Pausenstand nicht erhalten.' }
# Pause without a checkpoint, then a checkpoint at the same instant as a spend.
Invoke-OwnerSql $dropState
Invoke-OwnerSql 'UPDATE app.play_transitions SET checkpoint=NULL'
Invoke-Migration
Assert-Journal
if ((Invoke-OwnerSql "SELECT state#>>'{character,slotBalances,0,remaining}' FROM app.play_states") -ne '1') { throw 'Buchung vor alter Pause fehlt.' }
Invoke-OwnerSql "UPDATE app.play_transitions t SET checkpoint=h.state FROM app.play_states h WHERE h.session=t.session"
Invoke-OwnerSql $dropState
Invoke-OwnerSql "UPDATE app.slot_spends s SET occurred_at=t.occurred_at FROM app.play_transitions t WHERE s.session=t.session;
INSERT INTO app.play_transitions(session,position,operation,occurred_at,checkpoint) SELECT session,2,'resume',occurred_at,checkpoint FROM app.play_transitions"
Invoke-Migration
Assert-Journal
if ((Invoke-OwnerSql "SELECT state#>>'{character,slotBalances,0,remaining}' FROM app.play_states") -ne '1') { throw 'Zeitgleiche Buchung doppelt angewandt.' }
$allRows = Get-RowSnapshotSql ($tables + 'app.play_states' + 'app.slot_spends' + 'app.creation_receipts' + 'app.correction_receipts' + 'app.play_transitions' + 'app.play_sessions' + $characterTables + $signInTables + $registrationTables)
$beforeRepeat = @(Invoke-OwnerSql $allRows)
foreach ($table in ($signInTables + $registrationTables)) {
    if (!($beforeRepeat -like "$table|*")) { throw "0006 ohne Testbestand in $table." }
}
Invoke-Migration
if (Compare-Object $beforeRepeat @(Invoke-OwnerSql $allRows) -CaseSensitive) { throw '0009 änderte Daten bei Wiederholung.' }
Write-Output 'Migration ab 0003 und 0004 sowie Wiederholung mit Figur, Inventar und Anmeldung bestanden'
$removePersonalData = "$dropOwnership $dropRegistration $forgetRegistration $dropSignIn $forgetSignIn $dropCharacters $forgetCharacters"
Invoke-OwnerSql $removePersonalData
$dropHomebrew = 'DROP TABLE homebrew.entry_references, homebrew.entries; REVOKE USAGE ON SCHEMA homebrew FROM mira_app;'
$forgetHomebrew = "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[3].when)"
Invoke-OwnerSql $forgetHomebrew
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[3])',$($journal[3].when))"
Invoke-OwnerSql $dropHomebrew
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql $forgetHomebrew
Invoke-OwnerSql 'INSERT INTO app.rule_contexts(id) VALUES(gen_random_uuid())'
$withContext = "$snapshot UNION ALL SELECT 'context',xmin,to_jsonb(c) FROM app.rule_contexts c"
$previous = @(Invoke-OwnerSql $withContext)
Invoke-Migration
Assert-Journal
if (Compare-Object $previous @(Invoke-OwnerSql $withContext) -CaseSensitive | Where-Object SideIndicator -eq '<=') { throw '0003 änderte Altbestand.' }
Write-Output 'Migration ab 07 mit Kontext bestanden'
Invoke-OwnerSql "$removePersonalData $dropHomebrew $forgetHomebrew"
$dropContext = 'DROP TABLE app.rule_context_rule_sets, app.rule_context_packages, app.rule_contexts; REVOKE USAGE ON SCHEMA app FROM mira_app;'
Invoke-OwnerSql $dropContext
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[2].when)"
$old = @(Invoke-OwnerSql $snapshot)
Invoke-Migration
Assert-Journal
if (Compare-Object $old @(Invoke-OwnerSql $snapshot) -CaseSensitive | Where-Object SideIndicator -eq '<=') { throw '0002 änderte Altbestand.' }
Write-Output 'Migration ab 06 bestanden'
Invoke-OwnerSql "$removePersonalData $dropHomebrew $forgetHomebrew; $dropContext DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[2].when)"
# Auch die Funktion von 06 darf ihrem Journal nicht voraus sein.
Invoke-OwnerSql "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[1].when)"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[1])',$($journal[1].when))"
# Stand 05 mit Testbestand rekonstruieren.
Invoke-OwnerSql 'DROP FUNCTION compendium.install_package(jsonb)'
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[1].when)"
$existing = @(Invoke-OwnerSql $snapshot)
Invoke-Migration
Assert-Journal
$before = @(Invoke-OwnerSql $snapshot)
if ($existing.Count -ne 17 -or (Compare-Object $existing $before -CaseSensitive | Where-Object SideIndicator -eq '<=')) {
    throw 'Folgemigration änderte den Altbestand.'
}
Write-Output 'Migration von 05 mit Testbestand bestanden'
Invoke-OwnerSql "$removePersonalData $dropHomebrew $forgetHomebrew"
Invoke-OwnerSql "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($journal[2].when)"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES ('$($hashes[2])',$($journal[2].when))"
Invoke-Migration
Assert-Journal
$before = @(Invoke-OwnerSql $snapshot)
Invoke-Migration
$after = @(Invoke-OwnerSql $snapshot)
# Journal, 3 Pakete, 4 Identitäten, 6 Fassungen und 3 Beziehungen.
if ($before.Count -ne (16 + $journal.Count)) { throw 'Testbestand vor Wiederholung unvollständig.' }
if (Compare-Object $before $after -CaseSensitive) { throw 'Wiederholung änderte den Bestand.' }
Write-Output 'Journal, Pakete, Identitäten, Fassungen und Beziehungen unverändert'
docker @compose exec -T db sh /role-psql.sh mira_app -c (Get-Content -Raw "$PSScriptRoot/character-guard.sql")
if ($LASTEXITCODE) { throw 'Korrekturschutz fehlgeschlagen.' }
docker @compose exec -T db sh -c (Get-Content -Raw "$PSScriptRoot/test-grants.sh")
if ($LASTEXITCODE) { throw 'Rechteprobe fehlgeschlagen.' }

foreach ($entry in $journal) {
    # Adjacent migration timestamps can differ by one millisecond.
    $at = "WHERE id=(SELECT id FROM drizzle.__drizzle_migrations ORDER BY id OFFSET $($entry.idx) LIMIT 1)"
    Invoke-OwnerSql "UPDATE drizzle.__drizzle_migrations SET hash=repeat('f',64) $at"
    Invoke-Migration -ExpectNonEmpty
    Invoke-OwnerSql "UPDATE drizzle.__drizzle_migrations SET hash='$($hashes[$entry.idx])', created_at=created_at+1 $at"
    Invoke-Migration -ExpectNonEmpty
    Invoke-OwnerSql "UPDATE drizzle.__drizzle_migrations SET created_at=$($entry.when) $at"
}
Assert-Journal
Write-Output 'Falscher SQL-Hash und abweichender Zeitstempel abgewiesen'
Invoke-OwnerSql "INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('$hash', $($initial.when))"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql "DELETE FROM drizzle.__drizzle_migrations WHERE created_at=$($initial.when)"
Invoke-Migration -ExpectNonEmpty
Invoke-OwnerSql 'DELETE FROM drizzle.__drizzle_migrations'
Invoke-Migration -ExpectNonEmpty
Write-Output 'Zusätzliche und fehlende Journalzeile auf migriertem Ziel abgewiesen'

Invoke-OwnerSql (Get-Content -Raw "$PSScriptRoot/rollback.sql")
Assert-DatabaseState 'public'
Invoke-OwnerSql 'CREATE FUNCTION public.marker() RETURNS integer LANGUAGE SQL RETURN 42'
Invoke-Migration -ExpectNonEmpty
Assert-DatabaseState 'public'
if ((Invoke-OwnerSql 'SELECT public.marker()') -ne '42') { throw 'Funktion verändert.' }
Invoke-OwnerSql 'DROP FUNCTION public.marker()'
Invoke-OwnerSql "CREATE TYPE public.marker AS ENUM ('keep')"
Invoke-Migration -ExpectNonEmpty
Assert-DatabaseState 'public'
if ((Invoke-OwnerSql 'SELECT enum_range(NULL::public.marker)') -cne '{keep}') { throw 'Enum verändert.' }
Invoke-OwnerSql 'DROP TYPE public.marker'
Write-Output 'Funktion und Enum geschützt'
Invoke-Migration
Assert-DatabaseState 'app,compendium,drizzle,homebrew,public'
Assert-Journal
if ((Invoke-OwnerSql 'SELECT count(*) FROM compendium.packages') -ne '0') { throw 'Paketbestand nicht leer.' }
Write-Output 'Rückmigration und erneute Migration bestanden'
Invoke-OwnerSql "INSERT INTO compendium.packages VALUES('context','A',1,repeat('0',64))"
Invoke-TestCommand @('exec','--','node','backend/infrastructure/database/__tests__/play-integrity.ts','isolated-migration') 'MIRA_DB_PASSWORD' ''
$ends = Invoke-OwnerSql @'
SELECT count(*) FROM app.play_sessions p JOIN app.characters c ON p.character_id=c.id
WHERE p.ended_at IS NOT NULL AND p.ending_state->'character'=(c.data || jsonb_build_object('name',c.name))
AND p.ending_state#>>'{revisions,character}'=c.revision::text
AND p.ending_state->'ruleContext'=app.play_context(c.rule_context_id)
AND EXISTS (SELECT FROM app.play_states h WHERE h.session=p.operation AND h.state=p.ending_state AND h.effective_at<=p.ended_at);
'@
if ($ends -ne '12') {throw 'Abschluss passt nicht zu Buchung und Kontext.'}
Write-Output 'Konkurrierende Schreibvorgänge bestanden'
