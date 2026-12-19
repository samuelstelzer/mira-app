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
        UNION ALL SELECT 'selection',xmin,to_jsonb(s) FROM app.rule_context_rule_sets s
        UNION ALL SELECT 'own',xmin,to_jsonb(e) FROM homebrew.entries e
        UNION ALL SELECT 'link',xmin,to_jsonb(r) FROM homebrew.entry_references r"
}
function Assert-ContextStable([string[]]$Before = $initialContext) {
    if (Compare-Object $Before @(Get-ContextRows) -CaseSensitive) { throw 'Kontext verändert.' }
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
    if ($initialContext.Count -ne 5) { throw 'Unvollständiger Seed' }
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
    $seedB = "import {seedContext} from './backend/infrastructure/database/seed.ts'; await seedContext('477ea8a2-8732-49e4-a6a2-e33dc9cf21dc','B','core:rule-set:standard:2024','116dd77d-4c0f-44de-ba89-24c1b3993502')"
    Invoke-TestCommand @('exec','--','node','--input-type=module','--eval',$seedB) 'MIRA_DB_MIGRATOR_PASSWORD'
    $bothContexts = @(Get-ContextRows)
    if ($bothContexts.Count -ne 10 -or (Compare-Object $initialContext $bothContexts -CaseSensitive | Where-Object SideIndicator -eq '<=')) { throw 'Stand A verändert oder B unvollständig.' }
    $script:initialContext = $bothContexts
    Invoke-TestCommand @('exec','--','node','--input-type=module','--eval',$seedB) 'MIRA_DB_MIGRATOR_PASSWORD'
    Invoke-Seed
    Assert-ContextStable
    Invoke-Read B
    Write-Output '08a Moonbeam in A und B, Herkunft und Wiederholung bestanden'
    Write-Output '07a/07c A nach Installation und Auswahlkonflikt B unverändert'
}

function Test-ShieldTargets {
    $shield = '116dd77d-4c0f-44de-ba89-24c1b3993501'
    $spell = '116dd77d-4c0f-44de-ba89-24c1b3993503'
    Assert-ContextRejected "UPDATE homebrew.entries SET revision=0" 23514
    Assert-ContextRejected "UPDATE homebrew.entries SET rule_context_id=gen_random_uuid()" 23503
    Assert-ContextRejected "UPDATE homebrew.entry_references SET source_id=gen_random_uuid()" 23503
    Assert-ContextRejected "UPDATE homebrew.entry_references SET compendium_entry_id='missing'" 23503
    Assert-ContextRejected "UPDATE homebrew.entry_references SET compendium_entry_id=NULL" 23514
    Assert-ContextRejected "UPDATE homebrew.entry_references SET homebrew_entry_id='$shield'" 23514
    Assert-ContextRejected "UPDATE homebrew.entry_references SET compendium_entry_id=NULL,homebrew_entry_id=gen_random_uuid()" 23503
    Assert-ContextRejected "INSERT INTO homebrew.entry_references SELECT * FROM homebrew.entry_references" 23505
    Invoke-OwnerSql "UPDATE homebrew.entry_references SET compendium_entry_id='core:spell:glimmer:2024' WHERE source_id='$shield'"
    Invoke-Read inconsistent
    Invoke-OwnerSql "UPDATE homebrew.entry_references SET compendium_entry_id='core:spell:moonbeam:2024', relationship='other' WHERE source_id='$shield'"
    Invoke-Read inconsistent
    Invoke-OwnerSql "UPDATE homebrew.entry_references SET relationship='grantSpell' WHERE source_id='$shield'"
    Write-Output 'F02 Abweichende Ziel-ID und Beziehungsart separat abgewiesen'
    Invoke-OwnerSql "UPDATE homebrew.entries SET data=jsonb_set(data,'{spells,0,spellId}',to_jsonb('core:rule:ability-score-maximum'::text)) WHERE id='$shield';
        UPDATE homebrew.entry_references SET compendium_entry_id='core:rule:ability-score-maximum' WHERE source_id='$shield'"
    Invoke-Read wrong
    Invoke-OwnerSql "UPDATE homebrew.entries SET data=jsonb_set(data,'{spells,0,spellId}',to_jsonb('core:spell:glimmer:2024'::text));
        UPDATE homebrew.entry_references SET compendium_entry_id='core:spell:glimmer:2024'"
    Invoke-Read glimmer
    $beforeFailedSeed = @(Get-ContextRows)
    Invoke-Seed A 'Regelkontext konnte nicht'
    Assert-ContextStable $beforeFailedSeed
    Write-Output 'F03 Kontext samt Schild und Beziehungen nach Seed-Fehler unverändert'
    Invoke-OwnerSql "UPDATE homebrew.entries SET data=jsonb_set(data,'{spells,0,spellId}',to_jsonb('$spell'::text));
        INSERT INTO homebrew.entries(id,rule_context_id,type,data) VALUES ('$spell','477ea8a2-8732-49e4-a6a2-e33dc9cf21dc','spell',
            jsonb_build_object('translations',jsonb_build_object('de',jsonb_build_object('name','Licht'))));
        UPDATE homebrew.entry_references SET compendium_entry_id=NULL,homebrew_entry_id='$spell'"
    Invoke-Read foreign
    Invoke-OwnerSql "UPDATE homebrew.entry_references SET expected_type='item' WHERE source_id='$shield'"
    Invoke-Read inconsistent
    Invoke-OwnerSql "DELETE FROM homebrew.entry_references WHERE source_id='$shield'"
    Invoke-Read absent
    Write-Output '08b/c Zieltyp, Glimmer, eigene und fremde UUID, Constraints bestanden'
}
