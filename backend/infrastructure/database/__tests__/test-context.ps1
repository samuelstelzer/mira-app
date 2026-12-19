$context = '477ea8a2-8732-49e4-a6a2-e33dc9cf21db'
function Invoke-Seed([string]$Version, [string]$ExpectedError) {
    $arguments = @('run','db:seed')
    if ($Version) { $arguments += $Version }
    Invoke-TestCommand $arguments 'MIRA_DB_MIGRATOR_PASSWORD' $ExpectedError
}
function Invoke-Read([string]$Mode) {
    Invoke-TestCommand @('exec','--','node',"$PSScriptRoot/read-context.ts",$Mode) 'MIRA_DB_PASSWORD'
}
function Get-ContextRows {
    Invoke-OwnerSql "SELECT 'context',xmin,to_jsonb(c) FROM app.rule_contexts c
        UNION ALL SELECT 'package',xmin,to_jsonb(p) FROM app.rule_context_packages p
        UNION ALL SELECT 'selection',xmin,to_jsonb(s) FROM app.rule_context_rule_sets s"
}
function Assert-ContextStable {
    if (Compare-Object $initialContext @(Get-ContextRows) -CaseSensitive) { throw 'Kontext verändert.' }
}
function Assert-ContextRejected([string]$Sql,[string]$State) {
    $result = docker @compose exec -T db sh /migrator-psql.sh -qAt -v VERBOSITY=verbose -c 'SET ROLE mira_owner' -c $Sql 2>&1
    if (!$LASTEXITCODE -or "$result" -notmatch "ERROR:  ${State}:") { throw "SQLSTATE $State erwartet, erhalten $result" }
}
function Test-ContextA {
    Invoke-OwnerSql "INSERT INTO app.rule_contexts(id) VALUES ('$context');
        INSERT INTO app.rule_context_packages VALUES ('$context','core','A')"
    Invoke-Read missing
    Invoke-Seed A 'Regelkontext konnte nicht'
    Assert-ContextRejected "INSERT INTO app.rule_context_rule_sets VALUES ('$context','unknown')" 23503
    Assert-ContextRejected "INSERT INTO app.rule_context_packages VALUES ('$context','unknown','A')" 23503
    Assert-ContextRejected "INSERT INTO app.rule_context_packages VALUES (gen_random_uuid(),'core','A')" 23503
    Assert-ContextRejected "INSERT INTO app.rule_context_rule_sets VALUES (gen_random_uuid(),'core:rule-set:standard:2024')" 23503
    Invoke-OwnerSql "DELETE FROM app.rule_context_packages WHERE rule_context_id='$context'; DELETE FROM app.rule_contexts WHERE id='$context'"
    # Eine vorhandene Fassung des falschen Typs muss die ganze Transaktion zurückrollen.
    $wrongType = "import {seedContext} from './backend/infrastructure/database/seed.ts'; await seedContext('$context','A','core:spell:moonbeam:2024')"
    Invoke-TestCommand @('exec','--','node','--input-type=module','--eval',$wrongType) 'MIRA_DB_MIGRATOR_PASSWORD' 'Falscher Definitionstyp'
    if (Get-ContextRows) { throw 'Teilkontext ohne gültigen Regelsatz' }
    Invoke-Seed unknown 'Regelkontext konnte nicht'
    if (Get-ContextRows) { throw 'Teilkontext nach Fehler' }
    Invoke-Seed
    $script:initialContext = @(Get-ContextRows)
    if ($initialContext.Count -ne 3) { throw 'Unvollständiger Seed' }
    Invoke-Seed
    Assert-ContextStable
    $differentRuleSet = @"
import assert from 'node:assert/strict';
import {seedContext, SelectionConflict} from './backend/infrastructure/database/seed.ts';
await assert.rejects(seedContext('$context', 'A', 'core:rule-set:alternative:2024'), SelectionConflict);
"@
    Invoke-TestCommand @('exec','--','node','--input-type=module','--eval',$differentRuleSet) 'MIRA_DB_MIGRATOR_PASSWORD'
    Assert-ContextStable
    Write-Output '07a Andere Regelsatz-ID bei gleichem Paketstand A abgewiesen, Kontext unverändert'
    Invoke-Read A
    Write-Output '07a/07b Wiederholung und Standard 2024 mit GR01 bestanden'
}
function Test-ContextB {
    Assert-ContextRejected "INSERT INTO app.rule_context_packages VALUES ('$context','core','B')" 23505
    Assert-ContextRejected "INSERT INTO app.rule_context_rule_sets VALUES ('$context','core:rule-set:standard:2024')" 23505
    Invoke-Seed B 'Auswahlkonflikt'
    Assert-ContextStable
    if ((Invoke-OwnerSql "SELECT version FROM compendium.package_entries WHERE entry_id='core:spell:glimmer:2024'") -cne 'B') { throw 'Glimmer fehlt in B' }
    Invoke-Read B
    Write-Output '07a/07c A nach Installation und Auswahlkonflikt B unverändert'
}
