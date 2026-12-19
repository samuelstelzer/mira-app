---
type: Specification
title: "SP08 · Kampfansicht und Angriffe"
description: "Im Kampf findet die Spielerin verfügbare Angriffe, ihre Reichweite, Angriffs- und Schadenswerte und die jeweils zugrunde liegenden Entscheidungen."
status: draft
scope: ["LA9 · Kampfansicht und Angriffe"]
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
    title: "Bestätigte Entscheidungen Q01–Q108, Q222–Q223, Q229–Q231 und Q233"
---

# SP08 · Kampfansicht und Angriffe

Im Kampf findet die Spielerin verfügbare Angriffe, ihre Reichweite, Angriffs- und Schadenswerte und die jeweils zugrunde liegenden Entscheidungen.

[Gesamtumfang und Stories](README.md) · LA9 · F01-US08 · [Prüfplan CT11](testing.md)

## Zusammenspiel der Quellen

Die Kampfansicht kombiniert [Ausrüstung](inventory.md), [Zauber](spells.md) sowie [aktive Fähigkeiten und Ressourcen](features-and-resources.md). Für denselben Zauber können unterschiedliche Quellen unterschiedliche Werte liefern. Die Herkunft bleibt in den Details erhalten. Das Auslösen von Angriffen, Würfeln und Verbrauch gehört nicht zum Leseumfang.

## Q31 · B08 – Kombinierte Angriffsliste

Die Angriffsliste setzt sich aus angelegten Waffen und weiteren definierten Angriffsquellen zusammen.

| ID | Angriffsart | Quelle |
|---|---|---|
| AN1 | Waffenangriff | Angelegte Waffe |
| AN2 | Waffenloser Angriff | Grundfähigkeit des Charakters |
| AN3 | Natürlicher Angriff | Speziesmerkmal, beispielsweise Klauen |
| AN4 | Besonderer Angriff | Klassenmerkmal oder Talent |
| AN5 | Zauberangriff | Zauberdefinition |
| AN6 | Eigener Angriff | Individuelle Definition (Homebrew) |

## Q32 · B08/B10 – Zauber in der Angriffsliste

Verfügbare Zauber mit Angriffswurf erscheinen automatisch in der Angriffsliste. Weitere Zauber können über eine persönliche Favoritenmarkierung für den jeweiligen Zauber aus einer konkreten Quelle gemäß [Q223](spells.md) hinzukommen. F01 liest die hinterlegte Markierung. Änderungen folgen mit der Bearbeitung. Die vollständigen Zauberdetails bleiben in B10 verfügbar.

## Q33 · B08/B10 – Verfügbarkeit von Zaubern

B08 prüft jede Zauberquelle einzeln. Eine inaktive Gegenstandsquelle gemäß [Q222](spells.md) entfällt auch bei einem Angriffswurf oder einer Favoritenmarkierung. Für eine aktive Quelle muss der Zauber gemäß Q32 einen Angriffswurf haben oder als Favorit markiert sein. Zusätzlich gilt die folgende Verfügbarkeitsprüfung.

| ID | Zauberstatus | Verfügbar für B08 |
|---|---|---|
| ZV1 | Bekannter Zaubertrick | Ja |
| ZV2 | Vorbereiteter Zauber | Ja |
| ZV3 | Dauerhaft vorbereiteter Zauber | Ja |
| ZV4 | Bekannter Zauber ohne Vorbereitungspflicht | Ja |
| ZV5 | Bekannter, aber nicht vorbereiteter Zauber mit Vorbereitungspflicht | Nein |
| ZV6 | Nicht vorbereiteter Favorit mit Vorbereitungspflicht | Nein, die Markierung bleibt erhalten |

Verbrauchte Zauberplätze beeinflussen die lesende Angriffsliste nicht. Ihr Verbrauch gehört zum Session-Modus.

## Q48 · B08 – Attributwahl bei Waffenangriffen

Die Angriffsdefinition bestimmt die zulässigen Attribute. Die Übersicht verwendet automatisch das günstigere zulässige Attribut. Die Detailansicht zeigt beide Varianten. Bei Finesse gilt innerhalb jeder Variante dasselbe Attribut für Angriff und Schaden.

Prüffall für Mira mit Übung in einer Finesse-Waffe, Übungsbonus +3 und ohne weitere Boni. WA2 erscheint in der Übersicht.

| ID | Attribut | Angriffsbonus | Schadensbonus |
|---|---|---:|---:|
| WA1 | Stärke 12 | +4 | +1 |
| WA2 | Geschicklichkeit 16 | +6 | +3 |

## Q49 · B08 – Berechnung von Angriff und Schaden

| ID | Bestandteil | Angriff | Schaden |
|---|---|---|---|
| AS1 | Attributmodifikator | Gemäß Angriff und Quelle | Nur bei der vorgesehenen Schadenskomponente gemäß Q230 |
| AS2 | Übungsbonus bei vorhandener Übung | Einmal, sofern vorgesehen und noch nicht enthalten | Nein |
| AS3 | Grundschadenswürfel | Nein | Ja |
| AS4 | Zusätzlicher Angriffsbonus | Ja | Nein |
| AS5 | Zusätzlicher Schadensbonus | Nein | Ja |
| AS6 | Zusätzliche Schadenswürfel | Nein | Ja |

- **AS7** Mehrere Schadensarten innerhalb eines Angriffs unterstützen.
- **AS8** Jede Schadenskomponente mit ihrer Herkunft ausweisen.
- **AS9** Permanente Boni automatisch einrechnen.
- **AS10** Situative Boni separat mit ihrer Bedingung anzeigen.
- **AS12** Vorteil und Nachteil gemäß [RI9–RI12](features-and-resources.md) direkt am betroffenen Angriff mit Quelle und möglicher Einschränkung anzeigen. Der Angriffsbonus bleibt unverändert.
- **AS11** Würfelformeln darstellen, ohne tatsächlich zu würfeln.

## Q230 · Getrennte Berechnung von Angriff und Schaden

Die Angriffsdefinition beschreibt, ob die Auswertung einen Angriffswurf oder einen Rettungswurf-SG benötigt. Die Mechanics ermitteln den Angriffswert und jede Schadenskomponente getrennt. Nur eine Komponente mit ausdrücklichem Attributsbeitrag übernimmt den zugehörigen Modifikator. Der Angriffswert einer Zauberquelle gemäß Q35 enthält seine Beiträge bereits.

| ID | Prüffall | Angriff oder SG | Schaden |
|---|---|---|---|
| Q230-AF6 | Langschwert, einhändig | ST-Modifikator und ggf. Übungsbonus | 1W8 + ST-Modifikator |
| AF7 | Rapier | ST- oder GES-Modifikator gemäß Q48 und ggf. Übungsbonus | 1W8 + derselbe Attributmodifikator |
| AF8 | Zauberangriff | Zauberangriffsbonus der Quelle | 2W10 |
| AF9 | Feuerball | Rettungswurf-SG der Quelle | 8W6 im Beispielgrad |
| AF10 | Eldritch Blast, Charakterstufe 5 | Zwei getrennte Angriffswürfe | Je 1W10 |
| AF11 | Synthetisches magisches Langschwert, einhändig | Wie Q230-AF6 mit +1 auf den Angriff | 1W8 + ST-Modifikator + 1 Hiebschaden und 1W6 Feuerschaden |

Bei AF11 zählt MT12 einmal zum Angriffswurf. MT13 erhöht ausschließlich den Hiebschaden. Die zusätzliche Feuerkomponente übernimmt weder den ST-Modifikator noch den magischen Bonus. Der Übungsbonus fließt höchstens einmal in den Angriff und nie über AS2 in den Schaden ein.

Für AF10 zeigt die Übersicht „2 Angriffe, je 1W10“. Die Anzahl getrennter Angriffe je Zauberanwendung bleibt unabhängig von der Anzahl möglicher Waffenangriffe einer Angriffsaktion. Zusätzliche Angriffe einer Aktion vervielfachen weder Zauberangriffe noch den angezeigten Schaden eines einzelnen Waffentreffers. F01 stellt die Werte dar und führt keine Angriffe aus.

## Q233 · Häufigkeit von Schadensboni

Bei Schadensmodifikatoren unterscheidet `application` die Häufigkeit des Bonus. Das Ziel gemäß Q228 bestimmt die betroffene Schadenskomponente. Im synthetischen Beispiel erzeugt eine Anwendung drei separate Angriffe mit je 2W6 Schaden und gewährt einen Bonus von +2.

| ID | `application` | Anzeige |
|---|---|---|
| SB1 | `perAttack` | 3 × (2W6 + 2) |
| SB2 | `perCast` | 3 × 2W6 und separat einmal +2 für die Anwendung |
| SB3 | `oncePerTurn` | 3 × 2W6 mit dem situativen Hinweis „Einmal pro Zug +2“ |

Bei SB2 bleibt die Zuordnung zu einem konkreten Treffer offen. Bei SB3 prüft F01 keinen Zugzustand. Die Vorschau und die Angriffsdetails verwenden dieselben Ergebnisse. Eine höhere Anzahl von Angriffen erhöht nur bei SB1 die Anzahl der dargestellten Bonusbeiträge.

## Q231 · Waffenmeisterschaft

- **WM1** Die Waffenübung gemäß ÜB5 und ÜB11 bestimmt, ob bei einem Waffenangriff der Übungsbonus zählt.
- **WM2** Die Waffendefinition benennt die Meisterschaftseigenschaft und beschreibt deren Wirkung.
- **WM3** Die gespeicherte Wahl der Figur an der gewährenden Quelle gemäß Q197 legt fest, welche Waffenarten sie beherrscht. Eine Übung allein aktiviert keine Meisterschaft. Zwei Exemplare derselben gewählten Waffenart verwenden dieselbe Wahl.
- **WM4** Beim passenden Angriff zeigt B08 die nutzbare Meisterschaft mit Beschreibung und Herkunft. Die Eigenschaft bleibt in den Waffendetails nachlesbar. Das Ändern der Wahl und die Anwendung im Kampf folgen später.
