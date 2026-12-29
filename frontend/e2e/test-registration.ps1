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
$accounts = "SELECT id,xmin FROM app.accounts WHERE email IN ('Sam.a+Table@example.test','Jo@example.test','Suspended@example.test') ORDER BY id"
$original = @(Invoke-RegistrationSql $accounts)
Set-SampleApproval approve
Invoke-RegistrationSql @'
INSERT INTO app.registration_approvals(email) SELECT email FROM app.accounts;
INSERT INTO app.registration_approvals(email) VALUES('Retry@example.test'),('Source@example.test'),('Late@example.test'),('Early@example.test');
'@
Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','node','backend/infrastructure/database/__tests__/check-registration.ts')
# Keep a form open across withdrawal and a new grant under the fixed test clock.
Invoke-RegistrationSql @'
INSERT INTO app.registration_links(token_digest,email,approval_id,issued_at,expires_at)
SELECT encode(sha256(convert_to('registration:https://mira.example.test:'||repeat('a',64),'UTF8')),'hex'),
       email,id,'2024-12-31 23:00Z','2025-01-01 23:00Z'
FROM app.registration_approvals WHERE email='Sam@example.test';
'@
function Test-Withdrawal([string]$Stage) {
    Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','node','backend/infrastructure/database/__tests__/check-registration.ts',$Stage)
}
Test-Withdrawal open
Set-SampleApproval withdraw
Test-Withdrawal withdrawn
if ((Invoke-RegistrationSql "SELECT count(*) FROM app.registration_approvals WHERE email='Sam@example.test'") -ne '0') { throw 'Withdrawal failed' }
Invoke-RegistrationSql "DELETE FROM app.registration_approvals"
Set-SampleApproval approve
Test-Withdrawal restored
# Synthetic links cover conditions that can't be created by the read-only preview.
Invoke-RegistrationSql @'
INSERT INTO app.registration_approvals(email) VALUES ('Used@example.test'), ('Jo@example.test'),
 ('Short@example.test'),('Long@example.test'),('Race@example.test'),('Write@example.test'),('Session@example.test'),('Peer@example.test'),('Lost@example.test'),('Concurrent@example.test'),
 ('Revoked@example.test'),('Expired@example.test'),('Foreign@example.test');
-- Sequences survive rollback. Fail once at the last account write and once at session start.
CREATE SEQUENCE app.write_fault;
CREATE SEQUENCE app.session_fault;
CREATE SEQUENCE app.concurrent_fault;
GRANT USAGE ON app.write_fault,app.session_fault,app.concurrent_fault TO mira_app;
CREATE FUNCTION app.fail_once() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME='registration_links' THEN
   IF NEW.email='Write@example.test' THEN
     IF nextval('app.write_fault')=1 THEN RAISE EXCEPTION 'write'; END IF;
   END IF;
 ELSE
   IF EXISTS(SELECT id FROM app.accounts WHERE id=NEW.account_id AND email='Concurrent@example.test') THEN
     IF nextval('app.concurrent_fault')=1 THEN RAISE EXCEPTION 'concurrent session'; END IF;
   END IF;
   IF EXISTS(SELECT id FROM app.accounts WHERE id=NEW.account_id AND email='Session@example.test') THEN
     IF nextval('app.session_fault')=1 THEN RAISE EXCEPTION 'session'; END IF;
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER fail_write BEFORE UPDATE ON app.registration_links FOR EACH ROW EXECUTE FUNCTION app.fail_once();
CREATE TRIGGER fail_session BEFORE INSERT ON app.sign_in_sessions FOR EACH ROW EXECUTE FUNCTION app.fail_once();
INSERT INTO app.registration_links(token_digest,email,approval_id,issued_at,expires_at,consumed_at)
SELECT encode(sha256(convert_to('registration:' || origin || ':' || repeat(marker,64),'UTF8')),'hex'),
       a.email, CASE WHEN marker='a' THEN gen_random_uuid() ELSE a.id END,
       now()-age,now()-age+interval '24 hours', CASE WHEN marker='b' THEN now() END
FROM (VALUES ('a','Revoked@example.test',interval '2 hours','https://127.0.0.1:14173'),
             ('b','Used@example.test',interval '2 hours','https://127.0.0.1:14173'),
             ('c','Expired@example.test',interval '24 hours','https://127.0.0.1:14173'),
             ('d','Foreign@example.test',interval '2 hours','https://elsewhere.example.test'),
             ('e','Jo@example.test',interval '2 hours','https://127.0.0.1:14173')) AS fixture(marker,email,age,origin)
JOIN app.registration_approvals a USING(email);
'@
$issues = "SELECT token_digest,xmin FROM app.registration_links WHERE email IN ('Used@example.test','Jo@example.test','Source@example.test','Revoked@example.test','Expired@example.test','Foreign@example.test') ORDER BY token_digest"
$before = @(Invoke-RegistrationSql $issues)
$mailbox = [IO.Directory]::CreateTempSubdirectory('mira-registration-')
$env:MIRA_TEST_MAILBOX = $mailbox.FullName
try {
    Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','pnpm','--dir','frontend','exec','playwright','test','-c','e2e/app.config.ts')
    if ($mailbox.GetFiles().Count -ne 9) { throw 'Unexpected delivery count' }
    # Compare in memory. Keep the synthetic secret out of SQL, arguments and test reports.
    $message = $mailbox.GetFiles() | ForEach-Object { [IO.File]::ReadAllText($_.FullName) | ConvertFrom-Json } | Where-Object to -eq 'Sam@example.test'
    $fragment = [regex]::Match($message.body, '#register=([a-f0-9]{64})\n')
    if (!$fragment.Success) { throw 'Missing registration link' }
    $binding = 'registration:https://127.0.0.1:14173:' + $fragment.Groups[1].Value
    $expectedDigest = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($binding))).ToLowerInvariant()
    $savedDigest = Invoke-RegistrationSql "SELECT token_digest FROM app.registration_links l JOIN app.registration_approvals a ON l.approval_id=a.id AND l.email=a.email WHERE l.email='Sam@example.test' AND l.token_digest='$expectedDigest' AND l.consumed_at IS NOT NULL"
    $changes = @(Compare-Object $before @(Invoke-RegistrationSql $issues))
    if ($changes.Count -ne 0) { throw 'Existing links changed' }
    if ($savedDigest -cne $expectedDigest) { throw 'Mail does not match the stored origin and approval' }
    $sql = @'
SELECT count(*)=28 AND count(DISTINCT token_digest)=28 AND bool_and(token_digest ~ '^[0-9a-f]{64}$'
    AND expires_at-issued_at=interval '24 hours') FROM app.registration_links;
SELECT count(*)=8 AND count(a.id)=1 FROM app.registration_links l
    LEFT JOIN app.registration_approvals a ON l.approval_id=a.id WHERE l.email='Sam@example.test';
SELECT count(*)=2 FROM app.registration_links WHERE email='Retry@example.test';
SELECT count(*)>=1 AND bool_and(last_active_at='-infinity') FROM app.sign_in_sessions JOIN app.accounts ON account_id=id WHERE email='Jo@example.test';
SELECT count(*)=12 AND count(DISTINCT password_hash)=12 AND bool_and(password_hash ~ '^scrypt-32768-8-3\$[0-9a-f]{32}\$[0-9a-f]{64}$'
 AND email_verified_at IS NOT NULL AND NOT suspended AND display_name=CASE WHEN email='Sam@example.test' THEN 'Éloïse  Weiß' ELSE 'Ana' END)
 FROM app.accounts JOIN app.account_profiles ON account_id=id;
SELECT count(*)=15 AND NOT EXISTS(SELECT FROM app.characters) FROM app.accounts;
SELECT count(*)=22 AND bool_and(consumed_at IS NOT NULL) FROM app.registration_links JOIN app.accounts USING(email) JOIN app.account_profiles ON account_id=id;
'@
    if (((Invoke-RegistrationSql $sql) -join ',') -ne 't,t,t,t,t,t,t') { throw 'Unexpected registration state' }
    if ($original.Count -ne 3 -or (Compare-Object $original @(Invoke-RegistrationSql $accounts))) { throw 'Account changed' }
    Write-Output 'Registration verified with twelve new profiles, unchanged seeds and deliberate sign-out'
} finally {
    Remove-Item Env:MIRA_TEST_MAILBOX
    foreach ($message in $mailbox.GetFiles()) { $message.Delete() }
    $mailbox.Delete()
}
