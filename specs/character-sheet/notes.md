---
type: Specification
title: "SP10 · Persönliche Notizen und Verweise"
description: "Die Spielerin findet ihre Notizen über Suche und Filter und gelangt aus der Notiz zum erwähnten Eintrag und zurück."
status: draft
scope: ["LA11 · Persönliche Notizen und Verweise"]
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
    title: "Bestätigte Entscheidungen Q01–Q108 und Q218–Q219"
---

# SP10 · Persönliche Notizen und Verweise

Die Spielerin findet ihre Notizen über Suche und Filter und gelangt aus der Notiz zum erwähnten Eintrag und zurück.

[Gesamtumfang und Stories](README.md) · LA11 · F01-US10 · [Prüfplan CT13, CT14](testing.md)

## Beispiel Fährglocke

Die synthetische Questnotiz zur Fährglocke verweist auf [Oda Kupfergrund](profile.md). Ihr automatisch aufgelöster Name folgt einer Umbenennung. Ein individuell beschrifteter Verweis behält seinen Text. Von Odas Detailansicht führt ein Rückverweis zur Notiz. Bei der Rückkehr stellt die Navigation Suchbegriff, Filter und Scrollposition wieder her.

Ein interner Verweis im [strukturierten Inhalt](../persistence/inventory-and-notes.md) enthält Zieltyp, stabile Ziel-ID, lesbaren Ersatztext und optional eine eigene Beschriftung. Rückverweise entstehen aus den gespeicherten Zuordnungen. F01 benötigt hierfür keinen Editor.

## Q56 · B14 – Persönliche Notizen

- **NO1** Titel.
- **NO2** Mehrzeiliger Inhalt.
- **NO3** Kategorie, etwa Quest, Erinnerung oder Information.
- **NO4** Schlagwörter.
- **NO5** Optionale Sitzungsnummer ohne Abhängigkeit von Kampagnen- oder Sitzungsverwaltung.
- **NO6** Erstellungsdatum.
- **NO7** Änderungsdatum.
- **NO8** Kennzeichnung als angeheftet.
- **NO9** Status offen, erledigt oder archiviert.
- **NO10** Volltextsuche über Titel und Inhalt.
- **NO11** Filter nach Kategorie, Schlagwörtern und Status.
- **NO12** Angeheftete Notizen zuerst, anschließend nach Änderungsdatum sortieren.
- **NO13** Optionale Verknüpfungen und Rückverweise gemäß Q56a.
- **NO14** Persönliche Notizen sind je Charakter privat.

F01 umfasst lesende Darstellung, Suche, Filterung und Navigation ausschließlich mit synthetischen Beispielen. Private Daten setzen die Zugriffskontrolle gemäß W06 und AT5 voraus.

## Q56a · B14 – Interne Verweise (NO13)

**Interner Verweis**

Eine Verbindung im Fließtext oder unter den verknüpften Inhalten identifiziert einen Eintrag über seine stabile interne ID.

**Rückverweis**

Ein Rückverweis führt vom Ziel zu einer Notiz, die auf dieses Ziel verweist.

- **V1** Verweise im Fließtext mit dynamischem Anzeigenamen, später über @ mit Autovervollständigung einfügen.
- **V2** Später eingefügte interne Links automatisch umwandeln, optional mit individuellem Linktext.
- **V3** Verknüpfte Inhalte auch ohne Erwähnung im Text anzeigen. Die spätere Auswahl verwendet dieselbe Suche wie V1. Beispiele sind Beziehungen, Gegenstände, Organisationen und andere Notizen.
- **V4** Stabile interne Ziel-IDs für jede Verknüpfung.
- **VT1** Umbenennungen aktualisieren den automatisch angezeigten Namen.
- **VT2** Gleichnamige Ziele bleiben unterscheidbar.
- **VT3** Rückverweise anzeigen.
- **VT4** Gelöschte Ziele als nicht mehr verfügbar kennzeichnen und den Notiztext erhalten.
- **VT5** Verweise bleiben unabhängig von der URL-Struktur.
- **VT6** Spätere Wiederverwendung in weiteren Freitextbereichen ermöglichen.

F01 zeigt gespeicherte Verweise und Rückverweise und ermöglicht die Navigation. Das Anlegen und Ändern folgt mit der Bearbeitung.

## Q218 · Gegenstände als Verweisziele in Notizen

Im Fließtext und unter den verknüpften Inhalten führt ein Gegenstandsverweis in F01 zu einem konkreten Inventareintrag gemäß Q25 und Q94. `targetType` ist `item`, `targetId` ist die UUID des Exemplars oder Stapels. Rückverweise erscheinen nur beim verknüpften Inventareintrag.

Verweist die Notiz NV1 („Dieses Langschwert habe ich von Oda erhalten.“) auf IV4, zeigt nur dieses Langschwert den Rückverweis. Entfällt IV4, bleibt der Text gemäß VT4 lesbar und das Ziel wird als nicht mehr verfügbar gekennzeichnet. Das zweite Langschwert IV5 übernimmt den Verweis auch bei gleicher Definition nicht. Verweise auf Gegenstandsdefinitionen wie in NV2 („Ich möchte ein Langschwert kaufen.“) und NV4 („Heiltränke kosten hier 50 Gold.“) bleiben für die spätere Kompendiumsansicht vorgemerkt.

Für erreichbare Inventareinträge gilt gemäß [Q219](inventory.md) die Reihenfolge individuelle Linkbeschriftung, Eigenname, übersetzte Bezeichnung. So zeigt ein automatischer Verweis auf IV4 „Mondsplitter“, während die eigene Beschriftung „Odas Geschenk“ auch nach einer Umbenennung erhalten bleibt.

## Q70 · B14 – Formatierungen im lesenden Charakterbogen

| ID | Formatierung | Umfang |
|---|---|---|
| TF1 | Absätze und Zeilenumbrüche | F01 |
| TF2 | Überschriften in drei Ebenen | F01 |
| TF3 | Fett, kursiv, unterstrichen, durchgestrichen | F01 |
| TF4 | Aufzählungen und nummerierte Listen | F01 |
| TF5 | Checklisten | F01, rein lesend |
| TF6 | Zitate | F01 |
| TF7 | Trennlinien | F01 |
| TF8 | Interne Verweise gemäß Q56a | F01 |
| TF9 | Externe Links | F01 |
| TF10 | Textmarkierungen | F01, in beiden Farbthemen |
| TF11 | Tabellen | Später |
| TF12 | Eingebettete Bilder | Später |
| TF13 | Individuelle Schriftarten und Schriftgrößen | Ausgeschlossen |

Die Darstellung erhält eine wiederverwendbare Komponente. Eine spätere Nutzung für Hintergrundgeschichten und weitere Beschreibungstexte bleibt möglich.
