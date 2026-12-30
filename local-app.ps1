param([ValidateSet('setup','dev')][string]$Mode)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$roles = 'MIRA_DB_ADMIN_PASSWORD','MIRA_DB_IMPORTER_PASSWORD','MIRA_DB_MIGRATOR_PASSWORD','MIRA_DB_PASSWORD'
$reader = $roles[3]
$owner = $roles[2]
$required = if ($Mode -eq 'setup') { $roles } else { $reader }

# Parse only for these tasks. Never evaluate .env as shell code or export it to Vite.
$keys = @($required) + 'MIRA_DB_PORT'
$missing = @($keys | Where-Object { [string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($_)) })
if ($missing.Count -and (Test-Path -LiteralPath '.env' -PathType Leaf)) {
    $read = @'
const { parseEnv } = require("node:util");
const values = parseEnv(require("node:fs").readFileSync(".env", "utf8"));
process.stdout.write(JSON.stringify(values, process.argv.slice(1)));
'@
    $json = node -e $read @missing
    $defaults = [Text.Json.JsonSerializer]::Deserialize[Collections.Generic.Dictionary[string,string]]([string]$json)
    foreach ($key in $defaults.Keys) {
        [Environment]::SetEnvironmentVariable($key, $defaults[$key])
    }
}
$port = $env:MIRA_DB_PORT ?? '55432'
if ($port -notmatch '^[1-9][0-9]{0,4}$' -or [int]$port -gt 65535) { throw 'Invalid MIRA_DB_PORT' }
$env:MIRA_DB_HOST = '127.0.0.1'
$env:HOST = '127.0.0.1'
$env:PORT = $env:MIRA_API_PORT = '3000'
$values = foreach ($key in $required) {
    $value = [Environment]::GetEnvironmentVariable($key)
    if ([string]::IsNullOrWhiteSpace($value)) { throw "Set $key in .env or the shell. See .env.example." }
    $value
}
if (@($values | Sort-Object -Unique -CaseSensitive).Count -ne @($required).Count) { throw 'Use distinct database passwords.' }

function Start-MiraTask([string]$Task, [string]$Login, [string]$Argument) {
    $info = [Diagnostics.ProcessStartInfo]::new('mise')
    $info.CreateNoWindow = $true
    foreach ($key in $roles) {
        if ($key -ne $Login) { [void]$info.Environment.Remove($key) }
    }
    foreach ($part in 'run',$Task,$Argument) { if ($part) { $info.ArgumentList.Add($part) } }
    $child = [Diagnostics.Process]::Start($info)
    if ($Mode -eq 'dev') { return $child }
    try {
        $child.WaitForExit()
        if ($child.ExitCode) { throw "$Task failed. Check the existing database and package selection." }
    } finally {
        if (!$child.HasExited) { $child.Kill($true) }
        $child.Dispose()
    }
}

function Assert-MiraPortFree([int]$Number) {
    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$Number)
    try { $listener.Start() } catch { throw "Port $Number is unavailable. Leave existing services intact." }
    finally { $listener.Stop() }
}

# Bind this checkout to its own project. Never adopt the default or a legacy volume.
$state = '.tmp/local-compose'
if (!(Test-Path $state)) {
    if ($Mode -eq 'dev') { throw 'Run mise run setup first.' }
    Assert-MiraPortFree $port
    New-Item -ItemType Directory -Force .tmp | Out-Null
    New-Item -ItemType File -Path $state -Value "mira-dev-$([guid]::NewGuid().ToString('N'))" | Out-Null
}
$project = Get-Content -Raw $state
if ($project -cnotmatch '^mira-dev-[0-9a-f]{32}$') { throw 'Unknown Compose project. Check .tmp/local-compose.' }
$compose = 'compose','--env-file','.env.example','-f','compose.yaml','-p',$project
if ($Mode -eq 'setup') {
    Start-MiraTask dependencies
    Start-MiraTask builder:build '' C
    Start-MiraTask builder:build '' lantern
    docker @compose up -d --wait --wait-timeout 60 db
    if ($LASTEXITCODE) { throw 'Check Docker and the database port.' }
    $endpoint = docker @compose port db 5432
    if ($endpoint -ne "127.0.0.1:$port") { throw 'Unexpected database endpoint.' }
    Start-MiraTask db:migrate $owner
    Start-MiraTask import-compendium $roles[1] 'compendium/dist/core-C.json'
    Start-MiraTask import-compendium $roles[1] 'compendium/dist/lantern-I.json'
    Start-MiraTask db:seed-character $owner T02
    $container = docker @compose ps -q db
    Write-Output "Ready. Stop the database with docker stop $container"
    exit
}

Assert-MiraPortFree 3000
Assert-MiraPortFree 5173
$endpoint = docker ps --filter "label=com.docker.compose.project=$project" --filter 'health=healthy' --format '{{.Ports}}'
if ($endpoint -ne "127.0.0.1:$port->5432/tcp") { throw 'Local database unavailable. Run mise run setup.' }
$servers = @()
try {
    $servers += Start-MiraTask backend:dev $reader
    $servers += Start-MiraTask frontend:dev
    while ($true) {
        foreach ($server in $servers) {
            if ($server.WaitForExit(250)) { throw 'Local server stopped. Check setup and ports 3000 and 5173.' }
        }
    }
} finally {
    foreach ($server in $servers) {
        if (!$server.HasExited) { $server.Kill($true) }
        $server.Dispose()
    }
}
