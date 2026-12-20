---
type: Specification
title: "F01 · Berechneten Charakterbogen anzeigen"
description: "Mira Thalwind wird als synthetische Figur mit 14 Bereichen in acht verknüpften Ansichten spielbereit dargestellt."
status: draft
scope: ["Erweiterung von F01 · LA1–LA12"]
tags: [character, F01]
generated:
  by: "OpenAI Codex (GPT-6)"
  at: "2026-12-18T14:57:46.2434735+01:00"
sources:
  - id: SRC-PRODUCT
    resource: "../../docs/product.md"
    title: "Produkt und Abgrenzung von F01"
  - id: SRC-W03
    resource: "../2026-12-14_W03_character-play-view.md"
    title: "Referenzwerte und Darstellung"
  - id: SRC-ADR1
    resource: "../../docs/adr/0001-foundation.md"
    title: "Architekturgrundlage und Zielentscheidungen"
  - id: SRC-ADR2
    resource: "../../docs/adr/0002-database-roles.md"
    title: "PostgreSQL-Rollen"
  - id: SRC-TESTS
    resource: "../../instructions/testing.md"
    title: "Testgrenzen und Isolation"
  - id: QA
    resource: "../../instructions/quality.md"
    title: "Prüfmatrix"
  - id: SRC-DELIVERY
    resource: "../../docs/delivery.md"
    title: "Lieferreihenfolge und W03/W04"
  - id: SRC-PLAN
    resource: "Planungsgespräch F01, Dezember 2026"
    title: "Planungsentscheidungen Q01–Q108 und Review bis Q233"
---

# F01 · Berechneten Charakterbogen anzeigen

## Q01 · Problem und Lösung

Die [bisherige Übersicht](../2026-12-14_W03_character-play-view.md) zeigt Miras Gesamtwerte. Am Spieltisch fehlen die zugehörigen Quellen, weitere Werte und die Wege zwischen Ausrüstung, Zaubern, Fähigkeiten und Notizen. F01 erweitert den lesenden Bogen um diese Zusammenhänge. Der Einstieg bleibt vertraut. Ein Klick auf die 35 Fuß Gehbewegung führt beispielsweise zu 30 Fuß Basisbewegung und den 5 Fuß aus den Stiefeln der Mondwacht.

[LA-K](../compendium/README.md) prüft den Weg vom synthetischen Regelpaket bis zu Miras Regelkontext. Ab LA1 liefert das Backend die Grundlagen für die Berechnung im Frontend. Der Bogen bleibt durchgehend lesend. Sämtliche Beispiele verwenden synthetische Daten. Benutzeridentität, Anmeldung, Bearbeitung, Speichern und Datenbankänderungen durch den Abruf entfallen. Migration, Paketimport und Seed laufen separat vor dem Lesen.

## Q108 · Wegweiser

Die folgenden Teile bilden den gemeinsamen Planungsentwurf. Die [gemeinsamen Grundlagen](../README.md#gemeinsame-grundlagen) beschreiben Kompendium, Eintragsschemas, Datenhaltung und Berechnungen. Die Q-IDs verweisen auf die Entscheidungen aus SRC-PLAN und die jeweils ausdrücklich gekennzeichneten technischen Entwürfe. Die fachlichen Beispiele und Testgrenzen lassen sich über die stabilen IDs verfolgen.

| ID | Teil | Lieferabschnitt | Story | Prüfungen |
|---|---|---|---|---|
| SP01 | [Datenfluss und Feature-Grenzen](frontend.md) | LA1–LA12 | F01-US01, F01-US06, F01-US11 | CT03, CT08, CT18, CT19 |
| SP02 | [Lesevertrag](api.md) und [Medien](../media/README.md) | LA1, LA6, LA10, LA11 | F01-US01, F01-US10, F01-US12 | CT14, CT16, CT17, CT21 |
| SP03 | [Identität, Grundwerte und Attribute](character-basics.md) | LA1, LA2, LA7 | F01-US01, F01-US02, F01-US06 | CT01–CT03, CT21 |
| SP04 | [Rettungswürfe, Fertigkeiten und weitere Übung](skills.md) | LA4 | F01-US03 | CT04, CT05 |
| SP05 | [Merkmale und Fähigkeiten](features.md) sowie [Ressourcen](../resources/README.md) | LA5, LA8 | F01-US04, F01-US07 | CT06, CT09 |
| SP06 | [Inventar, Ausrüstung und Vermögen](../inventory/README.md) | LA1, LA6, LA7 | F01-US05, F01-US06 | CT07, CT08, CT21 |
| SP07 | [Zauber, Quellen und Vorschau](../spells/README.md) | LA8 | F01-US07 | CT09, CT10 |
| SP08 | [Kampfansicht und Angriffe](combat.md) | LA9 | F01-US08 | CT11 |
| SP09 | [Persönlichkeit, Biografie und Beziehungen](profile.md) | LA10 | F01-US09 | CT12, CT14 |
| SP10 | [Persönliche Notizen und Verweise](../notes/README.md) | LA11 | F01-US10 | CT13, CT14 |
| SP11 | [Navigation, Charakterkopf und Details](navigation.md) | LA3, LA12 | F01-US11, F01-US12 | CT15, CT20–CT23 |
| SP12 | [Prüfplan und Abnahme](testing.md) | LA-K, LA1–LA12 | F01-US01–F01-US12 | TS1–TS8 |

## Nutzerziele

| ID | Bereich | Ziel |
|---|---|---|
| F01-US01 | B01–B03 | Als Spielerin möchte ich Miras Stufe, maximale TP, RK, Initiative, Gehbewegung und alle Attribute auf einen Blick sehen und ihre Herkunft nachvollziehen. |
| F01-US02 | B01–B03, B11 | Ich möchte bei mehreren Klassen die Gesamtstufe, die einzelnen Klassen, die TP je Stufe und die Trefferwürfel unterscheiden. |
| F01-US03 | B04–B06 | Ich möchte Rettungswürfe, die 18 Fertigkeiten, passive Wahrnehmung und weitere Übungsarten samt Bonus und Quelle nachschlagen. |
| F01-US04 | B07, B11 | Ich möchte erkennen, welche Fähigkeiten ein Merkmal gewährt, wie sie aktiviert werden und welche Kosten und Kapazitäten zusammengehören. |
| F01-US05 | B09 | Ich möchte Gegenstände und Vermögen auch in verschachtelten Behältern finden, getragene Last und belegte Einstimmungsplätze erkennen. |
| F01-US06 | B02–B04, B09 | Ich möchte für jedes Exemplar nachvollziehen, welche Wirkungen aktiv sind und wie sie abhängige Werte beeinflussen. |
| F01-US07 | B10, B11 | Ich möchte Zauber über unterschiedliche Quellen finden, ihre Verfügbarkeit und Plätze prüfen und andere Grade ohne Verbrauch ansehen. |
| F01-US08 | B08 | Ich möchte verfügbare Angriffe vergleichen und die Beiträge zu Angriffswurf und Schaden bis zu ihren Quellen verfolgen. |
| F01-US09 | B12, B13 | Ich möchte Miras Persönlichkeit, Aussehen, Biografie, Beziehungen und Organisationen im Zusammenhang lesen. |
| F01-US10 | B14 | Ich möchte Notizen durchsuchen, filtern und ihren Verweisen in beide Richtungen folgen. |
| F01-US11 | NAV1–NAV8 | Ich möchte von einer berechneten Zahl zu ihrer Quelle und zurück gelangen und dabei den Kontext behalten. |
| F01-US12 | NAV1–NAV8 | Ich möchte den Bogen in beiden Sprachen und Farbschemata mit Touch oder Tastatur verwenden und einen fehlgeschlagenen Abruf wiederholen. |

## Q02 · Umfang von F01

| ID | Bereich | Inhalt |
|---|---|---|
| B01 | Identität | Name, Spezies, Klassen, Unterklassen, Stufe, Hintergrund, Gesinnung |
| B02 | Grundwerte | Maximale TP, RK, Initiative, Bewegung, Übungsbonus |
| B03 | Attribute | Alle sechs Attribute und Modifikatoren |
| B04 | Rettungswürfe | Boni und Übung |
| B05 | Fertigkeiten | Boni, Übung, Expertise, passive Wahrnehmung |
| B06 | Weitere Übung | Sprachen, Werkzeuge, Rüstungen, Waffen |
| B07 | Merkmale | Klassenmerkmale, Speziesmerkmale, Talente |
| B08 | Angriffe | Angriffsbonus, Schaden, Schadensart, Reichweite |
| B09 | Inventar | Ausrüstung, Gegenstände, Vermögen, Traglast |
| B10 | Zauber | Zauberattribut, SG, Angriffsbonus, Zauberliste |
| B11 | Ressourcen | Kapazitäten für Trefferwürfel, Zauberplätze und klassenspezifische Ressourcen |
| B12 | Persönlichkeit | Eigenschaften, Ideale, Bindungen, Schwächen |
| B13 | Charakterprofil | Porträt, Aussehen, Hintergrundgeschichte, Verbündete |
| B14 | Notizen | Freie charakterbezogene Notizen |

## Q03 · Berechnungen

- **R01** Eindeutige mathematische Zusammenhänge automatisch berechnen.
- **R02** Zusätzliche Boni mit ihrer Herkunft erfassen.
- **R03** Manuelle Overrides sind zurückgestellt.
- **R04** Die Berechnungsgrundlage eines Wertes nachvollziehbar darstellen.
- **R05** Übernahme von Summen unbekannter Zusammensetzung zurückstellen.
- **R06** Die automatische Auswertung sämtlicher Regeltexte und Wechselwirkungen zurückstellen.

Die sichtbaren W03-Werte dienen ab LA1 gemäß Q105 ausschließlich als Vergleichswerte.

## Q04 · Vollständige Eingaben für den ersten Ausbau

Für die neuen Berechnungen verwenden wir vollständige, widerspruchsfreie Beispieldaten. R01, R02, R04 und R06 gelten weiterhin. R03 ist für diesen Ausbau zurückgestellt. R05 bleibt ein späterer Übernahmefall. Bei ungeklärten Differenzen zwischen Papierbogen und Berechnung legen wir jetzt keine Vorrangregel fest. Ob Overrides benötigt werden, wird gegebenenfalls mit dem Regelkonzept neu bewertet. Die Referenzwerte der Übersicht bleiben gemäß Q105 erhalten.

## Verhalten beim Laden

Für die sichtbaren Ladezustände dient W03/ID05 als Referenz. Beim Öffnen des Bogens lädt die App den aktuellen Stand. Interne Wechsel zwischen Ansichten und Details verwenden den gemeinsamen Datenstand und dessen Berechnung gemäß Q114 weiter. Bei Rückkehr zum Tab oder nach Wiederverbindung aktualisiert sie ab 60 Sekunden Datenalter. Während der Aktualisierung bleiben vorhandene Werte lesbar. Ein technischer Fehler kennzeichnet den letzten gültigen Stand und bietet einen erneuten Abruf an. Eine fehlende Figur entfernt veraltete Werte. Fehlen Pflichtdaten, zeigt die App keinen fiktiven Bogen. Q04 setzt vollständige fachliche Eingaben voraus.

## Q74 · Lieferabschnitte und Abnahme

**F01-A · Erste Abnahme mit LA1.** Mira öffnen, die berechneten Werte einschließlich der sechs Attribute und Modifikatoren lesen, neu laden und denselben Stand sehen. E1–E3 sind getrennte, vor dem Abruf vorbereitete Datenstände. Weder der Browser noch der BFF schreiben. Die spätere Grad- und Kostenvorschau bleibt lokal.

**F01-B · Ausbau bis LA12.** Nach LA1 zuerst LA3 am Weg von 35 Fuß über 30 + 5 zu den Stiefeln und zurück prüfen. Die übrigen Ansichten entstehen nach ihren fachlichen Abhängigkeiten. Die LA-Nummern bleiben stabil. Die Spalte „Benötigt“ nennt die erforderlichen Fähigkeiten. Ein vollständiger Vorgänger ist nur für die Gesamtabnahme erforderlich.

| ID | Ergebnis | Benötigt | Sichtbare Abnahme |
|---|---|---|---|
| LA1 | Charakterdokument, API und berechnete Übersicht (B01–B03) | LA-K | Mira erreicht aus MA1–MA6 und ML1–ML5 die Stufe 5, 42 TP, RK 16, Initiative +3 und 35 Fuß. E1–E3 prüfen vorab variierte Eingaben. |
| LA3 | Navigation und erstes verlinkbares Detail | LA1, W4 und Stiefeldaten | Die 35 Fuß öffnen 30 Fuß Basis und +5 aus den Stiefeln. Das Detail führt zum Exemplar und zurück gemäß DT1–DT5. |
| LA2 | Charaktergrundlagen, Multiclassing und Berechnungsdetails (B01–B03, B11) | LA1 | Waldläufer 3 und Schurke 2 ergeben im separaten Prüffall Stufe 5, Übungsbonus +3 sowie 3W10 und 2W8. |
| LA4 | Rettungswürfe, Fertigkeiten und weitere Übung (B04–B06) | LA1, LA3 und Übungsgrad | Heimlichkeit ergibt je Übungsgrad +3, +4, +6 oder +9. Passive Wahrnehmung ergibt 10 plus Wahrnehmungsbonus. |
| LA5 | Merkmale, Fähigkeiten, Kosten und Kapazitäten (B07, B11) | LA1, LA3 und Übungsbonus | Eine vom Übungsbonus abhängige Ressource zeigt drei maximale Anwendungen. Herkunft und Kosten sind erkennbar. |
| LA6 | Inventar, Behälter, Vermögen und Einstimmung (B09) | LA1, LA3 und Besitzdaten | Bei 180 von 180 Pfund erscheint keine Warnung, bei 181 Pfund schon. Ein abgelegter eingestimmter Gegenstand belegt weiter einen Platz. |
| LA7 | Ausrüstungswirkungen und weitere Boni (B02–B04, B09) | LA3, Ausrüstungszustand und Effektgruppen | Das eingestimmte, angelegte Amulett im Prüffall Q51 hebt KON auf 19 und maximale TP auf 52. |
| LA8 | Zauber, Quellen, Plätze und Vorschau (B10, B11) | LA3, Zauberquellen, Vorräte und Aktivitätsprüfung | Miras Waldläuferzauber ergeben ohne weitere Boni einen Zauberangriffsbonus von +5 und SG 13. |
| LA9 | Angriffe und Kampfspielwerte (B08) | LA3, Waffen, Angriffsprofile und verfügbare Zauberquellen | Die Finesse-Waffe zeigt in der Übersicht GES mit +6 Angriff und +3 Schaden. Im Detail erscheint auch STR mit +4 und +1. |
| LA10 | Persönlichkeit, Biografie und Beziehungen (B12–B13) | LA1, LA3 | Oda Kupfergrund erscheint als Verbündete. Persönliche Freitexte bleiben beim Sprachwechsel erhalten. |
| LA11 | Strukturierte Notizen, Suche, Filter und Rückverweise (B14) | LA3 und ansteuerbare Ziele wie Oda aus LA10 | Eine Notiz verlinkt auf Oda. Von Oda aus lässt sich die Notiz über den Rückverweis öffnen. |
| LA12 | Gesamtabnahme aller 14 Bereiche | LA-K, LA1–LA11 | Die Referenzfigur bleibt über alle Ansichten konsistent. Die Testmatrix TS1–TS8 und die sichtbaren W03-Referenzfälle sind abgedeckt. |

## Prüfplan

[Q107 und die Prüftabelle](testing.md) verbinden die Stories mit ihren Testgrenzen. LA-K prüft den Paketweg bis zum Backend-Port mit CT16 und CT19. LA1 erhält die sichtbaren W03-Werte aus den Eingaben der Referenzfigur. LA12 prüft die zusammenhängenden Benutzerwege und die vollständige Darstellungsmatrix. Der Entwurf dokumentiert geplante Abnahmen. Die drei [Designprüfungen](navigation.md#r9--designprüfung) begleiten die betreffenden Wege.

## Abgrenzung und offene Entscheidungen

- **X1** Aktuelle TP, Fortschrittsbalken, verbrauchte Ressourcen, Würfeln, Zustände und Spielstandsänderungen gehören zum späteren Session-Modus.
- **X2** Eigene Figuren anlegen, bearbeiten, aufsteigen lassen oder mit selbst erstellten Gegenständen ausstatten folgt später. Die Beispiele B1 und B2 dienen der fachlichen Trennung.
- **X3** Konten, private Charakterdaten, Offline-Konflikte, vollständige Übernahme fremder Bögen und manuelle Overrides sind zurückgestellt. Vor Nutzung privater Daten gelten W06 und AT5.
- **X4** Die mobile Navigation startet gemäß Q58 mit unterer Leiste und „Mehr“. Die endgültige Belegung bleibt offen.
- **X5** [ADR 0008](../../docs/adr/0008-character-read.md) dokumentiert die Zielgrenzen einschließlich FT11. Seit LA1 prüfen die [Frontend-Regeln](../../frontend/AGENTS.md) die getrennten fachlichen und UI-Einstiegspunkte.
- **X6** Auslieferung, Staging und Infrastruktur folgen nach der lokalen Abnahme. Q118, Q122 und Q134.6–Q134.12 regeln Paketstruktur, Versionierung und Aktivierung. Der PostgreSQL-Import aus Q132 gehört gemäß Q135 bereits zu LA-K. Die produktive Aufbewahrung und die Bedienung von Paketwechseln liegen außerhalb von F01.
