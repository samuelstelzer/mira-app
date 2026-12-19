# Zauberplätze, Klassenprogression und Verfügbarkeit

[Grundregeln](README.md) · [Merkmale](../character-sheet/features.md) · [Ressourcen](../resources/README.md) · [Prüffälle](testing.md)

## Q33-V · Verfügbarkeit je Gewährung

[Q222 und Q232](../spells/README.md) sowie [Q32–Q33](../character-sheet/combat.md) verwenden dieselbe Berechnung. Eine konkrete Gewährung ist verfügbar, wenn alle drei Bedingungen erfüllt sind.

- **ZV-A** Die Quelle ist aktiv. Maßgeblich sind die Voraussetzungen dieser Gewährung einschließlich Ausrüstung und Einstimmung.
- **ZV-B** Der Vorbereitungsstatus erlaubt den Einsatz gemäß ZV1–ZV6.
- **ZV-C** Für mindestens einen über die Quelle erlaubten Grad gibt es mindestens eine [Kostenoption](../resources/README.md), für die alle Kapazitäten ausreichen. Für einen Zaubertrick gilt sein eigener Einsatz ohne erforderlichen Platz. Zusätzliche explizite Kosten gelten weiter.

| ID | Zauberstatus | Vorbereitung erfüllt |
|---|---|---|
| ZV1 | Bekannter Zaubertrick | Ja |
| ZV2 | Vorbereiteter Zauber | Ja |
| ZV3 | Dauerhaft vorbereiteter Zauber | Ja |
| ZV4 | Bekannter Zauber ohne Vorbereitungspflicht | Ja |
| ZV5 | Bekannter, aber nicht vorbereiteter Zauber mit Vorbereitungspflicht | Nein |
| ZV6 | Nicht vorbereiteter Favorit mit Vorbereitungspflicht | Nein, die Markierung bleibt erhalten |

Pro Option die Kosten zuerst an konkrete Vorräte binden. Mengen für denselben Vorrat addieren und jede Summe mit dessen maximaler Kapazität vergleichen. Bei variablen Kosten genügt eine zulässige Belegung. Alle Bestandteile einer Option müssen zusammen erfüllbar sein. Zwischen Optionen genügt eine einzige. KO6 ist kostenlos. Ein freier Einsatz mit begrenzten Anwendungen braucht Kapazität im eigenen Vorrat. F01 berücksichtigt keinen aktuellen Verbrauch und bucht nichts ab.

Die Vorschau erklärt den gewählten Grad separat. Ein dort unzulässiger oder zu teurer Grad schließt einen anderen nutzbaren Grad nicht aus. Ein Favorit übergeht keine der Bedingungen.

Q40 und Q41 unterscheiden klasseneigene und gemeinsame Zauberplätze. Die folgenden Regeln legen fest, welche Tabelle gilt und wie die einzelnen Klassen zur gemeinsamen Zauberwirkerstufe beitragen.

## Q191 · GR11 – Gemeinsame Zauberplätze bei Multiclassing

Der aktive Regelsatz wählt über `data.rules.multiclassSpellSlots` die gemeinsame Zauberplatztabelle. Der Standardeintrag `core:rule:multiclass-spell-slots` stammt aus `core/rule/multiclass-spell-slots.json` und verwendet `mechanic: "multiclassSpellSlots"`.

| ID | Zuständigkeit | Aufgabe |
|---|---|---|
| MC3 | `ClassEntry` oder `SubclassEntry` | Bestimmt für die jeweilige Editionsvariante den Beitrag zur gemeinsamen Zauberwirkerstufe. |
| MC4 | `RuleEntry` für GR11 | Ordnet der gemeinsamen Zauberwirkerstufe die maximalen Zauberplätze je Grad zu. |
| MC5 | `character-mechanics` | Ermittelt die Beiträge, addiert sie und wertet die gemeinsame Tabelle für die Summe aus. |

Ein Austausch von GR11 ändert ausschließlich die Zuordnung aus MC4. Die klassenabhängigen Beiträge aus MC3 bleiben gleich. Paktmagie und zusätzliche Anwendungen bleiben gemäß ZP4 und ZP5 getrennt. Voraussetzungen und zusätzliche Übungen beim Klassenwechsel liegen außerhalb von GR11.

## Q192 · MC3 – Anteil und Rundung je Klasse

Die gewährende Klasse oder Unterklasse definiert für MC3 einen positiven ganzzahligen `divisor` und `rounding` mit den Werten `"up"` oder `"down"`. Für jede beteiligte Klasse teilt `character-mechanics` die Klassenstufe durch den Divisor und rundet den Quotienten gemäß der Definition auf oder ab. MC5 addiert die bereits gerundeten Beiträge.

| ID | Beispiel | `divisor` | `rounding` | Beitrag bei Klassenstufe 5 |
|---|---|---:|---|---:|
| MC6 | Magier | 1 | `"down"` | 5 |
| MC7 | Waldläufer 2014 | 2 | `"down"` | 2 |
| MC8 | Waldläufer 2024 | 2 | `"up"` | 3 |
| MC9 | Synthetische Unterklasse mit Drittelanteil | 3 | `"down"` | 1 |

## Q192.1 · MC3 – Beitrag zur gemeinsamen Zauberwirkerstufe

Das Feld `parameters.casterLevelContribution` im `FeatureGrant` für Zauberwirken gemäß Q195 beschreibt den Beitrag der Klasse oder Unterklasse. Auszug aus den Parametern für MC8 (Waldläufer 2024)

```json
{
  "casterLevelContribution": {
    "divisor": 2,
    "rounding": "up"
  }
}
```

Der Eingabetyp in `character-mechanics` heißt `CasterLevelContributionParameters`. Die Funktion `calculateCasterLevelContribution(classLevel, parameters)` berechnet daraus den ganzzahligen Beitrag. Für MC8 auf Klassenstufe 3 ergibt sie 2. Zusammen mit dem Beitrag 1 des Magiers ergibt sich für MC2 die gemeinsame Zauberwirkerstufe 3.

## Q193 · MC4 – Zauberplatzkapazitäten nach Grad

GR11 verwendet eine `LevelProgression<Partial<Record<SpellSlotLevel, number>>>`. Für `levelFrom` zählt die gemeinsame Zauberwirkerstufe aus MC5. In `value` bezeichnet jeder Schlüssel den Zauberplatzgrad gemäß RS3 und die zugeordnete Zahl die maximale Anzahl der Plätze dieses Grades.

Auszug aus `core/rule/multiclass-spell-slots.json` für die ersten fünf Zauberwirkerstufen

```json
{
  "mechanic": "multiclassSpellSlots",
  "progression": [
    { "levelFrom": 1, "value": { "1": 2 } },
    { "levelFrom": 2, "value": { "1": 3 } },
    { "levelFrom": 3, "value": { "1": 4, "2": 2 } },
    { "levelFrom": 4, "value": { "1": 4, "2": 3 } },
    { "levelFrom": 5, "value": { "1": 4, "2": 3, "3": 2 } }
  ]
}
```

Die Mechanics wählen gemäß Q175 die Zeile mit der höchsten erreichten Stufengrenze. Jede Zeile enthält die vollständige Zuordnung für diese Grenze. Für einen fehlenden Grad gewährt die Zeile keine Plätze. Der Zugriff erfolgt direkt über den Grad. Für MC1 ergibt sich damit auf Grad 2 eine Kapazität von 0, für MC2 eine Kapazität von 2.

## Q194 · Klasseneigene Zauberplatztabellen und Tabellenwahl

Die gewährende Klasse oder Unterklasse hinterlegt ihre eigene Progression im `FeatureGrant` unter `parameters.spellSlots` gemäß Q195. Sie verwendet dasselbe Teilschema wie `progression` in GR11 gemäß Q193. Die Klassentabelle wird mit der Klassenstufe ausgewertet. Für GR11 zählt die gemeinsame Zauberwirkerstufe. Die Werte der beiden Tabellen können sich unabhängig voneinander ändern.

Beispiel für die Gewährung von Zauberwirken mit gekürzter Zauberplatztabelle

```json
{
  "key": "spellcasting",
  "featureId": "core:feature:spellcasting:2024",
  "parameters": {
    "ability": "wisdom",
    "spellSlots": [
      { "levelFrom": 1, "value": { "1": 2 } },
      { "levelFrom": 2, "value": { "1": 2 } },
      { "levelFrom": 3, "value": { "1": 3 } }
    ],
    "casterLevelContribution": {
      "divisor": 2,
      "rounding": "up"
    }
  }
}
```

Entscheidend ist die Anzahl der Klassen, die auf ihrer aktuellen Stufe das Merkmal Zauberwirken gewähren. Eine Unterklasse zählt dabei zu ihrer Klasse. Bei genau einer solchen Klasse gilt deren eigene Tabelle. Ab zwei solchen Klassen verwenden die Mechanics für den gemeinsamen Vorrat ausschließlich GR11 gemäß Q191. Paktmagie und zusätzliche Anwendungen bleiben gemäß ZP4 und ZP5 separat. Die Tabellenwahl folgt den [Grundregeln 2024 zum Multiclassing](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character#Multiclassing). Für gemischte Editionen gilt ergänzend Q41.

| ID | Klassen | Tabelle für reguläre Zauberplätze |
|---|---|---|
| MC10 | Waldläufer 5 | Waldläufer, Klassenstufe 5 |
| MC11 | Waldläufer 3 und Schurke 2 ohne Zauberwirken | Waldläufer, Klassenstufe 3 |
| MC12 | Waldläufer 3 und Magier 2 | GR11, gemeinsame Zauberwirkerstufe gemäß Q41 |
| MC13 | Magier 3 und Hexenmeister 2 mit Paktmagie | Magier, Klassenstufe 3. Paktmagie bleibt separat. |

## Q195 · Zauberwirken als gewährtes Merkmal

Eine Klasse oder Unterklasse gewährt Zauberwirken über einen `FeatureGrant` gemäß Q136. Der referenzierte `FeatureEntry` bestimmt mit `mechanic: "spellcasting"` das Parameterschema gemäß Q137. Die Gewährung enthält unter `parameters` das Zauberattribut `ability`, die klasseneigene Progression `spellSlots` und die Berechnungsparameter `casterLevelContribution`. Das Beispiel aus Q194 zeigt diese Struktur. Ein zusätzliches Feld `spellcasting` am Klassen- oder Unterklasseneintrag entfällt.

Die Gewährung bestimmt gemäß LP6, ab welcher Klassenstufe die Klasse für die Tabellenwahl zählt. Bei einer Gewährung durch eine Unterklasse bleibt diese als Quelle sichtbar. Für MC3 und MC4 zählt die zugehörige Klasse einmal mit ihrer Klassenstufe. Ein einzelner Zauber aus einem Talent oder Gegenstand begründet keine weitere zauberwirkende Klasse.

## Q196 · Klassenprogression nach Klassenstufe

Ein `ClassEntry` gruppiert die Gewährungen in `progression` nach der Klassenstufe `level`. Die Liste `features` des jeweiligen Stufeneintrags enthält die dort neu gewährten Merkmale als `FeatureGrant` gemäß Q136. Für die Gewährung von Zauberwirken aus Q195 steht der vollständige `FeatureGrant` bei der Stufe, auf der die Klasse das Merkmal erhält.

| ID | Beispiel | Auswertung |
|---|---|---|
| LP7a | Zauberplatztabelle unter `parameters.spellSlots` | `levelFrom` bezeichnet den Beginn eines Gültigkeitsbereichs. Die höchste erreichte Grenze liefert die gesamte Zeile gemäß Q193. |
| LP7b | Klassenmerkmale unter `progression` | `level` bezeichnet die Stufe der Gewährung. Die Mechanics berücksichtigen alle bis zur erreichten Klassenstufe gewährten und weiterhin gültigen Merkmale. |

Bei einem Aufstieg von Klassenstufe 1 auf 2 kommen die Gewährungen von Stufe 2 hinzu. Die Gewährungen von Stufe 1 bleiben ihrer ursprünglichen Stufe zugeordnet. Die Ermittlung der Klassenstufe und der Bezug zur konkreten Charakterstufe folgen Q162. Für die Speicherung von Entscheidungen und individuellen Erwerben gelten Q157–Q160.
