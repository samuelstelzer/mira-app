---
type: Specification
title: "SP03 · Identität, Grundwerte und Attribute"
description: "Die Spielerin sieht, wie sich Miras Gesamtstufe, Attribute und Grundwerte zusammensetzen. Eine Änderung der Eingaben muss sich konsistent auf alle abhängigen Werte auswirken."
status: draft
scope: ["LA1, LA2, LA7 · Identität, Grundwerte und Attribute"]
tags: [character, F01]
generated:
  by: "OpenAI Codex (GPT-6)"
  at: "2026-12-18T14:57:46.2434735+01:00"
sources:
  - id: SRC-F01
    resource: "README.md"
    title: "F01 und zugehörige Quellen"
  - id: SRC-F01-TESTS
    resource: "testing.md"
    title: "Prüfplan für F01"
  - id: SRC-PLAN
    resource: "Planungsgespräch F01, Dezember 2026"
    title: "Bestätigte Entscheidungen Q01–Q108, Q141.2, Q142–Q147, Q151–Q153, Q159, Q162, Q164, Q166–Q168, Q168.1, Q171–Q174, Q174.1, Q175–Q180, Q180.1, Q181–Q185, Q192.2, Q209 und Q213"
---

# SP03 · Identität, Grundwerte und Attribute

Die Spielerin sieht, wie sich Miras Gesamtstufe, Attribute und Grundwerte zusammensetzen. Eine Änderung der Eingaben muss sich konsistent auf alle abhängigen Werte auswirken.

[Gesamtumfang und Stories](README.md) · LA1, LA2, LA7 · F01-US01, F01-US02, F01-US06 · [Prüfplan CT01–CT03, CT21](testing.md)

## Attribut (`Ability`) gemäß [Q141.2 · N01](../compendium/entries.md#q1412--n01--attribut-ability)

Im englischen Fachmodell bezeichnet `Ability` genau eines der sechs Attribute Stärke, Geschicklichkeit, Konstitution, Intelligenz, Weisheit oder Charisma. Das Feld `abilities` in Miras W03-Beispiel enthält die Werte dieser Attribute.

## Referenz und Varianten

Die Werte aus [Miras W03-Beispiel](../../examples/mondwacht/mira.json) sind ab LA1 erwartete Ausgaben. Q106 legt die dazugehörigen Eingaben fest. Der Multiclassing-Fall, der Schild des Mondes und das Amulett sind unabhängige Varianten. Sie verändern die Referenzfigur nicht.

Für alle sechs Attribute gilt die Abrundung aus W03. Der Modifikator ist der abgerundete Quotient aus Attributwert minus 10 und 2. Die Anzeige verwendet ein explizites Vorzeichen. Bei Stärke 9 erscheint −1, bei Intelligenz 10 erscheint +0. Die [Berechnungsdetails](navigation.md) übernehmen die Beiträge aus dem Regelkern.

## Q20 · Mira als gemischte Referenzfigur

Mira Thalwind verwendet bewusst Regeldefinitionen aus 2014 und 2024. Die ersten Zuordnungen stehen in Q21.

## Q21 · B01 – Mira Thalwind

| ID | Eigenschaft | Wert | Edition |
|---|---|---|---|
| M01 | Spezies | Halbelfin | 2014 |
| M02 | Klasse | Waldläuferin | 2024 |
| M03 | Stufe | 5 | – |
| M04 | Unterklasse | Jägerin | 2024 |
| M05 | Hintergrund | Wegfinderin (Guide) | 2024 |

## Q142 · RV12 – Zusammengesetzte Charakterherkunft

**Charakterherkunft (`CharacterOrigin`)**

Die regeltechnische Herkunft einer Figur verbindet ihre Spezies und ihren Hintergrund mit den jeweils getroffenen Entscheidungen. Die persönliche Biografie bleibt gemäß PR8 unabhängig davon.

| ID | Zuordnung | Inhalt bei Mira |
|---|---|---|
| OR1 | `origin.species` (`SpeciesAssignment`) | `speciesId` verweist auf `core:species:half-elf:2014`. Die zugehörigen Entscheidungen stehen in `origin.species.selections`. |
| OR2 | `origin.background` (`BackgroundAssignment`) | `backgroundId` verweist auf `core:background:guide:2024`. Die zugehörigen Entscheidungen stehen in `origin.background.selections`. |

OR6 ordnet Miras Attributserhöhungen aus dem Hintergrund (+2 GES und +1 WE gemäß Q106) der Wegfinderin zu. Die Wahl der Attributsverbesserung auf Stufe 4 bleibt davon getrennt. Beide Antworten ordnen die Erhöhungen den gewählten Attributen direkt zu, wie in [Q164](../persistence/character-document.md) beschrieben. Q143 klärt die Abstammung (OR3), Q145 den Kreaturentyp (OR4) und Q147 die Größenkategorie (OR5).

## Q151 · RV14 – Erschaffungsregeln der Herkunft

`CharacterOrigin` enthält unter `origin.creationRules` die Zeichenfolge `"2014"` oder `"2024"`. Sie bestimmt, wie die Beiträge der Spezies und des Hintergrunds bei der Erschaffung zusammenwirken. Die referenzierten Definitionen behalten ihre jeweilige Edition gemäß Q19. Insbesondere gelten für die Klassenbeiträge zur Zauberwirkerstufe weiterhin Q41 und MC1–MC2.

Für Mira gilt `"2024"`. Bei Erschaffung nach 2024 gelten die [Regeln für ältere Spezies und Hintergründe](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character).

| ID | Fall | Auswertung unter `"2024"` |
|---|---|---|
| EC1 | Spezies von 2014 | Die Attributserhöhungen der Spezies entfallen. Andere Eigenschaften wie Dunkelsicht bleiben erhalten. |
| EC2 | Älterer Hintergrund ohne Attributserhöhungen | Die Figur erhält die nach den Erschaffungsregeln gewählten Erhöhungen von +2 und +1 auf zwei verschiedene Attribute oder je +1 auf drei verschiedene Attribute, jeweils höchstens bis 20. |
| EC3 | Hintergrund ohne Talent | Die Figur erhält ein gewähltes Herkunftstalent. Gewährt der Hintergrund bereits ein Talent, entfällt diese zusätzliche Wahl. |

F01 liest die getroffenen Entscheidungen. Die Auswertung in `character-mechanics` verändert weder die Einträge im Kompendium noch die Definitionen im Regelkontext.

Gemäß [Q153](../persistence/character-document.md) liegen ergänzende Entscheidungen aus EC2 und EC3 in `origin.selections`. Für Mira stammt die Attributswahl aus dem Hintergrund M05 und liegt daher in `origin.background.selections`.

Gemäß [Q171](../rules/README.md) können sowohl EK1 als auch EK3 mit einem Regelsatz von 2024 gelten. Die Auswahl des Regelsatzes ändert die gespeicherten Erschaffungsregeln der Figur nicht.

## Q152 · RV14 – Editionskombinationen der Herkunft

Die folgende Auswahl gilt für Miras Charakterbogen und weitere Figuren in F01. Bei Erschaffung nach 2024 greifen EC1–EC3 jeweils dann, wenn die betreffende Voraussetzung erfüllt ist.

| ID | `origin.creationRules` | Spezies | Hintergrund | In F01 unterstützt |
|---|---|---|---|---|
| EK1 | 2014 | 2014 | 2014 | Ja |
| EK2 | 2024 | 2024 | 2024 | Ja |
| EK3 | 2024 | 2014 | 2024 | Ja (Mira) |
| EK4 | 2024 | 2024 | 2014 | Ja |
| EK5 | 2024 | 2014 | 2014 | Ja |
| EK6 | 2014 | 2024 | 2014 | Nein |
| EK7 | 2014 | 2014 | 2024 | Nein |
| EK8 | 2014 | 2024 | 2024 | Nein |

Editionsunabhängige Einträge bleiben für beide Erschaffungsregeln zulässig. Die Prüfung betrifft nur die gewählte Kombination aus OR1, OR2 und `creationRules`. Das Kompendium darf beide Editionen gleichzeitig enthalten. Für andere Einträge und die Zauberplatzberechnung gemischter Klassen gelten weiterhin Q19 und Q41.

## Q143 · RV12 – Spezies und Abstammung

Eine Abstammungswahl innerhalb einer Spezies ist eine `Choice` des `SpeciesEntry`. Ihre Optionen verweisen auf eigenständige `FeatureEntry`-Definitionen. Die getroffene Wahl gehört zu `origin.species.selections` gemäß Q142. Das gewählte Merkmal kann weitere Wirkungen und Entscheidungen enthalten. Ein eigener `LineageEntry` und ein allgemeines Feld `lineageId` entfallen.

| ID | Fall | Zuordnung |
|---|---|---|
| LN1 | Elf 2024 | Die Spezies bleibt Elf. Die Wahl der elfischen Abstammung verweist etwa auf das Merkmal Waldelf. |
| LN2 | Custom Lineage | Eine eigenständig gewählte Alternative zur Spezies erhält einen eigenen `SpeciesEntry`. |
| LN3 | Dhampir | Ein nachträglicher Wechsel der Spezies ist ein eigener, später zu klärender Vorgang. |
| LN4 | Hexblood | Welche Eigenschaften bei einem Wechsel erhalten bleiben, ist Teil dieser späteren Entscheidung. |
| LN5 | Halbelfin 2014 | Miras Zuordnung M01 erfordert keine Wahl aus der Elfendefinition von 2024. |

## Q144 · RV12 – Hintergrund und Startausrüstung

Der regeltechnische Hintergrund erhält einen eigenen `BackgroundEntry` vom Typ `background`. Seine `BackgroundDefinition` kombiniert gemäß Q141.11 die benötigten Bestandteile wie `choices`, `effectGroups` und `startingEquipment`. OR2 verweist auf diesen Eintrag und hält die getroffenen Entscheidungen der Figur fest.

| ID | Beispiel Wegfinderin | Verwendung |
|---|---|---|
| BG-A | Attributserhöhungen | Die gewählten Boni fließen mit Herkunft in Q106 ein. |
| BG-B | Talent | Die Gewährung verweist über `featId` auf das Talent. |
| BG-C | Fertigkeiten | Die Figur behält die Zuordnung zum Hintergrund als Quelle. |
| BG-D | Werkzeugübung | Die Herkunft bleibt gemäß ÜB10 nachvollziehbar. |
| BG-E | Startausrüstung | Die spätere Charaktererschaffung übernimmt die Gegenstände der gewählten Option einmalig ins Inventar. |
| BG-F | Startvermögen | Die spätere Charaktererschaffung übernimmt Münzen derselben Option einmalig als Stapel gemäß VM3. |

`StartingEquipment` beschreibt die wählbaren Ausstattungspakete einschließlich möglicher Geldbeträge. Derselbe Baustein kann für Klassen verwendet werden. F01 liest den bestehenden Bestand und berechnet weder Gegenstände noch Münzen erneut aus der Startausrüstung.

## Q145 · RV13 – Kreaturentyp als eigener Kompendiumseintrag

Der Eintragstyp `creature-type` beschreibt einen Kreaturentyp mit eigener Identität, Regelbeschreibung und Übersetzungen. Die Spezies verweist über `creatureTypeId` auf den zugehörigen `CreatureTypeEntry`. Für Mira führt OR1 von `core:species:half-elf:2014` zu `core:creature-type:humanoid` (CY9). Die Figur speichert die Spezieszuordnung. Der Bogen ermittelt den Kreaturentyp daraus.

Spätere Monsterdefinitionen können dieselben Kreaturentypen referenzieren. Die automatische Prüfung von Zauberzielen im Kampf bleibt außerhalb von F01.

## Q146 · RV13 – Zusätzliche Klassifizierungen

In F01 stehen zusätzliche Klassifizierungen wie „Goblinoid“ bei Bedarf in der Regelbeschreibung. Der Kreaturentyp gemäß Q145 bleibt davon unabhängig. Sobald eine konkrete Voraussetzung oder Wirkung solche Klassifizierungen auswerten muss, sind referenzierbare `CreatureTagEntry`-Einträge vorgemerkt.

## Q147 · RV13 – Größenkategorie als geschlossener Werttyp

Die Spezies gibt eine feste Größenkategorie vor oder bietet eine Auswahl über `Choice` an. Im zweiten Fall hält OR1 die getroffene Wahl fest. Profil (PR3) und Traglast (TL1) verwenden dieselbe wirksame Größenkategorie. Miras Halbelfin (M01) hat die Kategorie `medium`. Körpergröße und Körpergewicht sind unabhängige persönliche Angaben.

`CreatureSize` besitzt sechs geordnete Werte. Die Mechanics bestimmen die Reihenfolge und berechnen die Traglast mit den Faktoren aus GR07 gemäß [Q173](../rules/README.md). Das Speziesschema prüft die zulässigen Werte. Ein eigener `SizeEntry` entfällt.

| ID | Wert | Anzeige | Standardtraglast in Pfund |
|---|---|---|---|
| SZ1 | `tiny` | Winzig | Stärke × 7,5 |
| SZ2 | `small` | Klein | Stärke × 15 |
| SZ3 | `medium` | Mittelgroß | Stärke × 15 |
| SZ4 | `large` | Groß | Stärke × 30 |
| SZ5 | `huge` | Riesig | Stärke × 60 |
| SZ6 | `gargantuan` | Gigantisch | Stärke × 120 |

Die Bezeichnungen folgen dem [deutschen SRD 5.2.1, Seite 209](https://media.dndbeyond.com/compendium-images/srd/5.2/DE_SRD_CC_v5.2.1.pdf#page=209). Die Faktoren entsprechen der Tabelle „Carrying Capacity“ im [Regelglossar 2024](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary).

## Q213 · B01 – Gesinnung als geschlossener Werttyp

**Gesinnung (`Alignment`)**

Die Gesinnung beschreibt die ethische Haltung einer Kreatur. Der gemeinsame Werttyp in `creature-mechanics` umfasst die neun Gesinnungen und den ausdrücklichen Wert `unaligned` gemäß den [Grundregeln zur Charaktererschaffung](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character#Step4ChooseanAlignment).

| ID | Feld `alignment` | Bedeutung |
|---|---|---|
| AL1 | Feld fehlt | Keine Angabe |
| AL2 | `neutral` | Neutrale Gesinnung |
| AL3 | `unaligned` | Ausdrücklich gesinnungslos |

Die übrigen acht Werte sind `lawfulGood`, `neutralGood`, `chaoticGood`, `lawfulNeutral`, `chaoticNeutral`, `lawfulEvil`, `neutralEvil` und `chaoticEvil`. CF8 und API7 verwenden denselben optionalen Wert. Bei AL1 wird kein Wert ergänzt. Ein Sprachwechsel betrifft die angezeigte Bezeichnung.

## Q05 · B01 – Multiclassing

Eine Figur hat eine oder mehrere Klassen mit jeweils eigener Stufe und gegebenenfalls eigener Unterklasse. Mira bleibt Waldläuferin der Stufe 5. Ein zusätzlicher Prüffall kombiniert Waldläufer 3 und Schurke 2.

**Gesamtstufe**

Die Gesamtstufe einer Figur ist die Summe ihrer Klassenstufen und wird im Kopf des Charakterbogens angezeigt.

## Q06 · B01 – Stufe ohne Fortschrittsanzeige

Die Gesamtstufe ergibt sich aus den Klassenstufen gemäß Q05. Erfahrungspunkte, Fortschrittstyp, Schwellenwerte und Fortschrittsanzeige entfallen im ersten Ausbau von F01.

## Q07 · B02 – Übungsbonus

**Übungsbonus**

Die Mechanics ermitteln den Übungsbonus anhand der Gesamtstufe gemäß Q05 und der Progression aus GR02 gemäß [Q173](../rules/README.md). Der Bogen zeigt ihn als eigenen Grundwert an. Ü1–Ü5 beschreiben die Standardprogression.

| ID | Gesamtstufe | Übungsbonus |
|---|---|---|
| Ü1 | 1–4 | +2 |
| Ü2 | 5–8 | +3 |
| Ü3 | 9–12 | +4 |
| Ü4 | 13–16 | +5 |
| Ü5 | 17–20 | +6 |

Waldläufer 5 und Waldläufer 3 mit Schurke 2 ergeben jeweils +3. Fertigkeiten (B05), Rettungswürfe (B04), Angriffe (B08) und Zauber (B10) verwenden diesen Wert, soweit Übung in die jeweilige Berechnung eingeht.

Die [Stufenprogression Q174–Q177](../rules/basic-stats.md) bestimmt die Grenzwerte von GR02.

## Q17 · B01/B02/B11 – Stufenhistorie als gemeinsame Datenquelle

**Stufenhistorie**

Die geordnete Folge der Charakterstufen hält je Stufe die gewählte Klasse fest. Ab Charakterstufe 2 sind `hitPointRoll` und `hitPointRollAdjustment` gemäß [Q181](../persistence/character-document.md) Pflichtfelder, auch bei einem Ausgleich von 0. Auf Charakterstufe 1 fehlen beide Felder. Der Trefferwürfel ergibt sich aus der Klasse.

Jeder Eintrag besitzt eine eigene stabile UUID gemäß [Q162](../persistence/character-document.md). Bei einer Korrektur des Wurfs oder der Reihenfolge bleibt sie beim selben Eintrag.

Klassenstufen und Gesamtstufe werden aus der Historie abgeleitet und nicht zusätzlich gespeichert. Im Prüffall mit Konstitution 14 ohne weitere Boni lautet die Reihenfolge Waldläufer (automatisch 10), Waldläufer (6), Schurke (5), Waldläufer (7), Schurke (4).

- **SH1** Gesamtstufe 5
- **SH2** Waldläufer 3, Schurke 2
- **SH3** Startklasse Waldläufer
- **SH4** Maximale Trefferwürfel nach Würfeltyp 3W10 und 2W8
- **SH5** Maximale TP 42 (32 Basis-TP + 5 × 2)

## Q15 · B02 – Maximale Trefferpunkte

Die maximalen TP werden anhand der Stufenhistorie berechnet. Manuell wird je weiterer Stufe ausschließlich der TP-Wurf erfasst. Der aktuelle Modifikator des in GR04 gewählten Attributs wird dynamisch je Stufe berücksichtigt, der ursprüngliche Ausgleich gemäß Q178 und zusätzliche permanente Boni jeweils separat. Die Beispiele verwenden die Standardregel mit Konstitution gemäß [Q182](../rules/basic-stats.md). Für die erste Charakterstufe gilt Q16.

## Q16 · B02 – Erste Charakterstufe

Auf Charakterstufe 1 verwendet Mira automatisch den Maximalwert des Trefferwürfels der Startklasse. Es wird kein TP-Wurf hinterlegt. Für Mira als Waldläuferin mit W10 und Konstitution 14 ergeben sich 10 + 2 = 12 TP. Ab Charakterstufe 2 gilt Q15 auch für die erste Stufe einer weiteren Klasse.

Für den [Mindestzuwachs Q178–Q179](../rules/basic-stats.md) zählt die dauerhafte Konstitution zum Zeitpunkt des Aufstiegs.

## Q50 · B03 – Basiswert und Boni

**Attributbasiswert**

Der Attributbasiswert ist der ursprüngliche Wert eines Attributs vor Anwendung permanenter Boni.

Für alle sechs Attribute ersetzt die Berechnung aus Basiswert und permanenten Boni mit Herkunft die in W03 eingetragenen Gesamtwerte. Aus dem Gesamtwert folgt der Modifikator gemäß W03. Die Ermittlung der Basiswerte durch Punktkauf, Standardwerte oder Würfeln bleibt P04 vorbehalten.

Bei Mira (Q106) ergeben ATW1 Basiswert 13, ATW2 Hintergrund +2 und ATW3 Attributsverbesserung auf Stufe 4 +1 zusammen ATW4 Gesamtwert 16 und ATW5 Modifikator +3.

## Q51 · B03 – Attributsmodifikationen

| ID | Modifikation | Beispiel |
|---|---|---|
| AM1 | Additiver Bonus | Geschicklichkeit +2 |
| AM2 | Mindestwert | Konstitution mindestens 19 |
| AM3 | Erhöhung der Attributsobergrenze | Maximale Stärke von 20 auf 22 erhöhen |

Aktive Modifikationen verändern den wirksamen Attributwert. Die ursprünglichen Werte bleiben erhalten. Alle abhängigen Charakterwerte werden neu berechnet. Für die Aktivierung von Ausrüstungsboni gilt Q23.

Prüffall für Mira auf Stufe 5 mit 32 Basis-TP. Das Amulett der Gesundheit ist ein Testbeispiel, keine Festlegung für Miras Inventar.

| ID | Eigenschaft | Ohne Amulett | Angelegt und eingestimmt |
|---|---|---:|---:|
| AM4 | Konstitution | 14 | 19 |
| AM5 | Modifikator | +2 | +4 |
| AM6 | Maximale TP | 42 | 52 |

## Q52 · B03 – Reihenfolge der Attributsberechnung

| ID | Schritt | Beispiel |
|---|---|---:|
| AR1 | Basiswert ermitteln | 14 |
| AR2 | Additive Boni summieren | +2 |
| AR3 | Zwischenwert berechnen | 16 |
| AR4 | Höchsten aktiven Mindestwert berücksichtigen | 19 |
| AR5 | Abschließende Obergrenze gemäß Q172 anwenden | 20 |
| AR6 | Endgültigen Attributwert bestimmen | 19 |
| AR7 | Attributmodifikator berechnen | +4 |

- **AR8** Die reguläre Attributsobergrenze von 20 stammt aus der gewählten Grundregel gemäß Q168.1.
- **AR9** Explizite Erhöhungen können diese Obergrenze verändern.
- **AR10** Ein Mindestwert senkt niemals einen bereits höheren Attributwert.
- **AR11** Bei mehreren aktiven Mindestwerten gilt der höchste. Mindestwerte werden nicht addiert.
- **AR12** Die Detailansicht zeigt sämtliche Berechnungsschritte und Quellen.

Komplexere Wechselwirkungen einzelner Sonderregeln bleiben dem späteren Regelkonzept vorbehalten.

Die [Regeln für Erwerb und Attributsobergrenzen](../rules/basic-stats.md) unterscheiden die ursprüngliche Entscheidung vom aktuell wirksamen Wert.

## Q12 · B02 und B09 – Ausrüstungsabhängige Rüstungsklasse

Die angelegte Rüstung liefert die RK-Formel. Ohne Rüstung gilt die Grundregel GR05. Ein aktiver Schildbonus und weitere Boni mit Herkunft gemäß R02 werden zur berechneten RK addiert. Besondere Formeln aus Klassenmerkmalen und komplexe Wechselwirkungen sind vorerst ausgeklammert.

Für die Erweiterung von F01 ersetzt die Berechnung den in W03 eingetragenen Gesamtwert. Mira trägt gemäß Q106 beschlagenes Leder +1 ohne Schild und behält RK 16.

| ID | Bestandteil | Wert |
|---|---|---:|
| RK1 | Beschlagenes Leder | 12 |
| RK2 | Geschicklichkeitsmodifikator | +3 |
| RK3 | Bonus der angelegten Rüstung „Beschlagenes Leder +1“ | +1 |
| RK4 | Rüstungsklasse | 16 |

[Q183–Q184](../rules/basic-stats.md) regeln die Auswertung und Auswahl der höchsten zulässigen RK.

## Q13 · B02 – Initiative

Für die Erweiterung von F01 ersetzt die Berechnung den in W03 eingetragenen Initiativebonus. G16 gilt weiterhin. Der Bogen zeigt den Gesamtbonus als „Initiative“ an. Das gewürfelte Ergebnis bleibt dem Initiative-Tracker vorbehalten.

| ID | Bestandteil | Beispiel Mira |
|---|---|---:|
| IN1 | Modifikator des Attributs aus GR06 (standardmäßig Geschicklichkeit) | +3 |
| IN2 | Summe zusätzlicher permanenter Boni mit Herkunft gemäß R02 | +0 |
| IN3 | Initiativebonus aus IN1 + IN2 | +3 |

Die automatische Auswertung von Regeltexten entfällt gemäß R06.

Die [Grundregel GR06](../rules/basic-stats.md) legt das maßgebliche Attribut fest.

## Q14 · B02 – Bewegung

- **BW1** Gehen
- **BW2** Fliegen
- **BW3** Schwimmen
- **BW4** Klettern
- **BW5** Graben
- **BW6** Jede vorhandene Bewegungsart hat einen Basiswert und gegebenenfalls zusätzliche permanente Boni mit Herkunft.
- **BW7** Nur vorhandene Bewegungsarten anzeigen.
- **BW8** In der Übersicht steht ausschließlich die Gehbewegung neben RK und Initiative. Mira behält 35 Fuß.
- **BW9** Weitere Bewegungsarten ausschließlich im Detailbereich anzeigen. Bei einer Figur mit Geh- und Flugbewegung ist Fliegen erst im Detailbereich sichtbar.
- **BW10** Die Einheit lautet auf Deutsch „Fuß“ und auf Englisch „ft“.

Situative Änderungen durch Zustände oder Zauber bleiben dem Session-Modus vorbehalten.

## Q105 · Berechnungen der bestehenden Übersicht ab LA1

LA1 verwendet bereits das vorgesehene Datenmodell, die benötigten Ausrüstungsdaten und den Regelkern. Alle bisher in W03 angezeigten Werte müssen aus den neuen Eingaben reproduzierbar sein. Dazu gehören die Gesamtstufe aus der Stufenhistorie, alle sechs Attribute mit Modifikatoren sowie W1–W4. Die bisherigen Gesamtwerte dienen ausschließlich als Abnahmekriterien. Temporäre Summenfelder, manuelle Overrides und eine parallele Übersicht entfallen.

| ID | Erwartetes Ergebnis für Mira | Berechnungsgrundlage |
|---|---|---|
| W1 | 42 maximale TP | Stufenhistorie, Trefferwürfel und Konstitutionsmodifikator |
| W2 | RK 16 | Angelegte Rüstung, zulässiger Attributanteil und permanente Boni mit Herkunft |
| W3 | Initiative +3 | Geschicklichkeitsmodifikator und permanente Boni |
| W4 | 35 Fuß Gehbewegung | 30 Fuß Basis und 5 Fuß durch die angelegten Stiefel der Mondwacht |

Die Berechnungen entstehen unabhängig vom Ausbau der jeweiligen Ansichten. Die für W4 benötigten Stiefel werden bereits in LA1 ausgewertet. LA6 ergänzt die Inventaransicht, LA7 erweitert die Ausrüstungsmechaniken.

## Q106 · Verbindliche synthetische Referenzfigur für LA1

Mira Thalwind ist gemäß Q21 Waldläuferin der Stufe 5. Der Hintergrund Wegfinderin und die Attributsverbesserung auf Stufe 4 liefern die folgenden Boni. Die Gesamtwerte sind Abnahmewerte für Q105.

| ID | Attribut | Basis | Hintergrund | Stufe 4 | Gesamt |
|---|---|---:|---:|---:|---:|
| MA1 | Stärke | 12 | 0 | 0 | 12 |
| MA2 | Geschicklichkeit | 13 | 2 | 1 | 16 |
| MA3 | Konstitution | 14 | 0 | 0 | 14 |
| MA4 | Intelligenz | 10 | 0 | 0 | 10 |
| MA5 | Weisheit | 13 | 1 | 1 | 15 |
| MA6 | Charisma | 8 | 0 | 0 | 8 |

| ID | Waldläuferstufe | TP-Grundlage | KON | Maximale TP nach Aufstieg |
|---|---:|---|---:|---:|
| ML1 | 1 | 10 automatisch, kein gespeicherter Wurf | +2 | 12 |
| ML2 | 2 | 6 | +2 | 20 |
| ML3 | 3 | 5 | +2 | 27 |
| ML4 | 4 | 7 | +2 | 36 |
| ML5 | 5 | 4 | +2 | 42 |

- **[W1](#q105--berechnungen-der-bestehenden-übersicht-ab-la1)** 32 Basis-TP und fünfmal der KON-Modifikator +2 ergeben 42 maximale TP.
- **[W2](#q105--berechnungen-der-bestehenden-übersicht-ab-la1)** Angelegtes beschlagenes Leder +1 und kein Schild ergeben 12 + 1 aus der Rüstung und +3 aus Geschicklichkeit, zusammen RK 16.
- **[W3](#q105--berechnungen-der-bestehenden-übersicht-ab-la1)** Der Geschicklichkeitsmodifikator ergibt ohne weitere Boni Initiative +3.
- **[W4](#q105--berechnungen-der-bestehenden-übersicht-ab-la1)** Die angelegten Stiefel der Mondwacht erhöhen die Gehbewegung von 30 auf 35 Fuß.

Der Schild des Mondes (B2), das Amulett der Gesundheit (Q51) und der Multiclassing-Fall aus Q17 bleiben separate Testszenarien.
