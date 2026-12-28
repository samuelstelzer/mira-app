$artifact = Join-Path ([IO.Path]::GetTempPath()) "atlas-$([guid]::NewGuid()).json"
try {
    $build = @'
import { writeFileSync } from 'node:fs';
import { buildDirectory } from './compendium/builder/directory.ts';
const [directory, output] = process.argv.slice(1);
writeFileSync(output, buildDirectory(directory).bytes);
'@
    foreach ($stand in 'a','b','c') {
        $directory = "compendium/fixtures/citations/$stand/sources/atlas"
        $command = @('exec','--','node','--input-type=module','--eval',$build,$directory,$artifact)
        Invoke-TestCommand $command
        $hash = (Get-FileHash $artifact).Hash
        Invoke-TestCommand $command
        if ((Get-FileHash $artifact).Hash -cne $hash) { throw "Atlas $stand nicht reproduzierbar." }
        Invoke-PackageImport $artifact
    }
} finally {
    if (Test-Path -LiteralPath $artifact) { Remove-Item -LiteralPath $artifact }
}

$links = @(Invoke-OwnerSql "SELECT version,source_id,target_id,relationship,expected_type
    FROM compendium.entry_references WHERE namespace='atlas' ORDER BY version")
$edge = 'atlas:spell:beacon:2014|atlas:publication:north|citation|publication'
if ($links.Count -ne 2 -or $links[0] -cne "A|$edge" -or $links[1] -cne "B|$edge") {
    throw 'Genau ein Publikationsverweis je belegter Variante erwartet.'
}

$a = '477ea8a2-8732-49e4-a6a2-e33dc9cf2101'
$b = '477ea8a2-8732-49e4-a6a2-e33dc9cf2102'
$c = '477ea8a2-8732-49e4-a6a2-e33dc9cf2103'
Invoke-OwnerSql "INSERT INTO app.rule_contexts(id) VALUES ('$a'),('$b'),('$c');
    INSERT INTO app.rule_context_packages VALUES
        ('$a','core','A'),('$b','core','A'),('$c','core','A'),
        ('$a','atlas','A'),('$b','atlas','B'),('$c','atlas','C');
    INSERT INTO app.rule_context_rule_sets VALUES
        ('$a','core:rule-set:standard:2024'),('$b','core:rule-set:standard:2024'),('$c','core:rule-set:standard:2024')"
Invoke-Read citations
Write-Output 'Zaubervarianten, lokalisierte Fundstellen und ausgewählte Publikationsrevisionen bestanden'

$custom = '116dd77d-4c0f-44de-ba89-24c1b3993510'
Invoke-OwnerSql "INSERT INTO homebrew.entries(id,rule_context_id,type,source,data)
    SELECT '$custom','$a','spell', jsonb_build_object('sourceDefinitionId','lost','contentHash',repeat('a',64)), data
    FROM compendium.package_entries WHERE namespace='atlas' AND version='A' AND entry_id='atlas:spell:beacon:2014'"
Invoke-Read missingCitationEdge
Invoke-OwnerSql "INSERT INTO homebrew.entry_references(source_id,compendium_entry_id,relationship,expected_type)
    VALUES ('$custom','atlas:publication:north','citation','publication')"
Invoke-Read customCitation
Invoke-OwnerSql "UPDATE homebrew.entries SET rule_context_id='$c' WHERE id='$custom'"
Invoke-Read missingPublication
Write-Output 'Verwaiste Vorlage erlaubt, fehlende Pflichtbeziehung und kontextfremde Publikation abgelehnt'
