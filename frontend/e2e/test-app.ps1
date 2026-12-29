param([ValidateSet('T02','T03','T04','T14','E1','E2','E3','STR9','missing','Nera','invalidSpell','Catalogue','Spells','invalidRoll','health','damage','refresh','own','return','sign-in','registration')][string]$Case)
$ErrorActionPreference = 'Stop'
$secrets = 'MIRA_DB_ADMIN_PASSWORD','MIRA_DB_IMPORTER_PASSWORD','MIRA_DB_MIGRATOR_PASSWORD','MIRA_DB_PASSWORD'

function Invoke-IsolatedTask([string]$Login, [string[]]$Arguments) {
    $start = [Diagnostics.ProcessStartInfo]::new('mise')
    $start.CreateNoWindow = $true
    foreach ($name in $secrets) {
        if ($name -ne $Login) { [void]$start.Environment.Remove($name) }
    }
    $start.Environment['MIRA_DB_PORT'] = $port
    foreach ($argument in $Arguments) { $start.ArgumentList.Add($argument) }
    $child = [Diagnostics.Process]::Start($start)
    try {
        if (!$child.WaitForExit(150000)) {
            $child.Kill($true)
            throw "Zeitüberschreitung bei $Arguments"
        }
        if ($child.ExitCode) { throw "Fehler bei $Arguments" }
    } finally { $child.Dispose() }
}

$tables = 'app.characters','app.items','app.rule_contexts','app.rule_context_packages','app.rule_context_rule_sets','homebrew.entries','homebrew.entry_references'
$snapshot = ($tables | ForEach-Object { "SELECT '$_', t.xmin, to_jsonb(t) FROM $_ t" }) -join ' UNION ALL '
function Get-SeedSnapshot {
    docker @compose exec -T db sh /migrator-psql.sh -qAt -c 'SET ROLE mira_owner' -c $snapshot
    if ($LASTEXITCODE) { throw 'Seed-Prüfung fehlgeschlagen' }
}

$cases = if ($Case) { $Case } else { 'registration','sign-in','own','return','Catalogue','Spells','T02','E1','E2','E3','STR9','T03','T04','missing','T14','Nera','invalidSpell','invalidRoll','health','damage','refresh' }
foreach ($name in $secrets) { [Environment]::SetEnvironmentVariable($name, [guid]::NewGuid().ToString()) }
$env:MIRA_DB_PORT = '0'
$port = '0'
if ($Case -notin 'sign-in','registration') {
    Invoke-IsolatedTask '' @('run','builder:build','C')
}
if ('Nera' -in $cases -or 'Catalogue' -in $cases -or 'Spells' -in $cases) {
    Invoke-IsolatedTask '' @('run','builder:build','lantern')
    Invoke-IsolatedTask '' @('run','builder:build','lantern-old')
}
if ('Catalogue' -in $cases -or 'Nera' -in $cases -or 'invalidSpell' -in $cases) { Invoke-IsolatedTask '' @('run','builder:build','trail') }
foreach ($scenario in $cases) {
    $project = "mira-app-test-$([guid]::NewGuid().ToString('N'))"
    $compose = @('compose','--env-file','.env.example','-f','compose.yaml','-p',$project)
    $env:MIRA_TEST_CASE = $scenario
    try {
        docker @compose up -d --wait --wait-timeout 60 db
        if ($LASTEXITCODE) { throw 'PostgreSQL nicht bereit' }
        $endpoint = docker @compose port db 5432
        if ($LASTEXITCODE -or $endpoint -notmatch '^127\.0\.0\.1:(\d+)$') { throw 'Kein isolierter Testport' }
        $port = $Matches[1]
        Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:migrate')
        $env:MIRA_SAMPLE_PASSWORD = 'Café at the table '
        try { Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:seed-sign-in') }
        finally { Remove-Item Env:MIRA_SAMPLE_PASSWORD }
        if ($scenario -in 'sign-in','registration') {
            if ($scenario -eq 'registration') {
                . "$PSScriptRoot/test-registration.ps1"
                continue
            }
            Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','node','backend/infrastructure/database/__tests__/check-session.ts')
            Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','pnpm','--dir','frontend','exec','playwright','test','-c','e2e/app.config.ts')
            $sql = @'
SELECT count(*) >= 3 AND count(DISTINCT session_digest)=count(*) AND
       bool_and(browser_digest ~ '^[0-9a-f]{64}$' AND session_digest ~ '^[0-9a-f]{64}$'
         AND (signed_in_at=last_active_at OR last_active_at='-infinity') AND NOT suspended)
FROM app.sign_in_sessions JOIN app.accounts ON account_id=id;
SELECT count(DISTINCT password_hash)=3 AND bool_and(password_hash LIKE 'scrypt-%') FROM app.accounts;
SELECT count(*)>0 FROM app.sign_in_failures WHERE cardinality(failures)=5;
'@
            $checks = docker @compose exec -T db sh /migrator-psql.sh -qAt -c 'SET ROLE mira_owner' -c $sql
            if ($LASTEXITCODE -or ($checks -join ',') -ne 't,t,t') { throw 'Persisted sign-in state is incorrect' }
            continue
        }
        Invoke-IsolatedTask 'MIRA_DB_IMPORTER_PASSWORD' @('run','import-compendium','compendium/dist/core-C.json')
        if ($scenario -in 'own','return','damage') {
            . "$PSScriptRoot/test-own-sheet.ps1"
            continue
        }
        if ($scenario -in 'Catalogue','Spells') {
            Invoke-IsolatedTask 'MIRA_DB_IMPORTER_PASSWORD' @('run','import-compendium','compendium/dist/lantern-A.json')
            Invoke-IsolatedTask 'MIRA_DB_IMPORTER_PASSWORD' @('run','import-compendium','compendium/dist/lantern-F.json')
            if ($scenario -eq 'Catalogue') {
                Invoke-IsolatedTask 'MIRA_DB_IMPORTER_PASSWORD' @('run','import-compendium','compendium/dist/trail-A.json')
            }
            if ($scenario -eq 'Spells') {
                $removed = docker @compose exec -T db sh /migrator-psql.sh -qAt -c 'SET ROLE mira_owner' -c @'
DELETE FROM compendium.entry_references WHERE namespace='lantern' AND version='F'
AND source_id='lantern:spell:moon-ward:2014' AND relationship='citation'
AND target_id='lantern:publication:hill' RETURNING target_id
'@
                if ($LASTEXITCODE -or $removed -cne 'lantern:publication:hill') { throw 'Expected one missing citation' }
            }
            if (@(Get-SeedSnapshot).Count) { throw 'Expected no character or private context' }
        } elseif ($scenario -in 'Nera','invalidSpell') {
            Invoke-IsolatedTask 'MIRA_DB_IMPORTER_PASSWORD' @('run','import-compendium','compendium/dist/trail-A.json')
            if ($scenario -eq 'Nera') {
                Invoke-IsolatedTask 'MIRA_DB_IMPORTER_PASSWORD' @('run','import-compendium','compendium/dist/lantern-F.json')
            }
            Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:seed-character','Nera')
            $seeded = @(Get-SeedSnapshot)
            Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:seed-character','Nera')
            if (Compare-Object $seeded @(Get-SeedSnapshot) -CaseSensitive) { throw 'Wiederholung verändert Nera' }
            if ($scenario -eq 'invalidSpell') {
                $changed = docker @compose exec -T db sh /migrator-psql.sh -qAt -c 'SET ROLE mira_owner' -c @'
UPDATE app.characters SET data = jsonb_set(data,'{levels,1,selections,spells,0,spellId}',to_jsonb('trail:spell:star-path:2014'::text))
WHERE name='Nera' AND EXISTS (SELECT FROM compendium.package_entries WHERE namespace='trail' AND version='A' AND entry_id='trail:spell:star-path:2024')
RETURNING name
'@
                if ($LASTEXITCODE -or $changed -cne 'Nera') { throw 'Ungültige Zauberauswahl fehlt' }
            }
        } elseif ($scenario -eq 'invalidRoll') {
            Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:seed-character','T02')
            $changed = docker @compose exec -T db sh /migrator-psql.sh -qAt -c 'SET ROLE mira_owner' -c @'
UPDATE app.characters SET data = jsonb_set(data,'{levels,2,hitPointRoll}','11',false)
WHERE data #>> '{levels,2,classId}' = 'core:class:ranger:2024'
RETURNING data #>> '{levels,2,hitPointRoll}'
'@
            if ($LASTEXITCODE -or $changed -cne '11') { throw 'Ungültiger Trefferwurf fehlt' }
        } elseif ($scenario -in 'refresh','health') {
            Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:seed-character','E3')
            # Playwright compares snapshots around synthetic character and equipment changes.
            $env:MIRA_TEST_PROJECT = $project
            $env:MIRA_TEST_SNAPSHOT = $snapshot
        } else {
            Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:seed-character',$scenario)
        }
        if ($scenario -notin 'refresh','health') { $before = @(Get-SeedSnapshot) }
        Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','pnpm','--dir','frontend','exec','playwright','test','-c','e2e/app.config.ts')
        if ($scenario -notin 'refresh','health' -and (Compare-Object $before @(Get-SeedSnapshot) -CaseSensitive)) { throw "Seed $scenario verändert" }
        Write-Output "$scenario bestanden"
    } finally {
        docker @compose down --volumes
        if ($LASTEXITCODE) { throw "Aufräumen von $project fehlgeschlagen" }
    }
}
