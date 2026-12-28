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
# Synthetic links cover conditions that can't be created by the read-only preview.
Invoke-RegistrationSql @'
INSERT INTO app.registration_approvals(email) VALUES ('Used@example.test'), ('Jo@example.test');
INSERT INTO app.registration_links(token_digest,email,approval_id,issued_at,expires_at,consumed_at)
SELECT encode(sha256(convert_to('registration:' || origin || ':' || repeat(marker,64),'UTF8')),'hex'),
       a.email, CASE WHEN marker='a' THEN gen_random_uuid() ELSE a.id END,
       now()-age,now()-age+interval '24 hours', CASE WHEN marker='b' THEN now() END
FROM (VALUES ('a','Sam@example.test',interval '2 hours','https://127.0.0.1:14173'),
             ('b','Used@example.test',interval '2 hours','https://127.0.0.1:14173'),
             ('c','Sam@example.test',interval '24 hours','https://127.0.0.1:14173'),
             ('d','Sam@example.test',interval '2 hours','https://elsewhere.example.test'),
             ('e','Jo@example.test',interval '2 hours','https://127.0.0.1:14173')) AS fixture(marker,email,age,origin)
JOIN app.registration_approvals a USING(email);
'@
$issues = 'SELECT token_digest,xmin FROM app.registration_links ORDER BY token_digest'
$before = @(Invoke-RegistrationSql $issues)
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
    $savedDigest = Invoke-RegistrationSql "SELECT token_digest FROM app.registration_links l JOIN app.registration_approvals a ON l.approval_id=a.id AND l.email=a.email WHERE l.email='Sam@example.test' AND l.token_digest='$expectedDigest' AND l.consumed_at IS NULL"
    $changes = @(Compare-Object $before @(Invoke-RegistrationSql $issues))
    if ($changes.Count -ne 1 -or $changes[0].SideIndicator -ne '=>' -or !$changes[0].InputObject.StartsWith("$expectedDigest|")) { throw 'Existing links changed' }
    if ($savedDigest -cne $expectedDigest) { throw 'Mail does not match the stored origin and approval' }
    $sql = @'
SELECT count(*)=15 AND count(DISTINCT token_digest)=15 AND bool_and(token_digest ~ '^[0-9a-f]{64}$'
    AND expires_at-issued_at=interval '24 hours') FROM app.registration_links;
SELECT count(*)=10 AND count(a.id)=3 FROM app.registration_links l
    LEFT JOIN app.registration_approvals a ON l.approval_id=a.id WHERE l.email='Sam@example.test';
SELECT count(*)=2 FROM app.registration_links WHERE email='Retry@example.test';
SELECT count(*)=1 AND bool_and(last_active_at='-infinity' AND email='Jo@example.test') FROM app.sign_in_sessions JOIN app.accounts ON account_id=id;
'@
    if (((Invoke-RegistrationSql $sql) -join ',') -ne 't,t,t,t') { throw 'Unexpected registration state' }
    if ($original.Count -ne 3 -or (Compare-Object $original @(Invoke-RegistrationSql $accounts))) { throw 'Account changed' }
    Write-Output 'Registration verified with unchanged accounts and deliberate sign-out'
} finally {
    Remove-Item Env:MIRA_TEST_MAILBOX
    foreach ($message in $mailbox.GetFiles()) { $message.Delete() }
    $mailbox.Delete()
}
