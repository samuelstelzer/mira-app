# B11 · Ressourcen, Kosten und Zauberplätze

[SP05](../character-sheet/features.md) · [Zauber](../spells/README.md) · [Prüfplan](../character-sheet/testing.md)

F01 zeigt Kapazitäten und Kosten. Der aktuelle Verbrauch und die Regeneration im Spiel gehören zu F02.

## Q42 · B11 – Weitere Ressourcen

Die maximale Kapazität einer Ressource wird über eine fest definierte Berechnungsart ermittelt. Eine frei programmierbare Formelsprache ist nicht vorgesehen.

| ID | Berechnungsart | Beispiel |
|---|---|---|
| RE1 | Festwert | 3 Anwendungen |
| RE2 | Übungsbonus | Anwendungen entsprechend dem Übungsbonus |
| RE3 | Attributmodifikator | Anwendungen entsprechend dem Weisheitsmodifikator |
| RE4 | Klassenstufe | Anwendungen entsprechend der Mönchsstufe |
| RE5 | Gesamtstufe | Anwendungen entsprechend der Charakterstufe |
| RE6 | Stufenabhängige Tabelle | Unterschiedliche Kapazitäten je Klassenstufe |
| RE7 | Einfache Formel | Fünffache Klassenstufe |

- **RE8** Name und Beschreibung.
- **RE9** Herkunft, beispielsweise Klasse, Spezies, Talent oder Gegenstand.
- **RE10** Einheit, beispielsweise Punkte, Würfel, Ladungen oder Anwendungen.
- **RE11** Regenerationsbedingung, beispielsweise kurze Rast, lange Rast oder Morgengrauen.
- **RE12** Optionaler Mindestwert der Kapazität.

F01 zeigt die maximale Kapazität und die Regenerationsbedingung. Verbrauch und tatsächliche Regeneration gehören zu F02.

## Q43 · B11 – Gemeinsam genutzte Ressourcen

**Ressource**

Eine Ressource ist ein eigenständiger Vorrat mit einer maximalen Kapazität, auf den mehrere Fähigkeiten zugreifen können.

- **GR1** Eine Ressource kann mehreren Fähigkeiten zugeordnet sein.
- **GR2** Eine Fähigkeit kann mehrere Ressourcen benötigen.
- **GR3** Die Gewährung legt pro Kostenoption fest, welche Ressourcen in welchen Mengen erforderlich sind.
- **GR4** Die Ressource erscheint nur einmal in der Ressourcenübersicht.
- **GR5** Die Detailansicht einer Fähigkeit zeigt die benötigten Ressourcen und Kosten.
- **GR6** Die Detailansicht einer Ressource zeigt die zugehörigen Fähigkeiten.

Im Prüffall teilen sich drei Fähigkeiten einen Vorrat von fünf Punkten. FK1 Schneller Schritt und FK2 Ausweichmanöver kosten je einen Punkt, FK3 Mächtiger Schlag kostet zwei Punkte.

## Q44 · B11 – Ressourcenkosten

**Kostenoption**

Eine Kostenoption beschreibt eine mögliche Aktivierung über eine konkrete Gewährung mit allen dafür gemeinsam erforderlichen Kosten.

| ID | Kostenart | Beispiel |
|---|---|---|
| KO1 | Fest | 2 Punkte |
| KO2 | Variabel | 1 bis 5 Punkte |
| KO3 | Alternativ | 1 freie Anwendung oder 1 Zauberplatz |
| KO4 | Kombiniert | 1 Anwendung und 2 Punkte |
| KO5 | Stufenabhängig | Kosten abhängig vom gewählten Zaubergrad |
| KO6 | Kostenlos | Keine Ressourcen erforderlich |

- **KO7** Eine Gewährung kann mehrere alternative Kostenoptionen für dieselbe Fähigkeit enthalten.
- **KO8** Innerhalb einer Option müssen alle angegebenen Kosten erfüllt werden.
- **KO9** Variable Kosten erhalten einen Mindest- und Höchstwert.
- **KO10** Die Auswirkungen unterschiedlicher Kosten können in der Detailansicht beschrieben werden.

Für Zauber berechnen die Mechanics gemäß [Q232](../spells/README.md) die Kosten der gewählten Vorschau getrennt je zulässiger Option. Ein freier Einsatz mit begrenzten Anwendungen fällt unter KO3, wenn alternativ ein Zauberplatz genutzt werden kann. KO6 ist einer Nutzung ganz ohne Ressourcenbedarf vorbehalten.

Komplexe Bedingungen bleiben zunächst Freitext. Die tatsächliche Abbuchung gehört zu F02.

## Q141.5 · Ressourcenkosten je Gewährung

Die Definition eines Merkmals beschreibt seine Wirkung und Aktivierungsart. Jede Gewährung legt ihre eigenen Kostenoptionen gemäß KO1–KO10 einschließlich der benötigten Ressourcen fest. Zwei Quellen dürfen auf dieselbe Definition verweisen und unterschiedliche Ressourcen oder Mengen verlangen.

| ID | Quelle | Gewährtes Merkmal | Aktivierung | Kosten |
|---|---|---|---|---|
| FG1 | Segen des Mondlichts | MF4 · Schutz des Mondes | Reaktion | 2 Mondpunkte |
| FG2 | Schild des Mondes | MF4 · Schutz des Mondes | Reaktion | 1 Schildladung |

FG1 und FG2 sind ein eigener synthetischer Prüffall. Die Schilddefinition im Prüffall B2 bleibt unverändert. Die Kosten einer Quelle gelten nur bei Nutzung über diese Quelle. F01 zeigt Herkunft, Kosten und Kapazitäten an. Die Abbuchung gehört zu F02.

## Q141.6 · Typisierte Ressourcenreferenzen

Eine Kostenposition nennt die benötigte Menge und beschreibt über eine typisierte Referenz, welcher Vorrat sie deckt. Die Mechanics bestimmen den konkreten Vorrat aus der Referenz, der gewährenden Quelle und den übergebenen Charakterdaten.

| ID | Referenz | Auflösung |
|---|---|---|
| RS1 | `source` mit `key` | Der lokale Schlüssel gilt für die konkrete Quelle der Gewährung. Zwei Schilde derselben Definition besitzen je einen eigenen Vorrat `charges`. |
| RS2 | `class` mit `classId` und `key` | Die vollständige Klassen-ID und der lokale Schlüssel bezeichnen den Klassenvorrat der Figur. Mehrere Gewährungen können denselben Vorrat nutzen. |
| RS3 | `spellSlot` mit `level` | Der Grad bestimmt den gemeinsamen Zauberplatzvorrat der Figur gemäß ZP2. Paktmagie bleibt gemäß ZP4 getrennt. |
| RS4 | `input` mit `key` | Bei einem verschachtelten Merkmal gilt die explizite Bindung des benannten Eingangs für die jeweilige Gewährung gemäß Q141.8. |

FG1 bezieht seine Mondpunkte vom Segen und FG2 seine Ladungen vom jeweiligen Schild (RS1). Gemäß GR4 erscheint jeder Vorrat einmal in der Übersicht, auch wenn mehrere Gewährungen auf ihn zugreifen.

## Q141.7 · Eingebettete Ressourcendefinitionen

Die Quelle enthält ihre Ressourcendefinitionen mit je einem stabilen, innerhalb der Quelle eindeutigen `key` gemäß Q123-IM2. Dort stehen die Bezeichnungen und Beschreibungen je Sprache, Einheit, Kapazitätsregel und Regenerationsbedingung gemäß Q42. F01 benötigt dafür keinen eigenen `ResourceEntry`.

| ID | Begriff | Beispiel |
|---|---|---|
| Q141.7-RD1 | Ressourcendefinition | Die Schilddefinition beschreibt ihre Ladungen unter `charges`. |
| Q141.7-RD2 | Ressourcenvorrat | Jedes Schildexemplar besitzt seinen eigenen Vorrat an Ladungen. |
| Q141.7-RD3 | Ressourcenreferenz | FG2 verlangt eine Ladung aus dem Vorrat des gewährenden Schilds (RS1). |

Beim Segen sind die Mondpunkte unter `moonPoints` lokal definiert. Bei RS2 liegen die Fokuspunkte unter `focusPoints` in der Klassendefinition. Die Klassen-ID legt fest, in welcher Definition der lokale Schlüssel gemäß [Q153.3](../persistence/character-document.md) aufgelöst wird. Für RS3 gelten weiterhin die Zauberplatzregeln aus Q40.

## Q141.8 · Explizite Ressourcenbindung bei verschachtelten Merkmalen

Ein wiederverwendbares Merkmal deklariert benötigte Ressourcen unter `resourceInputs` mit einem lokalen Schlüssel. Die Quelle ordnet jedem Eingang beim Gewähren des Merkmals über `resourceBindings` eine Ressourcenreferenz zu. Ein Eingang erzeugt keinen weiteren Vorrat. Die Kosten der untergeordneten Gewährungen verwenden RS4. Ihre Mengen bleiben gemäß Q141.5 an diesen Gewährungen.

Im eigenen Prüffall „Mondmagie“ heißt der Eingang `energy`. Die Gewährung von MF3 kostet zwei Einheiten, die von MF4 eine Einheit. Die Bindung bestimmt, aus welchem Vorrat diese Einheiten stammen.

| ID | Quelle der Mondmagie | Bindung von `energy` | MF3 · Mondlicht beschwören | MF4 · Schutz des Mondes |
|---|---|---|---|---|
| RB1 | Schild | RS1 auf `charges` des Exemplars | 2 Schildladungen | 1 Schildladung |
| RB2 | Segen | RS1 auf `moonPoints` des Segens | 2 Mondpunkte | 1 Mondpunkt |

Die direkte Gewährung FG1 und die verschachtelte Gewährung RB2 sind getrennte Beispiele mit verschiedenen Kosten für MF4. Die Auflösung folgt der angegebenen Bindung. Sie durchsucht keine übergeordneten Quellen nach gleichnamigen Schlüsseln.

## Q40 · B11 – Automatische Berechnung der Zauberplätze

Die maximalen Zauberplätze ergeben sich aus Klassen, Unterklassen, Stufen und Editionsvarianten.

- **ZP1** Zauberplatztabellen in den lokalen Regeldefinitionen hinterlegen.
- **ZP2** Gemeinsame Zauberplätze bei Multiclassing automatisch berechnen.
- **ZP3** Editionsabhängige Berechnungsregeln berücksichtigen.
- **ZP4** Paktmagie des Hexenmeisters als separate Ressource führen.
- **ZP5** Zusätzliche Anwendungen aus Gegenständen und Merkmalen separat führen.
- **ZP6** Ausschließlich maximale Kapazitäten darstellen.

## Q41 · B11 – Multiclassing mit gemischten Editionen

Bei gemischten Editionen liefert jede Klasse ihren Beitrag zur gemeinsamen Zauberwirkerstufe gemäß ihrer eigenen Editionsvariante. Die Beiträge werden addiert. Die Summe bestimmt die Zeile der Multiclassing-Tabelle. Es gibt keine zusätzliche Editionswahl für die Figur.

| ID | Klassen | Beitrag Waldläufer + Magier | Plätze Grad 1 | Plätze Grad 2 |
|---|---|---|---:|---:|
| MC1 | Waldläufer 3 (2014), Magier 1 (2024) | 1 + 1 = 2 | 3 | 0 |
| MC2 | Waldläufer 3 (2024), Magier 1 (2024) | 2 + 1 = 3 | 4 | 2 |

Die [Zauberplatzregeln Q191–Q196](../mechanics/spellcasting.md) bestimmen die Tabelle, die Beiträge jeder Klasse und die Kapazität je Grad. Die Vorschau verändert keinen Vorrat.
