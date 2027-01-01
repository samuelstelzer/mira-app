# Läuft ausschließlich nach der Migration im isolierten Aufbau von test-migration.ps1.
. "$PSScriptRoot/test-context.ps1"
function Invoke-PackageImport([string]$Path, [string]$ExpectedError) {
    Invoke-TestCommand @('run','import-compendium',$Path) 'MIRA_DB_IMPORTER_PASSWORD' $ExpectedError
}

$tables = 'packages','entry_identities','package_entries','entry_references'
function Get-PackageRows {
    $snapshot = ($tables | ForEach-Object {
        "SELECT '$_', t.xmin, to_jsonb(t) FROM compendium.$_ t"
    }) -join ' UNION ALL '
    Invoke-OwnerSql $snapshot
}

function Assert-Unchanged([string[]]$Before) {
    if (Compare-Object $Before @(Get-PackageRows) -CaseSensitive) { throw 'Paketbestand verändert.' }
}

function Assert-Installed([string]$Path, [string]$Version) {
    $checksum = (Get-FileHash $Path -Algorithm SHA256).Hash.ToLowerInvariant()
    $hex = [Convert]::ToHexString([IO.File]::ReadAllBytes((Resolve-Path $Path).Path))
    $matchesArtifact = Invoke-OwnerSql "WITH artifact AS (
        SELECT convert_from(decode('$hex','hex'),'UTF8')::jsonb AS package
    ), actual AS (
        SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'id',i.id,'type',i.type,'edition',i.edition,'data',e.data,
            'contentHash',e.content_hash,'schemaVersion',p.schema_version
        )) ORDER BY i.id COLLATE `"C`") AS entries
        FROM compendium.packages p JOIN compendium.package_entries e USING(namespace,version)
        JOIN compendium.entry_identities i ON i.id=e.entry_id
        WHERE p.namespace='core' AND p.version='$Version' AND p.artifact_checksum='$checksum'
    ) SELECT entries=package->'entries' FROM actual, artifact"
    if ($matchesArtifact -cne 't') { throw "Paket $Version unvollständig." }
    $refs = @(Invoke-OwnerSql "SELECT source_id,target_id,relationship,expected_type
        FROM compendium.entry_references WHERE namespace='core' AND version='$Version'")
    if ($refs.Count -ne 1 -or $refs[0] -cne 'core:rule-set:standard:2024|core:rule:ability-score-maximum|abilityScoreMaximum|rule') {
        throw "Falsche Beziehung in $Version."
    }
}

foreach ($version in 'A','B') {
    $path = "compendium/dist/core-$version.json"
    Invoke-TestCommand @('run','builder:build',$version)
    $hash = (Get-FileHash $path).Hash
    Invoke-TestCommand @('run','builder:build',$version)
    if ((Get-FileHash $path).Hash -cne $hash) { throw "Build $version nicht reproduzierbar." }
}
$a = 'compendium/dist/core-A.json'
$b = 'compendium/dist/core-B.json'
Invoke-TestCommand @('exec','--','node','--input-type=module','--eval',"import './backend/app/import-compendium.ts'")

# Sequenzen überleben einen Rollback. Auch INSERT ohne Zeilen, ON CONFLICT
# und zurückgerollte Versuche werden vom Statement-Trigger gezählt.
Invoke-OwnerSql @'
CREATE SEQUENCE compendium.writes;
CREATE FUNCTION compendium.count_write() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF session_user <> 'mira_importer' THEN RAISE EXCEPTION 'mira_importer erwartet'; END IF;
    PERFORM nextval('compendium.writes');
    RETURN NULL;
END;
$$;
'@
foreach ($table in $tables) {
    Invoke-OwnerSql "CREATE TRIGGER count_write BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE
        ON compendium.$table FOR EACH STATEMENT EXECUTE FUNCTION compendium.count_write()"
}
Invoke-PackageImport $a
Assert-Installed $a 'A'
Test-ContextA
$first = @(Get-PackageRows)
$writes = Invoke-OwnerSql 'SELECT last_value FROM compendium.writes WHERE is_called'
if ($first.Count -ne 8 -or !$writes) { throw 'Stand A oder Schreibprobe unvollständig.' }
Write-Output 'A vollständig als mira_importer installiert'
Invoke-PackageImport $a
Assert-Unchanged $first
if ((Invoke-OwnerSql 'SELECT last_value FROM compendium.writes') -ne $writes) { throw 'Schreibversuch bei Wiederholung.' }
Write-Output 'Wiederholung ohne Schreibanweisung'

$tmp = Join-Path ([IO.Path]::GetTempPath()) "mira-$([guid]::NewGuid()).json"
try {
    $original = Get-Content -Raw $a
    [IO.File]::WriteAllText($tmp, $original + " ")
    Invoke-PackageImport $tmp 'Versionskonflikt'
    Assert-Unchanged $first
    Write-Output 'Andere Bytes bei identischen Inhalts-Hashes abgelehnt'

    Invoke-PackageImport $b
    Assert-Installed $b 'B'
    Test-ContextB
    $both = @(Get-PackageRows)
    if ($both.Count -ne 15 -or (Compare-Object $first $both -CaseSensitive | Where-Object SideIndicator -eq '<=')) {
        throw 'Altstand A verändert oder B unvollständig.'
    }
    $writes = Invoke-OwnerSql 'SELECT last_value FROM compendium.writes'
    Invoke-PackageImport $a
    Assert-Unchanged $both
    if ((Invoke-OwnerSql 'SELECT last_value FROM compendium.writes') -ne $writes) { throw 'Schreibversuch bei erneutem Import von A.' }
    Invoke-Seed
    Assert-ContextStable
    Invoke-Read B
    Test-ShieldTargets
    Write-Output 'A und B nach Rückkehr zu A unverändert'

    $candidate = $original.Replace('"version":"A"', '"version":"C"').Replace('moonbeam','new-spell')
    [IO.File]::WriteAllText($tmp, $candidate.Replace('"id":"core:rule:ability-score-maximum"', '"id":"core:rule:other"'))
    Invoke-PackageImport $tmp 'Regelpaket fehlt oder ist ungültig'
    Assert-Unchanged $both
    if ((Invoke-OwnerSql 'SELECT last_value FROM compendium.writes') -ne $writes) { throw 'Schreibversuch vor Validierung.' }
    Write-Output 'Fehlendes Pflichtziel trotz installierter Identität vor dem Schreiben erkannt'

    Invoke-OwnerSql @'
CREATE SEQUENCE compendium.failure;
CREATE FUNCTION compendium.fail_import() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF EXISTS (SELECT FROM compendium.package_entries WHERE version='C' AND entry_id='core:spell:new-spell:2024') THEN
        PERFORM nextval('compendium.failure');
    END IF;
    RAISE EXCEPTION 'Fehler nach dem Schreiben';
END;
$$;
CREATE TRIGGER fail_import AFTER INSERT ON compendium.entry_references
    FOR EACH ROW EXECUTE FUNCTION compendium.fail_import();
'@
    [IO.File]::WriteAllText($tmp, $candidate)
    Invoke-PackageImport $tmp 'Paketinstallation fehlgeschlagen'
    if ((Invoke-OwnerSql 'SELECT is_called FROM compendium.failure') -ne 't') { throw 'Fehlerstelle nicht erreicht.' }
    Assert-Unchanged $both
    Write-Output 'Fehler nach Einträgen und Verweis, kein Teilbestand'

    Invoke-OwnerSql 'DROP TRIGGER fail_import ON compendium.entry_references'
    # Gleiche Version wie core/A, eigener Namensraum und größter zulässiger Schema-Versionswert.
    $other = @'
{"manifest":{"namespace":"other","version":"A","schemaVersion":2147483647},"entries":[
  {"id":"other:rule:ability-score-maximum","type":"rule","schemaVersion":2147483647,
   "data":{"default":20,"mechanic":"abilityScoreMaximum"},
   "contentHash":"2c75ea747e62c93873daa17e85a8f3c61d3aa7a9e99c0758fab8980220b57d5c"}
]}
'@
    [IO.File]::WriteAllText($tmp, $other)
    Invoke-PackageImport $tmp
    $checksum = (Get-FileHash $tmp -Algorithm SHA256).Hash.ToLowerInvariant()
    $stored = Invoke-OwnerSql "SELECT p.schema_version, p.artifact_checksum, e.entry_id
        FROM compendium.packages p JOIN compendium.package_entries e USING(namespace,version)
        WHERE p.namespace='other' AND p.version='A'"
    if ($stored -cne "2147483647|$checksum|other:rule:ability-score-maximum") { throw 'other/A fehlerhaft.' }
    $all = @(Get-PackageRows)
    if ($all.Count -ne 18 -or (Compare-Object $both $all -CaseSensitive | Where-Object SideIndicator -eq '<=')) {
        throw 'Altbestand verändert oder other/A unvollständig.'
    }
    $writes = Invoke-OwnerSql 'SELECT last_value FROM compendium.writes'
    foreach ($path in $a,$tmp) {
        Invoke-PackageImport $path
        Assert-Unchanged $all
        if ((Invoke-OwnerSql 'SELECT last_value FROM compendium.writes') -ne $writes) { throw 'Schreibversuch bei erneutem Import des zweiten Namensraums.' }
    }
    Write-Output 'Schema-Version 2147483647 installiert, core/A und other/A getrennt wiederholt'

    $grants = @'
{"manifest":{"namespace":"grants","version":"A","schemaVersion":1},"entries":[
  {"id":"grants:item:lantern","type":"item","schemaVersion":1,
   "data":{"spells":[{"key":"dawn","spellId":"grants:spell:light"},{"key":"dusk","spellId":"grants:spell:light"}]},
   "contentHash":"7bea9bf7650bec50a295f0677f28dab55300bc921a07d804820c4cc38eacc18f"},
  {"id":"grants:spell:light","type":"spell","schemaVersion":1,
   "data":{"translations":{"de":{"name":"Licht"}}},
   "contentHash":"f02002de2cd01e5afe56982c93ea317b9f46bea1955a0f0e8cfc5d92fa9a9a43"}
]}
'@
    [IO.File]::WriteAllText($tmp, $grants)
    Invoke-PackageImport $tmp
    $bothGrants = Invoke-OwnerSql @'
SELECT data->'spells' = '[{"key":"dawn","spellId":"grants:spell:light"},{"key":"dusk","spellId":"grants:spell:light"}]'::jsonb
FROM compendium.package_entries
WHERE namespace='grants' AND version='A' AND entry_id='grants:item:lantern'
'@
    if ($bothGrants -cne 't') { throw 'Gewährungen im Gegenstand verändert.' }
    $links = @(Invoke-OwnerSql "SELECT source_id,target_id,relationship,expected_type
        FROM compendium.entry_references WHERE namespace='grants' AND version='A'")
    if ($links.Count -ne 1 -or $links[0] -cne 'grants:item:lantern|grants:spell:light|grantSpell|spell') {
        throw 'Genau eine Beziehung zwischen Gegenstand und Zauber erwartet.'
    }
    Write-Output 'Beide Gewährungen im JSONB erhalten und genau eine Zauberbeziehung gespeichert'
    Test-RuleCollision $tmp
} finally {
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp }
}

& "$PSScriptRoot/test-character.ps1"
& "$PSScriptRoot/test-citations.ps1"
foreach ($stand in 'lantern-old','lantern') {
    $version = if ($stand -eq 'lantern-old') { 'A' } else { 'K' }
    $artifact = "compendium/dist/lantern-$version.json"
    Invoke-TestCommand @('run','builder:build',$stand)
    $hash = (Get-FileHash $artifact).Hash
    Invoke-TestCommand @('run','builder:build',$stand)
    if ((Get-FileHash $artifact).Hash -cne $hash) { throw "Lantern $version nicht reproduzierbar." }
    Invoke-PackageImport $artifact
}
$publications = Invoke-OwnerSql "SELECT count(DISTINCT target_id) FROM compendium.entry_references WHERE namespace='lantern' AND version='K' AND relationship='citation' AND source_id <> 'lantern:spell:sealed:2024'"
if ($publications -ne 2) { throw 'Zwei Publikationen erwartet' }
$citations = Invoke-OwnerSql @"
SELECT count(DISTINCT target_id) FROM compendium.entry_references
WHERE namespace='lantern' AND version='K' AND relationship='citation' AND source_id='lantern:spell:bless:2014'
"@
if ($citations -ne 2) { throw 'Expected two citations for a single Bless variant' }
$detail = Invoke-OwnerSql @"
SELECT concat_ws('|',data #>> '{components,material,name,de}',data #>> '{sources,0,translations,en,page}',data #>> '{translations,de,description}')
FROM compendium.package_entries WHERE namespace='lantern' AND version='K' AND entry_id='lantern:spell:bless:2024'
"@
if ($detail.Trim() -cne 'Meersalz|23|Ein Kreis aus Salz leuchtet bis zur nächsten Gezeitenwende.') { throw 'Published detail missing' }
$evidence = Invoke-OwnerSql @"
SELECT concat_ws('|',s.data #>> '{components,material,name,de}',s.data #>> '{sources,0,notes,2,kind}',p.data->>'revision')
FROM compendium.package_entries s JOIN compendium.package_entries p USING(namespace,version)
WHERE s.namespace='lantern' AND s.version='K' AND s.entry_id='lantern:spell:bless:2014'
AND p.entry_id=s.data #>> '{sources,0,publicationId}'
"@
if ($evidence -cne 'Muschelschale|conclusion|2') { throw 'Missing 2014 evidence' }
$names = Invoke-OwnerSql @"
SELECT string_agg(n->>'name', '|' ORDER BY (n->>'name') COLLATE "C")
FROM compendium.package_entries e,
     jsonb_path_query(e.data, '$.sources[*].recordedNames[*]') AS n
WHERE namespace='lantern' AND version='K' AND entry_id='lantern:spell:moon-ward:2014'
"@
if ($names -cne 'Lunar Guard|Lunar Guard|Silberhort|Silver Shelter') { throw 'Belegte Namen stimmen nicht überein' }
$translation = Invoke-OwnerSql @"
SELECT concat_ws('|', data #>> '{reviewedTranslation,credit}',data #>> '{sources,0,translations,en,page}',left(data #>> '{translations,en,description}',15))
FROM compendium.package_entries WHERE namespace='lantern' AND version='K' AND entry_id='lantern:spell:moon-ward:2024'
"@
if ($translation -cne 'Mira|71|A silver circle') { throw 'Missing reviewed translation or original' }
$hill = Invoke-OwnerSql @"
SELECT concat_ws('|',data #>> '{reviewedTranslation,credit}',data #>> '{reviewedTranslation,text}',data #>> '{translations,en,description}')
FROM compendium.package_entries WHERE namespace='lantern' AND version='K' AND entry_id='lantern:spell:hill-bless:2024'
AND data #>> '{translations,de,description}' IS NULL
"@
if ($hill.Trim() -cne 'Mira|Eine Glocke läutet auf dem nächsten Hügel.|A bell rings on the nearest hill.') { throw 'Missing Hill Almanac translation or original' }
$wards = Invoke-OwnerSql @"
SELECT string_agg(i.edition, '|' ORDER BY i.edition)
FROM compendium.package_entries e JOIN compendium.entry_identities i ON i.id=e.entry_id
WHERE e.namespace='lantern' AND e.version='K' AND e.data->>'conceptId'='lantern:concept:moon-ward'
AND e.data #>> '{translations,en,name}'='Moon Ward'
"@
if ($wards -cne '2014|2024') { throw 'Beide Mondschutz-Varianten erwartet' }
