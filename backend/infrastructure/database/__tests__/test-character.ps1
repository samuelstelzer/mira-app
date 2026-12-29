$c = 'compendium/dist/core-C.json'
Invoke-TestCommand @('run','builder:build','C')
$checksum = (Get-FileHash $c -Algorithm SHA256).Hash
Invoke-TestCommand @('run','builder:build','C')
if ((Get-FileHash $c -Algorithm SHA256).Hash -cne $checksum) { throw 'Stand C nicht reproduzierbar.' }
$before = @(Get-ContextRows)
Invoke-PackageImport $c
$stored = Invoke-OwnerSql "SELECT upper(artifact_checksum) FROM compendium.packages WHERE namespace='core' AND version='C'"
if ($stored -cne $checksum) { throw 'Falsche Prüfsumme C.' }
Assert-ContextStable $before
function Invoke-CharacterSeed([string]$Mode,[string]$Failure) {
    Invoke-TestCommand @('run','db:seed-character',$Mode) 'MIRA_DB_MIGRATOR_PASSWORD' $Failure
}
function Invoke-CharacterRead([string]$Mode) {
    Invoke-TestCommand @('exec','--','node',"$PSScriptRoot/read-character.ts",$Mode) 'MIRA_DB_PASSWORD'
}
function Get-CharacterRows {
    Get-ContextRows
    Invoke-OwnerSql "SELECT 'character',xmin,to_jsonb(c) FROM app.characters c UNION ALL SELECT 'item',xmin,to_jsonb(i) FROM app.items i"
}
function Assert-CharacterStable([string[]]$Expected) {
    if (Compare-Object $Expected @(Get-CharacterRows) -CaseSensitive) { throw 'Figur oder Kontext verändert.' }
}
Invoke-OwnerSql @'
INSERT INTO app.accounts(id,email,password_hash) VALUES(gen_random_uuid(),'Sam.a+Table@example.test','fixture');
INSERT INTO app.sign_in_sessions
 SELECT encode(sha256(convert_to(repeat('a',64),'UTF8')),'hex'),encode(sha256(convert_to(repeat('b',64),'UTF8')),'hex'),id,now(),now()
 FROM app.accounts WHERE email='Sam.a+Table@example.test';
'@
Invoke-CharacterRead missing
Invoke-CharacterRead unavailable
Invoke-TestCommand @('run','builder:build','trail')
$trail = 'compendium/dist/trail-A.json'
$trailHash = (Get-FileHash $trail).Hash
Invoke-TestCommand @('run','builder:build','trail')
if ((Get-FileHash $trail).Hash -cne $trailHash) { throw 'Trail nicht reproduzierbar.' }
Invoke-PackageImport $trail
if ((Invoke-OwnerSql "SELECT entry_id FROM compendium.package_entries WHERE namespace='trail' AND version='A' AND entry_id IN ('trail:spell:star-path:2014','trail:spell:star-path:2024')") -cne 'trail:spell:star-path:2024') {
    throw 'Gegenprobe benötigt ausschließlich Sternenpfad 2024.'
}
$invalidSpell = "import {seedCharacter} from './backend/infrastructure/database/seed-character.ts'; await seedCharacter('invalidSpell')"
Invoke-TestCommand @('exec','--','node','--input-type=module','--eval',$invalidSpell) 'MIRA_DB_MIGRATOR_PASSWORD' 'Pflichtdefinition fehlt'
Assert-CharacterStable $before
Write-Output 'Auswahl von Sternenpfad 2014 trotz vorhandener Variante 2024 abgewiesen, Seed zurückgerollt'
Invoke-OwnerSql 'ALTER TABLE app.items ADD CONSTRAINT reject_boots CHECK (homebrew_entry_id IS NULL)'
Invoke-CharacterSeed T02 'Charakter-Seed fehlgeschlagen'
Assert-CharacterStable $before
Invoke-OwnerSql 'ALTER TABLE app.items DROP CONSTRAINT reject_boots'
Invoke-CharacterSeed T02
$seeded = @(Get-CharacterRows)
if ($seeded.Count -ne ($before.Count+7)) { throw 'Charakter-Seed unvollständig.' }
Invoke-CharacterSeed T02
Assert-CharacterStable $seeded
Invoke-CharacterSeed E1 'Auswahlkonflikt'
Assert-CharacterStable $seeded
Invoke-CharacterRead T02
Assert-CharacterStable $seeded
# Die UUID-Reihenfolge darf keine RK-Formel auswählen.
foreach ($plate in '00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000999') {
    Invoke-OwnerSql "INSERT INTO app.items(id,character_id,compendium_entry_id,quantity,equipped,attuned)
        SELECT '$plate',id,'core:item:plate:2024',1,true,false FROM app.characters"
    $conflict = @(Get-CharacterRows)
    Invoke-CharacterRead invalid
    Assert-CharacterStable $conflict
    Invoke-OwnerSql "DELETE FROM app.items WHERE id='$plate'"
}
Assert-CharacterStable $seeded
# Öffentliche Daten bleiben gleich, die interne Kontext-ID wechselt.
$second = '00000000-0000-4000-8000-000000000200'
Invoke-OwnerSql "INSERT INTO app.rule_contexts(id) VALUES ('$second');
    INSERT INTO app.rule_context_packages VALUES ('$second','core','C');
    INSERT INTO app.rule_context_rule_sets VALUES ('$second','core:rule-set:standard:2024');
    UPDATE app.characters SET rule_context_id='$second';
    UPDATE homebrew.entries SET rule_context_id='$second' WHERE id='00000000-0000-4000-8000-000000000103'"
function Assert-SeedContextConflict {
    $rows = @(Get-CharacterRows)
    Invoke-CharacterRead T02
    Invoke-CharacterSeed T02 'Auswahlkonflikt'
    Assert-CharacterStable $rows
}
Assert-SeedContextConflict
Invoke-OwnerSql "INSERT INTO app.rule_context_packages VALUES ('$second','grants','A')"
Assert-SeedContextConflict
Write-Output 'Abweichende Kontext-ID bei identischer und erweiterter Auswahl abgewiesen'
Invoke-OwnerSql "UPDATE app.characters SET name='Probe'"
Invoke-CharacterRead renamed
Invoke-OwnerSql "UPDATE app.items SET homebrew_entry_id='116dd77d-4c0f-44de-ba89-24c1b3993501' WHERE homebrew_entry_id IS NOT NULL"
Invoke-CharacterRead invalid
Invoke-OwnerSql "UPDATE app.items SET homebrew_entry_id='00000000-0000-4000-8000-000000000103' WHERE homebrew_entry_id IS NOT NULL;
    UPDATE app.items SET compendium_entry_id='core:class:ranger:2024' WHERE compendium_entry_id IS NOT NULL"
Invoke-CharacterRead invalid
Write-Output 'C, Rollback, Wiederholung, Konflikt, Umbenennung und fehlerhafte Zuordnungen bestanden'
# Paketstiefel und eigene Rüstung nutzen dieselben Wirkungen wie T02.
$gear = Join-Path ([IO.Path]::GetTempPath()) "mira-$([guid]::NewGuid()).json"
try {
    [IO.File]::WriteAllText($gear, '{"manifest":{"namespace":"gear","version":"A","schemaVersion":1},"entries":[{"id":"gear:item:boots:2024","edition":"2024","type":"item","schemaVersion":1,"data":{"spells":[],"speedBonusFeet":5},"contentHash":"b3ad20a03836ce8b295ef8742fa05fb2d2bb34c158ce978007b1b32e0dc51683"}]}')
    Invoke-PackageImport $gear
} finally {
    if (Test-Path -LiteralPath $gear) { Remove-Item -LiteralPath $gear }
}
Invoke-OwnerSql @"
UPDATE homebrew.entries SET data='{"spells":[],"armorClass":{"base":12,"modifiers":[{"ability":"dexterity"}]},"armorClassBonus":1}' WHERE id='00000000-0000-4000-8000-000000000103';
UPDATE app.items SET compendium_entry_id='gear:item:boots:2024' WHERE compendium_entry_id IS NOT NULL;
"@
# Die Paketidentität existiert bereits, die Fassung fehlt in der Auswahl.
$unselected = @(Get-CharacterRows)
Invoke-CharacterRead invalid
Assert-CharacterStable $unselected
Invoke-OwnerSql "INSERT INTO app.rule_context_packages SELECT rule_context_id,'gear','A' FROM app.characters"
$swapped = @(Get-CharacterRows)
Invoke-CharacterRead swapped
Assert-CharacterStable $swapped
