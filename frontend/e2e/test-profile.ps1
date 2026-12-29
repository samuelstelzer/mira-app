# Run in the isolated application project, first without a character and then with Nera.
function Invoke-ProfileSql([string]$Sql) {
    docker @compose exec -T db sh /migrator-psql.sh -qAt -c 'SET ROLE mira_owner' -c $Sql
    if ($LASTEXITCODE) { throw 'Profile fixture failed' }
}
Invoke-ProfileSql @'
INSERT INTO app.registration_approvals(email) VALUES ('Sam@example.test');
INSERT INTO app.registration_links(token_digest,email,approval_id,issued_at,expires_at)
SELECT encode(sha256(convert_to('registration:https://127.0.0.1:14173:'||repeat('a',64),'UTF8')),'hex'),
       email,id,now(),now()+interval '24 hours' FROM app.registration_approvals WHERE email='Sam@example.test';
INSERT INTO app.account_profiles(account_id,display_name,email_verified_at,player,dungeon_master)
 SELECT id,'Jo',now(),true,true FROM app.accounts WHERE email='Jo@example.test';
'@
function Test-ProfileRows {
    $sql = @'
-- Registration creates both rows in one transaction. A later write would change xmin.
SELECT count(*)=2
 AND count(*) FILTER(WHERE a.email='Sam@example.test' AND p.xmin=a.xmin AND p.display_name='Sam' AND NOT p.player AND NOT p.dungeon_master)=1
 AND count(*) FILTER(WHERE a.email='Jo@example.test' AND p.display_name='Jo' AND p.player AND p.dungeon_master)=1
 FROM app.account_profiles p JOIN app.accounts a ON a.id=p.account_id;
'@
    if ((Invoke-ProfileSql $sql) -ne 't') { throw 'Stored profile changed' }
}
$env:MIRA_TEST_PROFILE_VIEW = 'empty'
Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','pnpm','--dir','frontend','exec','playwright','test','-c','e2e/app.config.ts','empty-profile')
Test-ProfileRows
Invoke-IsolatedTask 'MIRA_DB_MIGRATOR_PASSWORD' @('run','db:seed-character','T02')
Invoke-ProfileSql "UPDATE app.characters SET name='Nera',owner_id=(SELECT id FROM app.accounts WHERE email='Sam@example.test'),data=data-'portraitId'-'illustrationId'"
$before = @(Get-SeedSnapshot)
$env:MIRA_TEST_PROFILE_VIEW = 'sheet'
Invoke-IsolatedTask 'MIRA_DB_PASSWORD' @('exec','--','pnpm','--dir','frontend','exec','playwright','test','-c','e2e/app.config.ts','sheet-profile')
Remove-Item Env:MIRA_TEST_PROFILE_VIEW
Test-ProfileRows
if (Compare-Object $before @(Get-SeedSnapshot) -CaseSensitive) { throw 'Character changed' }
