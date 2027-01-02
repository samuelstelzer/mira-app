# Dot-sourced only inside the isolated own-sheet scenario.
Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:seed-character','T02')
function Invoke-AccessSql([string]$Sql) {
    docker @compose exec -T db sh /migrator-psql.sh -qAt -c 'SET ROLE mira_owner' -c $Sql
    if ($LASTEXITCODE) { throw 'Access fixture failed' }
}
Invoke-AccessSql @'
UPDATE app.characters SET name='Nera',data=data-'portraitId'-'illustrationId';
INSERT INTO app.accounts(id,email,password_hash)
 SELECT gen_random_uuid(),'Many@example.test',password_hash FROM app.accounts WHERE email='Jo@example.test';
DO $$
DECLARE
 ctx uuid;
 sheet uuid;
 label text;
BEGIN
 FOREACH label IN ARRAY ARRAY['Sora','Ash','Elm'] LOOP
  ctx:=gen_random_uuid();
  sheet:=gen_random_uuid();
  INSERT INTO app.rule_contexts(id) VALUES(ctx);
  INSERT INTO app.rule_context_packages VALUES(ctx,'core','C');
  INSERT INTO app.rule_context_rule_sets VALUES(ctx,'core:rule-set:standard:2024');
  INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version)
   SELECT sheet,a.id,ctx,label,c.data,1 FROM app.characters c CROSS JOIN app.accounts a
   WHERE c.name='Nera' AND a.email=CASE WHEN label='Sora' THEN 'Jo@example.test' ELSE 'Many@example.test' END;
  INSERT INTO app.items(id,character_id,compendium_entry_id,quantity,equipped,attuned)
   VALUES(gen_random_uuid(),sheet,'core:item:plate:2024',1,true,false);
 END LOOP;
END $$;
'@
$env:MIRA_TEST_TARGET = Invoke-AccessSql "SELECT encode(sha256(convert_to('character:'||id::text,'UTF8')),'hex') FROM app.characters WHERE name='Ash'"
$env:MIRA_TEST_NERA = Invoke-AccessSql "SELECT encode(sha256(convert_to('character:'||id::text,'UTF8')),'hex') FROM app.characters WHERE name='Nera'"
if ($scenario -eq 'play') {
    Invoke-AccessSql @'
CREATE TABLE app.play_test_characters AS SELECT id,owner_id,name,revision,data FROM app.characters;
CREATE TABLE app.play_test_items AS SELECT id,equipped,revision FROM app.items;
'@
}
if ($scenario -in 'play','return','first','damage','correction') {
    Invoke-AccessSql @'
INSERT INTO app.accounts(id,email,password_hash)
 SELECT gen_random_uuid(),label,password_hash FROM app.accounts CROSS JOIN (VALUES ('Empty@example.test'), ('Second@example.test')) AS names(label)
 WHERE email='Jo@example.test';
'@
    if ($scenario -eq 'correction') {
        Invoke-IsolatedTask '' @('run','builder:build','paths')
        Invoke-IsolatedTask 'MIRA_DB_IMPORTER_PASSWORD' @('run','import-compendium','compendium/dist/paths-A.json')
        Invoke-AccessSql "INSERT INTO app.rule_context_packages SELECT rule_context_id,'paths','A' FROM app.characters WHERE name='Nera'; INSERT INTO app.accounts(id,email,password_hash) SELECT gen_random_uuid(),label,password_hash FROM app.accounts CROSS JOIN (VALUES ('Levels@example.test'), ('Known@example.test'), ('Minimum@example.test'), ('Paper@example.test')) AS names(label) WHERE email='Jo@example.test'"
        Invoke-IsolatedTask '' @('run','builder:build','trail')
        Invoke-IsolatedTask 'MIRA_DB_IMPORTER_PASSWORD' @('run','import-compendium','compendium/dist/trail-A.json')
        Invoke-IsolatedTask '' @('run','builder:build','origin')
        Invoke-IsolatedTask 'MIRA_DB_IMPORTER_PASSWORD' @('run','import-compendium','compendium/dist/origin-A.json')
        Invoke-AccessSql "INSERT INTO app.rule_context_packages SELECT rule_context_id,'origin','A' FROM app.characters WHERE name='Nera'"
        Invoke-AccessSql @'
UPDATE app.characters SET data=data||'{"training":{"entries":[
{"id":"00000000-0000-4000-8000-000000000221","category":"skill","target":"stealth","rank":"trained","acquired":false},
{"id":"00000000-0000-4000-8000-000000000222","category":"save","target":"dexterity","rank":"trained","acquired":false}],
"grants":[{"category":"language","target":"Elfisch","rank":"trained","source":"Archiv"}]}}'::jsonb WHERE name='Nera';
'@
        Invoke-AccessSql "UPDATE app.characters SET name='Mira Thalwind' WHERE name='Nera'; CREATE TABLE app.original_sheet AS SELECT * FROM app.characters WHERE name='Mira Thalwind'"
    }
    if ($scenario -eq 'first') {
        Invoke-AccessSql @'
INSERT INTO app.accounts(id,email,password_hash)
 SELECT gen_random_uuid(),label,password_hash FROM app.accounts CROSS JOIN (VALUES ('Refresh@example.test'), ('MissingPaths@example.test'), ('Race@example.test'), ('Later@example.test'), ('Double@example.test'), ('Broken@example.test'), ('Before@example.test'), ('After@example.test'), ('Denied@example.test'), ('Gone@example.test'), ('Same@example.test'), ('Lock@example.test'), ('Expired@example.test'), ('committed@example.test'), ('absent@example.test'), ('switch@example.test'), ('revoked@example.test'), ('Peer@example.test'), ('Late@example.test'), ('Different@example.test'), ('Unbound@example.test'), ('Pinned@example.test'), ('Direct@example.test')) AS names(label)
 WHERE email='Jo@example.test';
'@
    }
    $env:MIRA_TEST_PROJECT = $project
    $env:MIRA_TEST_SNAPSHOT = $snapshot
    $env:MIRA_TEST_CLOCK = [IO.Path]::GetTempFileName()
    try {
        $playwright = @('exec','--','pnpm','--dir','frontend','exec','playwright','test','-c','e2e/app.config.ts')
        if ($scenario -eq 'correction') {
            # Keep each browser group within the process deadline and preserve all sets of screenshots.
            Invoke-IsolatedTask 'MIRA_DB_PASSWORD' ($playwright + @('--grep-invert','@levels|@reconcile|@individual'))
            Invoke-IsolatedTask 'MIRA_DB_PASSWORD' ($playwright + @('--grep','@levels','--output','test-results/app/levels'))
            Invoke-IsolatedTask 'MIRA_DB_PASSWORD' ($playwright + @('--grep','@reconcile','--output','test-results/app/reconcile'))
            Invoke-IsolatedTask 'MIRA_DB_PASSWORD' ($playwright + @('--grep','@individual','--output','test-results/app/individual'))
        } else {
            Invoke-IsolatedTask 'MIRA_DB_PASSWORD' $playwright
        }
    } finally {
        Remove-Item -LiteralPath $env:MIRA_TEST_CLOCK
        Remove-Item Env:MIRA_TEST_PROJECT,Env:MIRA_TEST_CLOCK,Env:MIRA_TEST_TARGET,Env:MIRA_TEST_NERA,Env:MIRA_TEST_SNAPSHOT
    }
    return
}
$accounts = 'SELECT id,xmin FROM app.accounts'
$before = @(Get-SeedSnapshot; Invoke-AccessSql $accounts)
try {
    Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','pnpm','--dir','frontend','exec','playwright','test','-c','e2e/app.config.ts')
    if (Compare-Object $before @(Get-SeedSnapshot; Invoke-AccessSql $accounts) -CaseSensitive) { throw 'Personal data changed' }
} finally {
    Remove-Item Env:MIRA_TEST_TARGET,Env:MIRA_TEST_NERA
}
