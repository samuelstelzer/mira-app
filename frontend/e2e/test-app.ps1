param([ValidateSet('T02','T03','T04','T14','E1','E2','E3','STR9','missing')][string]$Case)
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

function Get-SeedSnapshot {
    $tables = 'app.characters','app.items','app.rule_contexts','app.rule_context_packages','app.rule_context_rule_sets','homebrew.entries','homebrew.entry_references'
    $sql = ($tables | ForEach-Object { "SELECT '$_', t.xmin, to_jsonb(t) FROM $_ t" }) -join ' UNION ALL '
    docker @compose exec -T db sh /migrator-psql.sh -qAt -c 'SET ROLE mira_owner' -c $sql
    if ($LASTEXITCODE) { throw 'Seed-Prüfung fehlgeschlagen' }
}

$cases = if ($Case) { $Case } else { 'T02','E1','E2','E3','STR9','T03','T04','missing','T14' }
foreach ($name in $secrets) { [Environment]::SetEnvironmentVariable($name, [guid]::NewGuid().ToString()) }
$env:MIRA_DB_PORT = '0'
$port = '0'
Invoke-IsolatedTask '' @('run','builder:build','C')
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
        Invoke-IsolatedTask 'MIRA_DB_IMPORTER_PASSWORD' @('run','import-compendium','compendium/dist/core-C.json')
        Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:seed-character',$scenario)
        $before = @(Get-SeedSnapshot)
        Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','pnpm','--dir','frontend','exec','playwright','test','-c','e2e/app.config.ts')
        if (Compare-Object $before @(Get-SeedSnapshot) -CaseSensitive) { throw "Seed $scenario verändert" }
        Write-Output "Q10 $scenario bestanden"
    } finally {
        docker @compose down --volumes
        if ($LASTEXITCODE) { throw "Aufräumen von $project fehlgeschlagen" }
    }
}
