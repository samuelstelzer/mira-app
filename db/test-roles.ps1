param([switch]$Migration, [switch]$PackageImport)

$ErrorActionPreference = 'Stop'
$project = "mira-roles-$([guid]::NewGuid().ToString('N'))"
$compose = @('compose', '--env-file', '.env.example', '-f', 'compose.yaml', '-p', $project)
$env:MIRA_DB_PORT = '0'
$logins = @('MIRA_DB_IMPORTER_PASSWORD', 'MIRA_DB_MIGRATOR_PASSWORD', 'MIRA_DB_PASSWORD')
$passwords = $logins + 'MIRA_DB_ADMIN_PASSWORD'
foreach ($name in $passwords) {
    [Environment]::SetEnvironmentVariable($name, [guid]::NewGuid().ToString())
}

foreach ($name in $passwords) {
    $value = [Environment]::GetEnvironmentVariable($name)
    [Environment]::SetEnvironmentVariable($name, '')
    $message = docker @compose config -q 2>&1 | Out-String
    [Environment]::SetEnvironmentVariable($name, $value)
    if (!$LASTEXITCODE -or !$message.Contains("$name fehlt")) { throw "Fehlende Variable $name nicht erkannt." }
    foreach ($key in $passwords) {
        if ($message.Contains([Environment]::GetEnvironmentVariable($key))) { throw 'Passwort in der Ausgabe.' }
    }
}
Write-Output '02c Pflichtvariablen bestanden'

$testFailure = $null
try {
    docker @compose run --rm -T --entrypoint sh db -c (Get-Content -Raw db/test-passwords.sh)
    if ($LASTEXITCODE) { throw 'Passwortprüfung fehlgeschlagen.' }

    docker @compose up -d --wait --wait-timeout 45 db
    if ($LASTEXITCODE) { throw 'PostgreSQL wurde nicht bereit.' }
    if ($Migration -or $PackageImport) {
        & ./backend/infrastructure/database/__tests__/test-migration.ps1 -Project $project -PackageImport:$PackageImport
        return
    }
    docker @compose exec -T db sh -c (Get-Content -Raw db/test-roles.sh)
    if ($LASTEXITCODE) { throw 'Rollenprüfung fehlgeschlagen.' }
    $id = docker @compose ps -q db
    if ($LASTEXITCODE) { throw "Container-ID für $project konnte nicht abgefragt werden." }
    if (@($id).Count -ne 1 -or [string]::IsNullOrWhiteSpace($id)) {
        throw "Keine eindeutige Container-ID für $project."
    }
    $health = docker inspect --format '{{index .Config.Healthcheck.Test 1}}' $id
    if ($LASTEXITCODE) { throw 'Healthcheck fehlt.' }
    foreach ($name in $logins) {
        $message = docker exec -e "$name=invalid" $id sh -c $health 2>&1 | Out-String
        if (!$LASTEXITCODE -or !$message.Contains('password authentication failed')) {
            throw "Healthcheck erkennt falsches $name nicht."
        }
    }
    Write-Output '02d Healthcheck bestanden'
} catch {
    $testFailure = $_
    throw
} finally {
    try {
        docker @compose down --volumes
        if ($LASTEXITCODE) { throw "Aufräumen von $project fehlgeschlagen." }
    } catch {
        if (!$testFailure) { throw }
        throw "$($testFailure.Exception.Message) $($_.Exception.Message)"
    }
}
