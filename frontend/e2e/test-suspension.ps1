# Dot-sourced only inside the isolated own-sheet fixture.
Invoke-AccessSql @'
INSERT INTO app.accounts(id,email,password_hash)
 SELECT gen_random_uuid(),'Empty@example.test',password_hash FROM app.accounts WHERE email='Jo@example.test';
INSERT INTO app.account_profiles SELECT id,'Shared',now() FROM app.accounts;
'@
$personal = @'
SELECT 'account',id,email,password_hash,suspended FROM app.accounts ORDER BY id;
SELECT 'profile',xmin,to_jsonb(p) FROM app.account_profiles p ORDER BY account_id;
'@
$before = @(Get-SeedSnapshot; Invoke-AccessSql $personal)
$mailbox = [IO.Directory]::CreateTempSubdirectory('mira-suspension-')
$env:MIRA_TEST_MAILBOX = $mailbox.FullName
# Only the test driver starts operator commands. Both web servers clear this variable.
$env:MIRA_TEST_OPERATOR = $env:MIRA_DB_MIGRATOR_PASSWORD
try {
    # Include the two long scenarios with independent operator processes.
    Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','pnpm','--dir','frontend','exec','playwright','test','-c','e2e/app.config.ts') -TimeoutMs 360000
    if ($mailbox.GetFiles().Count) { throw 'Existing account received mail' }
    if (Compare-Object $before @(Get-SeedSnapshot; Invoke-AccessSql $personal) -CaseSensitive) { throw 'Stored account, profile or character changed' }
} finally {
    Remove-Item Env:MIRA_TEST_OPERATOR,Env:MIRA_TEST_MAILBOX
    foreach ($message in $mailbox.GetFiles()) { $message.Delete() }
    $mailbox.Delete()
}
