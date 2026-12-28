# Dot-sourced only inside the isolated registration scenario in test-app.ps1.
function Invoke-RegistrationSql([string]$Sql) {
    $result = docker @compose exec -T db sh /migrator-psql.sh -qAt -c 'SET ROLE mira_owner' -c $Sql
    if ($LASTEXITCODE) { throw 'Registration state check failed' }
    $result
}
function Set-SampleApproval([string]$Action) {
    $env:MIRA_REGISTRATION_EMAIL = '  Sam@EXAMPLE.test  '
    try { Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:registration',$Action) }
    finally { Remove-Item Env:MIRA_REGISTRATION_EMAIL }
}
$accounts = 'SELECT id,xmin FROM app.accounts ORDER BY id'
$original = @(Invoke-RegistrationSql $accounts)
Set-SampleApproval approve
Invoke-RegistrationSql @'
INSERT INTO app.registration_approvals(email) SELECT email FROM app.accounts;
INSERT INTO app.registration_approvals(email) VALUES('Retry@example.test'),('Source@example.test');
'@
Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','node','backend/infrastructure/database/__tests__/check-registration.ts')
Set-SampleApproval withdraw
if ((Invoke-RegistrationSql "SELECT count(*) FROM app.registration_approvals WHERE email='Sam@example.test'") -ne '0') { throw 'Withdrawal failed' }
Invoke-RegistrationSql "DELETE FROM app.registration_approvals"
Set-SampleApproval approve
$mailbox = [IO.Directory]::CreateTempSubdirectory('mira-registration-')
$env:MIRA_TEST_MAILBOX = $mailbox.FullName
try {
    Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','pnpm','--dir','frontend','exec','playwright','test','-c','e2e/app.config.ts')
    if ($mailbox.GetFiles().Count -ne 1) { throw 'Unexpected delivery count' }
    # Compare in memory. Keep the synthetic secret out of SQL, arguments and test reports.
    $message = [IO.File]::ReadAllText($mailbox.GetFiles()[0].FullName) | ConvertFrom-Json
    $fragment = [regex]::Match($message.body, '#register=([a-f0-9]{64})\n')
    if (!$fragment.Success) { throw 'Missing registration link' }
    $binding = 'registration:https://127.0.0.1:14173:' + $fragment.Groups[1].Value
    $expectedDigest = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($binding))).ToLowerInvariant()
    $savedDigest = Invoke-RegistrationSql 'SELECT token_digest FROM app.registration_links l JOIN app.registration_approvals a ON l.approval_id=a.id AND l.email=a.email'
    if ($savedDigest -cne $expectedDigest) { throw 'Mail does not match the stored origin and approval' }
    $sql = @'
SELECT count(*)=10 AND count(DISTINCT token_digest)=10 AND bool_and(token_digest ~ '^[0-9a-f]{64}$'
    AND expires_at-issued_at=interval '24 hours') FROM app.registration_links;
SELECT count(*)=7 AND count(a.id)=1 FROM app.registration_links l
    LEFT JOIN app.registration_approvals a ON l.approval_id=a.id WHERE l.email='Sam@example.test';
SELECT count(*)=2 FROM app.registration_links WHERE email='Retry@example.test';
SELECT count(*)=0 FROM app.sign_in_sessions;
'@
    if (((Invoke-RegistrationSql $sql) -join ',') -ne 't,t,t,t') { throw 'Unexpected registration state' }
    if ($original.Count -ne 3 -or (Compare-Object $original @(Invoke-RegistrationSql $accounts))) { throw 'Account changed' }
    Write-Output 'Registration verified without account or session changes'
} finally {
    Remove-Item Env:MIRA_TEST_MAILBOX
    foreach ($message in $mailbox.GetFiles()) { $message.Delete() }
    $mailbox.Delete()
}
