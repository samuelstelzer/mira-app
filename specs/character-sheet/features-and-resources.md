---
type: Specification
title: "SP05 · Merkmale, Fähigkeiten und Ressourcen"
description: "Die Spielerin erkennt, welche Fähigkeiten ein Merkmal gewährt, welche Kosten sie haben und welche Kapazitäten sie gemeinsam nutzen."
status: draft
scope: ["LA5, LA8 · Merkmale, Fähigkeiten und Ressourcen"]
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
    title: "Bestätigte Entscheidungen Q01–Q108, Q130, Q136, Q141.3, Q141.5–Q141.11, Q153.3, Q191–Q192, Q192.1, Q193–Q197, Q202–Q203, Q227, Q229 und Q232"
---

# SP05 · Merkmale, Fähigkeiten und Ressourcen

Die Spielerin erkennt, welche Fähigkeiten ein Merkmal gewährt, welche Kosten sie haben und welche Kapazitäten sie gemeinsam nutzen.

[Gesamtumfang und Stories](README.md) · LA5, LA8 · F01-US04, F01-US07 · [Prüfplan CT06, CT09](testing.md)

## Darstellung

NAV6 bündelt die Herkunft und passiven Wirkungen. NAV3 macht aktive Fähigkeiten und Ressourcen zugänglich. NAV4 verwendet dieselben Zauberplatzkapazitäten. Eine Kostenoption beschreibt eine mögliche Nutzung. Die Auswahl einer Vorschau löst keine Abbuchung aus. Die [Zaubervorschau](spells.md) ist unabhängig von einem laufenden Spielstand.

## Q45 · B07 – Merkmale und Talente

NAV6 zeigt Talente (ME5) gemeinsam mit Merkmalen an. Im Kompendium verwenden Talente den Typ `feat` und Merkmale den Typ `feature`. Beide nutzen gemeinsame fachliche Bestandteile gemäß [Q141.10–Q141.11](../compendium/entries.md). Gewährt ein Talent unmittelbar eine Wirkung, bleibt das Talent als Quelle erkennbar.

| ID | Kategorie | Beispiel |
|---|---|---|
| ME1 | Speziesmerkmale | Dunkelsicht |
| ME2 | Klassenmerkmale | Kampfstil |
| ME3 | Unterklassenmerkmale | Fähigkeiten der Jägerin |
| ME4 | Hintergrundmerkmale | Besondere Kenntnisse |
| ME5 | Talente | Wachsam |
| ME6 | Gegenstandsmerkmale | Magische Eigenschaften |
| ME7 | Individuelle Merkmale | Segen, Flüche, eigene Fähigkeiten |

Für alle sieben Kategorien gelten die folgenden Angaben.

- **ME8** Name, Kurzbeschreibung und vollständige Beschreibung.
- **ME9** Herkunft, Edition und Regelreferenz mit Publikation und sprachabhängiger Fundstelle gemäß Q202–Q203.
- **ME10** Stufe, auf der das Merkmal erworben wurde.
- **ME11** Passive Wirkungen und aktive Fähigkeiten können im selben Merkmal vorkommen. Die Aktivierungsart wird je Fähigkeit festgelegt (Q46).
- **ME12** Verknüpfte Boni, Kenntnisse und zusätzliche Bewegungsarten.
- **ME13** Verknüpfte Angriffe, Zauber und Ressourcen.
- **ME14** Getroffene Auswahlentscheidungen, beispielsweise die gewählte Variante eines Kampfstils.

Die Zuordnungen werden explizit hinterlegt. Eine automatische Auswertung beliebiger Regeltexte bleibt gemäß R06 ausgeschlossen.

Bei einer gewählten Ersetzung gemäß [Q227](../compendium/entries.md) zeigen die Merkmalsdetails, welche Gewährung aus welcher Quelle ersetzt wurde. Im Prüffall Q227-FM2 ist der Bonus auf Wahrnehmung wirksam. Der Überlebensbonus aus Q227-FM1 entfällt für diese Quelle.

## Q229 · Schutzwirkungen, Vorteil und Nachteil

F01 erfasst Schutzwirkungen, Vorteile und Nachteile als eigenständige Effekte in den Gruppen aus Q97. Die folgenden synthetischen Fälle bestimmen den Umfang der lesenden Darstellung.

| ID | Wirkung | Bedingung oder Eingrenzung |
|---|---|---|
| RI1 | Resistenz gegen Feuerschaden | Immer |
| RI2 | Immunität gegen Giftschaden | Immer |
| RI3 | Verwundbarkeit gegenüber Kälteschaden | Immer |
| RI4 | Immunität gegen magischen Schlaf | Nur magisch verursachter Schlaf |
| RI5 | Vorteil auf Rettungswürfe | Gegen Bezauberung |
| RI6 | Nachteil auf Heimlichkeit | Die betreffende Rüstung ist angelegt |
| RI7 | Vorteil auf Wahrnehmung | Nur bei Proben über den Geruchssinn |

- **RI8** NAV6 fasst Resistenzen, Immunitäten und Verwundbarkeiten mit ihrer jeweiligen Herkunft zusammen. Eine Einschränkung wie „magisch“ bleibt schon in der Bezeichnung erkennbar.
- **RI9** NAV2 zeigt Vorteile und Nachteile bei den betroffenen Rettungswürfen und Fertigkeitsproben, NAV3 bei den betroffenen Angriffen. Betrifft eine Wirkung mehrere Rettungswürfe unabhängig vom Attribut, ist sie beim gemeinsamen Abschnitt sichtbar.
- **RI10** Situative Wirkungen nennen die Bedingung und die Quelle. Bei RI7 bleibt der Hinweis auf den Geruchssinn erhalten. Der normale Fertigkeitsbonus und der darauf beruhende passive Wert bleiben unverändert.
- **RI11** Die Mechanics prüfen bekannte Voraussetzungen. Bei RI6 erscheint der Nachteil nur bei angelegter Rüstung als aktiv. Die Details erklären die Voraussetzung auch beim abgelegten Gegenstand gemäß BR5.
- **RI12** Die Prüfung der konkreten Spielsituation, das Auflösen eines Wurfs und die Verarbeitung eingehenden Schadens bleiben außerhalb von F01.

Eine aktive Quelle kann einen situativen Hinweis liefern. Bei RI5 kennt der Charakterbogen die gewährende Quelle. Ob der aktuelle Rettungswurf eine Bezauberung betrifft, entscheidet die Spielgruppe.

## Q46 · B07 – Merkmale mit mehreren Fähigkeiten

**Merkmal**

Ein Merkmal beschreibt eine eigene Wirkung, gewährt weitere Merkmale oder kombiniert beides.

**Fähigkeit**

Die Spielansicht bezeichnet eine nutzbare Handlung oder passive Wirkung als Fähigkeit. Die Aktivierungsart gehört zum Merkmal und die Kosten gehören zur jeweiligen Gewährung.

- **MF5** Ein Merkmal kann weitere Merkmale und Wirkungen unter einer gemeinsamen Herkunft bündeln.
- **MF6** Jede Fähigkeit besitzt eine eigene Aktivierungsart.
- **MF7** Passive Wirkungen können unmittelbar mit berechneten Charakterwerten verknüpft sein.
- **MF8** Jede Gewährung einer aktiven Fähigkeit kann eigene Kostenoptionen und zugehörige Ressourcen festlegen (Q141.5).
- **MF9** Das Merkmal bleibt die gemeinsame Herkunft aller durch dieses Merkmal gewährten Fähigkeiten.

Synthetischer Prüffall „Segen des Mondlichts“ mit MF1 Dunkelsicht 60 Fuß (passiv), MF2 +1 auf Wahrnehmung (passiv), MF3 Mondlicht beschwören (Aktion) und MF4 Schutz des Mondes (Reaktion).

Gemäß Q141.3 verweist MF1 auf den Spezialsinn Dunkelsicht. MF2 bleibt als einfacher Modifikator im Merkmal eingebettet. MF3 und MF4 sind eigenständige Merkmale gemäß Q130 und Q141.9. Alle vier Beiträge lassen sich auf den Segen zurückführen.

Der Segen gewährt MF1 über die [Referenz `senseId` gemäß Q141.3](../compendium/entries.md). Die Reichweite von 60 Fuß gehört zu dieser Gewährung. Ein Gegenstand kann denselben Eintrag mit einer anderen Reichweite verwenden.

## Q47 · B07 – Aktivierungsarten

| ID | Aktivierungsart | Beispiel |
|---|---|---|
| AK1 | Passiv | Permanente Dunkelsicht |
| AK2 | Aktion | Eine Fähigkeit bewusst einsetzen |
| AK3 | Bonusaktion | Zusätzliche Fähigkeit im eigenen Zug |
| AK4 | Reaktion | Auf einen eingehenden Angriff reagieren |
| AK5 | Ohne Aktion | Eine zusätzliche Wirkung bei einem Treffer auslösen |
| AK6 | Teil einer Aktion | Einen einzelnen Angriff durch eine Fähigkeit ersetzen |
| AK7 | Zeitaufwand | Eine Minute zur Aktivierung |
| AK8 | Automatischer Auslöser | Eine Wirkung tritt bei erfüllter Bedingung ein |

- **AK9** Auslösebedingung als Beschreibung.
- **AK10** Wirkungsdauer einschließlich optionaler Konzentration.
- **AK11** Reichweite und Wirkungsbereich.
- **AK12** Einschränkungen, beispielsweise einmal pro Zug.

F01 zeigt die Angaben lesend an. Die automatische Prüfung von Auslösebedingungen und Aktionsökonomie bleibt dem späteren Regelkonzept vorbehalten.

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

Für Zauber berechnen die Mechanics gemäß [Q232](spells.md) die Kosten der gewählten Vorschau getrennt je zulässiger Option. Ein freier Einsatz mit begrenzten Anwendungen fällt unter KO3, wenn alternativ ein Zauberplatz genutzt werden kann. KO6 ist einer Nutzung ganz ohne Ressourcenbedarf vorbehalten.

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

Die [Zauberplatzregeln Q191–Q196](../rules/spellcasting.md) bestimmen die Tabelle, die Beiträge jeder Klasse und die Kapazität je Grad. Die Vorschau verändert keinen Vorrat.
