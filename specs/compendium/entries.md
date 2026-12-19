# Merkmale, Wahlen und Gewährungen

[Eintragsschemas](schema.md) · [Regelwirkungen](../mechanics/effects.md) · [Antworten und Erwerbe](../persistence/character-document.md)

Eine Definition legt fest, was gewährt werden kann. Die konkrete Figur speichert ihre Wahl. Dieselbe Definition kann aus mehreren Quellen stammen. Für jede Gewährung müssen die richtige Quelle und ihre Kosten erhalten bleiben. Die folgenden Typen beschreiben den Ausbau für F01. LA-K beginnt mit dem für seine Prüffälle notwendigen Bestand.

## Q141.2 · N01 – Attribut (`Ability`)

Im englischen Fachmodell steht `Ability` ausschließlich für eines der sechs Attribute. Q141.9 ersetzt die bisherigen Arbeitsnamen für gewährte Fähigkeiten durch FN1–FN5.

## Q141.9 · Zusammensetzbare Merkmale

**Q141.4 · N14.** Der Segen des Mondlichts gewährt den Spezialsinn MF1 und enthält den Modifikator MF2. MF3 und MF4 verweisen auf eigenständige Merkmale.

Ein Merkmal kann eine eigene Wirkung beschreiben, weitere Merkmale gewähren oder beides verbinden. „Fähigkeit“ bezeichnet in der Spielansicht eine nutzbare Handlung oder passive Wirkung. MF3 und MF4 erhalten eigene Merkmalseinträge. Für MF1 und MF2 bleiben Q141.3 und Q130-AB4 maßgeblich.

| ID | Verwendung | Name |
|---|---|---|
| FN1 | Kompendiumseintrag für ein Merkmal | `FeatureEntry` |
| FN2 | Gewährung eines Merkmals | `FeatureGrant` |
| FN3 | Verweis auf ein Merkmal | `featureId` |
| FN4 | Effekttyp für die Gewährung | `grantFeature` |
| FN5 | Beispiel-ID eines synthetischen Merkmals | `core:feature:moon-protection` |

Beim Prüfen des jeweiligen Bestands gemäß GV4 sind direkte und indirekte Zyklen in den Gewährungen ausgeschlossen. Ein Merkmal darf auf einem Gewährungspfad nur einmal vorkommen. Mehrere unabhängige Pfade zum selben Merkmal sind zulässig und behalten ihre Quellen, Kosten und Ressourcenbindungen. Redaktionelle Verweise aus Q129 zählen nicht als Gewährungen.

## Q141.10 · Talent im englischen Fachmodell

Der Eintragstyp für ein Talent heißt `feat`. Merkmale verwenden `feature`. Die deutschen Bezeichnungen in der Oberfläche bleiben „Talent“ und „Merkmal“.

| ID | Verwendung | Name |
|---|---|---|
| FN6 | Kompendiumseintrag | `FeatEntry` |
| FN7 | Fachliche Definition | `FeatDefinition` |
| FN8 | Verweis auf ein Talent | `featId` |
| FN9 | Gewährung eines Talents | `grantFeat` |
| FN10 | Beispiel-ID für „Wachsam“ aus `core/feat/alert/2024.json` | `core:feat:alert:2024` |

## Q130 · Eigenständige Fähigkeiten

- **Q130-AB1** Eine fachlich eigenständige Fähigkeit wie MF3 oder MF4 erhält einen eigenen `FeatureEntry` gemäß Q141.9.
- **Q130-AB2** Das gilt auch bei einmaliger Verwendung. Die Anzahl der Quellen ist kein Kriterium für die Identität.
- **Q130-AB3** Merkmale, Gegenstände und andere Quellen referenzieren die Fähigkeit und bleiben als Herkunft erkennbar.
- **Q130-AB4** Einfache Effekte und Modifikatoren bleiben eingebettet, etwa MF2 aus Q46.
- **Q130-AB5** Eine Fähigkeit hat eigene Übersetzungen. Im Kompendium kann sie je Sprache eine Markdown-Beschreibung gemäß Q128.1 haben.
- **Q130-AB6** Dynamische Homebrew-Fähigkeiten verwenden dasselbe fachliche Datenschema. Für Identität, Metadaten und Regelkontext gelten Q134.4 und Q134.11.

Die eigenständige Definition beschreibt die Fähigkeit. Individueller Verbrauch eines Exemplars gehört zum Zustand der jeweiligen Quelle. Q136 regelt die Parameter der Gewährung.

## Q141.3 · Spezialsinne als eigene Kompendiumseinträge

**Spezialsinn (`SenseEntry`)**

Ein eigenständig beschriebener Sinn mit dem Eintragstyp `sense`, stabiler ID und eigenen Übersetzungen. Eine Quelle gewährt ihn über `senseId` mit der für diese Quelle geltenden Reichweite.

Für MF1 ersetzt der Verweis auf den Spezialsinn die bisherige Einordnung als Fähigkeit aus Q130. Die Struktur folgt Q123–Q128. Beispielsweise ergibt `core/sense/darkvision.json` für eine editionsunabhängige Definition die ID `core:sense:darkvision`. Bei editionsspezifischen Definitionen gelten die vollständigen IDs gemäß Q125. Der Eintrag selbst legt keine feste Reichweite fest.

Die Quellen D1 (Spezies), D2 (Gegenstand) und D3 (Klassenmerkmal) verweisen im Beispiel auf denselben Spezialsinn. Sie gewähren Dunkelsicht mit 60, 120 bzw. 90 Fuß. Das Schema kennzeichnet `senseId` gemäß Q134.1 als Verweis auf den Typ `sense`. Für die Auswertung gelten Q139 und Q140.

## Q188 · Fertigkeiten als eigene Kompendiumseinträge

**Fertigkeit (`SkillEntry`)**

Eine Fertigkeit ist ein Eintrag vom Typ `skill` mit einem festen Standardattribut (`ability` gemäß Q141.2), übersetztem Namen und optionaler Beschreibung gemäß Q128.1.

Für Wahrnehmung enthält `core/skill/perception.json` folgende Quelldaten.

```json
{
  "ability": "wisdom",
  "translations": {
    "de": { "name": "Wahrnehmung" },
    "en": { "name": "Perception" }
  }
}
```

Der Builder erzeugt die ID `core:skill:perception`. Das Schema kennzeichnet `skillId` über `x-mira-reference` als Verweis auf den Typ `skill` gemäß Q134.1. Grundregeln, Hintergründe und Merkmale können so dieselbe Fertigkeit referenzieren. Der Übungsgrad gehört gemäß Q09 zur Figur. F01 umfasst die 18 Standardfertigkeiten gemäß Q10.

## Q197 · Lokale Schlüssel für Wahlen und Merkmalsgewährungen

Die konkrete Quelle legt fest, wo eine Antwort oder ein Erwerb steht. Der lokale Schlüssel ordnet ihn innerhalb dieser Quelle zu. Der Begriff `choiceKey` bezeichnet den Wert von `Choice.key`. Im JSON der Wahl heißt das Feld `key`. Die Antwort wiederholt diesen Wert nicht.

| ID | Ort | Zuordnung |
|---|---|---|
| KS1 | Kompendium | `choices` und `features` sind geordnete Listen. Jede `Choice` und jeder `FeatureGrant` hat einen stabilen `key` in `camelCase`. Wahlen und Gewährungen haben getrennte Schlüsselräume je unmittelbarem Eigentümer. |
| KS2 | Charakterdokument | `selections[choice.key]` enthält die Antwort gemäß GA1, auch bei einer Mehrfachwahl. Für eine feste Gewährung enthält `acquisitions[grant.key]` den Erwerb gemäß GA2, sofern Q157 seine Speicherung erfordert. |
| KS3 | Mechanics | Für die Auswertung können temporäre Indizes je Quelle und Liste entstehen. Die Position eines Eintrags bestimmt die Anzeigereihenfolge. Die Zuordnung bleibt beim Umsortieren erhalten. |

**Q197-G · Geltungsbereich.** Alle Gewährungen derselben unmittelbar gewährenden Definition teilen einen Schlüsselraum, auch über getrennte Listen, Stufen und Effektgruppen hinweg. Eine Gruppe oder Stufe eröffnet keinen neuen Pfad. Verschiedene Klassen, Unterklassen und eingebettete oder referenzierte Merkmale sind eigene Eigentümer. Wahlantworten sind je zugehörigem `selections` eindeutig. Ein veröffentlichter Schlüssel bleibt derselben Gewährung zugeordnet.

Konkrete Exemplare, Erwerbe und unabhängige Pfade dürfen dieselben lokalen Schlüssel verwenden. [Q225–Q226](../persistence/character-document.md) unterscheiden sie über die typisierte Quelle und den geordneten Pfad. Q227 löst `replaces` nur innerhalb desselben Eigentümers auf.

Ein durch eine Wahl erworbenes Merkmal steht genau einmal unter `selections`. Bei einem fest gewährten Merkmal mit innerer Wahl führt der Pfad über `acquisitions[grant.key].selections[choice.key]`. Eine reine Gewährung ohne individuellen Speicherbedarf bleibt trotz ihres Schlüssels abgeleitet. Zwei Gewährungen derselben `featureId` desselben Eigentümers brauchen verschiedene Schlüssel.

## Q200 · Eindeutige Klassenzugehörigkeit einer Unterklasse

Jeder `SubclassEntry` verweist über `data.classId` auf genau einen `ClassEntry`. Im Quellformat steht `classId` direkt im Objekt. Die ID der gewählten Unterklasse gehört gemäß Q199 in die Antwort der Figur. Die Klassendefinition führt keine Gegenliste der Unterklassen.

Auszug aus `core/subclass/hunter/2024.json` für M04

```json
{
  "classId": "core:class:ranger:2024"
}
```

Die Schemaannotation `x-mira-reference` kennzeichnet `classId` als Klassenzugehörigkeit mit Zieltyp `class`. Die Extraktion gemäß GT5 erzeugt die ausgehende Beziehung von der Unterklasse zur Klasse. Für die Gegenrichtung liest der BFF die passenden Beziehungen aus `compendium.entry_references` und `homebrew.entry_references`. Er berücksichtigt nur die im Regelkontext ausgewählten Quellfassungen und die dort sichtbaren Homebrew-Einträge gemäß HB11–HB13. Andere Verweise auf Klassen, etwa für Ressourcen gemäß RS2, begründen keine Zugehörigkeit.

Die Mechanics erhalten die aufgelösten fachlichen Daten. Die Zuordnung folgt dem expliziten Verweis. Die Schreibweise der ID, der Anzeigename und die Sprache spielen dabei keine Rolle.

## Q201 · Editionsübergreifende Unterklassen durch eigene Definitionen

Für eine ältere Unterklasse, die mit einer neueren Klasse verwendet werden soll, erstellt die Redaktion bei Bedarf einen eigenen `SubclassEntry` für die Zielregeledition. Jede Variante verweist gemäß Q200 auf genau eine Klasse und enthält ihre eigene Progression. Identische Merkmale können beide Varianten über dieselbe `featureId` gewähren.

| ID | Fall | Behandlung im Kompendium |
|---|---|---|
| Q201-EK6 | Ältere Unterklasse ohne Neuauflage für die Zielklasse | Die Redaktion kann eine angepasste Variante mit Verweis auf die Zielklasse bereitstellen. |
| Q201-EK7 | Für die Zielklasse liegt eine überarbeitete Fassung vor | Für die Zielklasse gilt die überarbeitete Fassung. Die ältere Definition bleibt der älteren Klasse zugeordnet. |
| Q201-EK8 | Die Zielklasse gewährt Unterklassenmerkmale auf anderen Stufen | Die Progression der Zielvariante enthält die angepassten Gewährungsstufen. |

Die Tabellenwahl für Zauberplätze folgt weiterhin Q194. Der BFF ermittelt die verfügbaren Unterklassen über die expliziten Beziehungen gemäß Q200. Fehlt die passende Definition im aktiven Regelkontext, wird keine Variante automatisch erzeugt. Die Mechanics benötigen weder eine Suche nach gleichnamigen Varianten noch eine Umrechnung von Stufen. Die Antwort gemäß Q199 verweist direkt auf die gewählte Variante.

`edition` gemäß ID3 bezeichnet die Zielregeledition der Definition. Die ursprüngliche Publikation bleibt als Quellenangabe gemäß Q129-A3 nachvollziehbar. Eine redaktionelle Anpassung für 2024 kann daher auf einer älteren Publikation beruhen. Die Fälle orientieren sich an den [Hinweisen von D&D Beyond zur Einführung der 2024er Regeln](https://www.dndbeyond.com/changelog).

## Q165 · Erlaubte Verteilungen für Attributserhöhungen

Die `Choice` enthält die wählbaren Attribute in `abilities` und die zulässigen Verteilungsmuster als Zahlenlisten in `allowedDistributions`. Das optionale Feld `maximum` enthält eine feste Zahl. Ohne dieses Feld ermitteln die Mechanics die dauerhafte Grenze je Attribut. Die spätere Prüfung in GM3 verwendet die ungekürzte Summe im Erwerbskontext gemäß [Q166–Q168](../mechanics/basic-stats.md). AV1 zeigt eine solche Definition im Kompendium gemäß Q121.

```json
{
  "key": "abilityScoreIncrease",
  "type": "abilityScoreIncrease",
  "abilities": ["dexterity", "constitution", "wisdom"],
  "allowedDistributions": [
    [2, 1],
    [1, 1, 1]
  ]
}
```

Jede positive ganze Zahl eines Musters erhöht ein anderes erlaubtes Attribut. Die Reihenfolge ist frei. Gleiche Zahlen zählen einzeln. Anders als bei den Zuordnungen aus Q164 und Q193 bezeichnet die Position einer Zahl im Muster kein Ziel. Erst die Antwort ordnet die Erhöhungen konkreten Attributen zu. Für die vollständige Antwort gemäß Q164 prüft `character-mechanics`, ob die gewählten Attribute zulässig sind, ihre Erhöhungen genau einem erlaubten Muster entsprechen und die Obergrenze eingehalten ist.

| ID | Beispiel | `allowedDistributions` |
|---|---|---|
| AV1 | Hintergrund | `[[2, 1], [1, 1, 1]]` |
| AV2 | Attributsverbesserung | `[[2], [1, 1]]` |
| AV3 | Talent mit +1 auf ein Attribut | `[[1]]` |
| AV4 | Zwei unterschiedliche Attribute erhöhen | `[[1, 1]]` |
| AV5 | Synthetisches Homebrew | `[[3, 1], [2, 2]]` |

Bei gleicher Summe aller Muster lässt sich für einen späteren Editor ein gemeinsames Punktebudget ableiten. Die Muster bleiben für die Prüfung maßgeblich. Das Charakterdokument speichert nur die gewählte Zuordnung gemäß Q164.

## Q227 · Ersetzung einer Merkmalsgewährung

Eine alternative Merkmalsgewährung kann über `replaces` den lokalen `key` einer anderen Gewährung derselben Quelle benennen. Die Angabe steht an der gewährenden Stelle im Kompendium. Die gespeicherte Wahl gemäß Q197 bestimmt, welche Alternative gilt. Die bloße Verfügbarkeit einer Alternative löst keine Ersetzung aus.

| ID | Synthetisches Klassenmerkmal | Schlüssel der Gewährung | Wirkung |
|---|---|---|---|
| Q227-FM1 | Waldläuferwissen | `rangerKnowledge` | Bonus auf Überleben |
| Q227-FM2 | Mondpfad | `moonPath` | Bonus auf Wahrnehmung |

```json
{
  "key": "moonPath",
  "featureId": "core:feature:moon-path",
  "replaces": "rangerKnowledge"
}
```

Wählt Mira Q227-FM2, entfällt Q227-FM1 aus dieser Quelle samt seinen Beiträgen. Die ersetzte Gewährung erfüllt auch keine Merkmalsvoraussetzung mehr. Gewährt eine unabhängige Quelle dasselbe Merkmal, bleibt deren Beitrag erhalten. Die Details weisen die Ersetzung mit ihrer Herkunft aus.

Die Auflösung sucht den Schlüssel im lokalen Geltungsbereich der Gewährung gemäß Q197. Die Prüfung der Definitionen verlangt dort ein eindeutiges Ziel und schließt Selbstverweise und Zyklen aus. Die Mechanics wenden die Ersetzung auf die konkrete Quelle an. Das Charakterdokument benötigt neben der gespeicherten Wahl kein zusätzliches Kennzeichen für die Ersetzung.

## Q228 · Typisierte Modifikatoren in Effektgruppen

Ein `Modifier` ist ein Effekt mit `type: "modifier"` in `EffectGroup.effects`. Die Gruppe bestimmt gemäß Q97 die Voraussetzungen. Der Modifikator beschreibt mit `target`, `operation` und `value` die Änderung an einem vorhandenen Wert. `grantFeature` und `grantSpell` gewähren dagegen ein Merkmal oder einen Zauber. `description` liefert eine Beschreibung gemäß ET4.

| ID | `target.type` | Auswahl im Ziel | Operation | Beispiel |
|---|---|---|---|---|
| MT1 | `abilityScore` | `ability` | `add`, `minimum` | MOD1 · +1 Intelligenz (EF2), MOD3 · Konstitution mindestens 19 (AM2) |
| MT2 | `abilityScoreMaximum` | `ability` | `add` | AM3 · Obergrenze für Stärke um 2 erhöhen |
| MT3 | `armorClass` | – | `add` | EF1 · +2 RK |
| MT4 | `senseRange` | `senseId` | `add` | MOD2 · +30 Fuß auf bestehende Dunkelsicht (D7) |
| MT5 | `movementSpeed` | Bewegungsart gemäß BW1–BW5 | `add` | EF4 · +5 Fuß Gehbewegung |
| MT6 | `spellDamage` | `spellId` | `add` | MOD4 · +2 Schaden für einen bestimmten Zauber |
| MT7 | `initiative` | – | `add` | IN2 · permanenter Initiativebonus |

Beim Ring der Nacht enthält die Effektgruppe den folgenden Effekt MOD2.

```json
{
  "type": "modifier",
  "target": {
    "type": "senseRange",
    "senseId": "core:sense:darkvision"
  },
  "operation": "add",
  "value": 30
}
```

Der Entwurf für weitere Ziele folgt den bereits vereinbarten Berechnungen. Diese Ziele unterstützen zunächst `add` für feste Zahlenwerte.

| ID | `target.type` | Fachliche Eingrenzung |
|---|---|---|
| MT8 | `skillCheck` | `skillId` gemäß MF2. GR09 berücksichtigt den Gesamtbonus auf Wahrnehmung genau einmal. |
| MT9 | `savingThrow` | `ability` gemäß RW4 |
| MT10 | `hitPointMaximum` | Zusätzlicher permanenter TP-Bonus gemäß Q15 |
| MT11 | `attunementCapacity` | Zusätzliche Einstimmungsplätze gemäß EP2 |
| MT12 | `attackRoll` | Angriffsbonus des betroffenen Angriffs gemäß AS4 |
| MT13 | `attackDamage` | Fester Schadensbonus des betroffenen Angriffs gemäß AS5 |

MT12 betrifft den Angriffswurf. MT13 und MT6 verändern nur die jeweils adressierte Schadenskomponente gemäß Q230. Für mehrere Komponenten sieht der technische Entwurf stabile lokale Schlüssel gemäß Q123-IM2 vor. Im Prüffall AF11 hat der Hiebschaden den Schlüssel `slashing`, der Feuerschaden `fire`. Ein Bonus auf `slashing` bleibt auch bei geänderter Reihenfolge dort. Zusätzliche Würfel gemäß AS6 bleiben eigene Schadenskomponenten. Der Modifikator für eine bestehende Reichweite gewährt weder einen Sinn noch eine neue Bewegungsart.

Für MT6 und MT13 gibt `application` gemäß Q233 an, wie oft der Bonus anfällt. Bei einer Wirkung auf mehrere Angriffe muss diese Angabe eindeutig sein. `perCast` bezieht sich auf eine Zauberanwendung. Die Werte `perAttack` und `oncePerTurn` gelten jeweils für die bezeichnete Wirkungsweise. Der technische Entwurf prüft die Kombination mit dem konkreten Ziel im Schema und bei der Auflösung der zugehörigen Gewährung.

Das TypeBox-Schema und die eigenständigen TypeScript-Fachtypen gemäß Q138 begrenzen die zulässigen Kombinationen aus Ziel, Zielauswahl, Operation und Wert. `senseId`, `skillId` und `spellId` sind typisierte Referenzen gemäß Q134.1. Die Mechanics bestimmen Reihenfolge, Kombination und Grenzen je Ziel gemäß Q52 und Q139. Freie Eigenschaftspfade und ausführbare Formeln sind ausgeschlossen.
