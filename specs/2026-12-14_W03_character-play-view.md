---
type: Specification
title: "W03 · Lesender Charakterbogen"
description: "Name, Stufe, maximale TP, Rüstungsklasse, Initiative, Bewegung und sechs Attribute mit Modifikatoren."
status: draft
scope:
  - "Lesende Spielansicht für einen synthetischen Charakter"
  - "Mobile und breite Darstellung in Deutsch und Englisch mit hellem und dunklem Modus"
  - "Abnahme vom Browser über den BFF bis PostgreSQL für die statischen Charakterwerte"
tags: [character, W03]
generated:
  by: "OpenAI Codex (GPT-6)"
  at: "2026-12-14T20:19:36+01:00"
sources:
  - id: SRC-PRODUCT
    resource: ../docs/product.md
    title: "Produkt · E1, E2, P07, P11 und P13"
  - id: SRC-ADR1
    resource: ../docs/adr/0001-foundation.md
    title: "Architektur · E6, E9, E12, G03–G05 und G06-D"
  - id: SRC-DELIVERY
    resource: ../docs/delivery.md
    title: "Entwicklungsplan · G01, G02 und W03–W05"
  - id: SRC-GLOSSARY
    resource: ../docs/glossary.md
    title: "Glossar · Charakter, Spielstand, BFF und Port"
  - id: SRC-MONDWACHT
    resource: ../examples/mondwacht/README.md
    title: "Mondwacht · Storyboard SB2–SB6"
  - id: M1
    resource: ../examples/mondwacht/mira.json
    title: "Synthetische Figur Mira Thalwind"
  - id: QA
    resource: ../instructions/quality.md
    title: "Prüfmatrix · Q5 und Q9a–Q10"
  - id: FE
    resource: ../frontend/AGENTS.md
    title: "Frontend · Importgrenzen und Rollen"
  - id: BE
    resource: ../backend/AGENTS.md
    title: "BFF · Schichten und Zugriff"
---

**W03 · Historische Referenz.** Die [Browserfälle](../frontend/e2e/w03/) und N2 beschreiben das damalige Verhalten. Für die verfügbaren Aufrufe gilt das [aktuelle Setup](../README.md#lokales-setup).

## Problem Statement

Zur Vorbereitung brauche ich die festen Werte meiner Figur auf einen Blick. Den laufenden Spielstand verfolge ich erst während der Sitzung.

## Solution

Der lesende Charakterbogen zeigt im Kopf Mira Thalwind, Stufe 5 und 42 maximale TP. Direkt darunter stehen RK 16, Initiative +3 und Bewegung 35 Fuß (englisch AC, Initiative und Speed mit 35 ft). Es folgt der Abschnitt Attribute.

| ID | Kürzel DE / EN | Modifikator | Wert im Oval |
|---|---|---|---|
| A1 | STR / STR | +1 | 12 |
| A2 | GES / DEX | +3 | 16 |
| A3 | KON / CON | +2 | 14 |
| A4 | INT / INT | +0 | 10 |
| A5 | WEI / WIS | +2 | 15 |
| A6 | CHA / CHA | −1 | 8 |

## User Stories

1. **US01** Ich erkenne die Figur an Name und Stufe.
2. **US02** Ich sehe das TP-Maximum im Kopf unabhängig vom Spielstand.
3. **US03** Ich kann Rüstungsklasse, Initiative und Bewegung zusammen ablesen.
4. **US04** Ich sehe die sechs Attribute in der Reihenfolge A1–A6.
5. **US05** Ich erkenne zu jedem Wert den zugehörigen Modifikator am Vorzeichen.
6. **US06** Ich kann die Bewegung in beiden Sprachen in Fuß ablesen.
7. **US07** Ich sehe die Attribute auf breiten Geräten in einer Reihe und auf schmalen in zwei Dreierreihen.
8. **US08** Als Spieler möchte ich nach erneutem Öffnen den gespeicherten Wert sehen, damit ich Änderungen seit dem letzten Aufruf bemerke.
9. **US09** Als Spieler am Handy möchte ich die zentralen Werte ohne horizontales Scrollen lesen, damit ich am Tisch schnell darauf zugreifen kann.
10. **US10** Als Spieler am Rechner möchte ich dieselben Werte im breiten Layout sehen, damit ich mich mit derselben Figur vorbereiten kann.
11. **US11** Als Spieler möchte ich zwischen heller und dunkler Darstellung wechseln, damit ich die Werte bei unterschiedlicher Beleuchtung lesen kann.
12. **US12** Als Spieler möchte ich zwischen Deutsch und Englisch wechseln, damit ich die Begriffe meiner Gruppe verwenden kann und Name sowie Zahlen erhalten bleiben.
13. **US13** Als Spieler möchte ich sehen, ob die Ansicht noch lädt, damit ich eine langsame Verbindung erkenne.
14. **US14** Als Spieler möchte ich nach einem Verbindungsfehler den Abruf erneut starten, damit ich ohne Neustart weiterspielen kann.
15. **US15** Als Spieler möchte ich bei einer fehlenden Figur eine verständliche Meldung erhalten, damit ich keine fremden oder erfundenen Werte für meine eigenen halte.
16. **US16** Als Spieler möchte ich die Bedienelemente per Touch und Tastatur erreichen, damit ich Sprache, Darstellung und erneuten Abruf auf meinem Gerät bedienen kann.

## Implementation Decisions

- **ID01 · Persistenz.** Die Alembic-Initialmigration `initial_character_sheet` legt die leere Charaktertabelle und die Leserechte an. Der separate Seed fügt Mira einmalig mit einer festen, vom Namen unabhängigen UUIDv4 ein. PostgreSQL verwendet `uuid` als Primärschlüssel. Die sechs Attributspalten tragen das Präfix `ability_`. Aktuelle TP gehören nicht in diese Tabelle.
- **ID01a · Vollständigkeit.** Alle Spalten sind Pflicht. Namen müssen mindestens ein Zeichen außer Leerraum enthalten. Stufe und maximale TP sind mindestens 1, Bewegung mindestens 0. Editionsabhängige Obergrenzen bleiben offen. Die Übernahme unvollständiger Papierbögen gemäß [Produkt/E2](../docs/product.md) ist für P03 separat zu klären.
- **ID02 · Leserecht.** Vor dem Kontensystem ist ausschließlich die synthetische Testfigur in der abgeschirmten Testumgebung lesbar. Keine allgemeine Freigabe beliebiger Charaktere. Die Antwort enthält nur die für W03 benötigten Angaben. Notizen und andere private Daten bleiben ausgeschlossen.
- **ID03 · Vertrag.** GET /api/character liefert den Text `name`, die Ganzzahlen `level`, `maxHitPoints`, `armorClass`, `initiativeBonus`, `speedFeet` und das Objekt `abilities` mit sechs Ganzzahlen (`strength`, `dexterity`, `constitution`, `intelligence`, `wisdom`, `charisma`). Alle Angaben sind Pflicht. Eine fehlende Figur ergibt 404, eine nicht verfügbare Quelle ergibt 503. Die UUID bleibt intern.
- **ID03a · Darstellung.** Maximale TP, RK, Initiativebonus (`initiative_bonus`), Bewegung und Attributwerte sind die eingetragenen Gesamtwerte des Bogens. Der Initiativebonus kann vom Geschicklichkeitsmodifikator abweichen. Ein gewürfeltes Initiativeergebnis gehört zum Tracker. Das Frontend berechnet je Attribut den Modifikator als abgerundetes (Wert − 10) / 2. Beide Boni tragen ein Vorzeichen, auch +0. Die Sprache bestimmt nur die Beschriftung der Einheit.
- **ID04 · BFF.** Die API übersetzt HTTP-Eingaben und Ergebnisse. Der Anwendungsfall liest über einen Port. Die Infrastruktur kapselt SQLAlchemy und Datenbankzugriffe. Fachliche Zustände bleiben unabhängig von HTTP und ORM.
- **[G06-D](../docs/adr/0001-foundation.md) · Client.** Wir pflegen TypeScript-DTOs und typisierte HTTP-Funktionen mit der nativen Fetch API von Hand nach dem OpenAPI-Vertrag. Der App-Adapter übersetzt Antworten und technische Fehler für den Feature-Port. Er prüft zur Laufzeit alle Pflichtfelder einschließlich der einzelnen Attribute. Das Feature verantwortet Fachtypen, Query-Fabrik und fachliche Fehlerbehandlung.
- **ID05 · Anzeige.** Eine asynchrone Vue-Komponente koordiniert Pinia Colada, initiales Laden, Fehler und erneuten Abruf. Die synchrone Spielansicht erhält die Anzeigedaten über Props. Es gibt keine zweite vollständige Charakterkopie im UI-Store. Ein erneuter Aufruf muss den aktuellen Datenbankstand abrufen können. Beim Mounten immer abrufen. Bei Rückkehr zum Tab oder Wiederverbindung aktualisieren, sobald der letzte Abruf mindestens 60 Sekunden zurückliegt. Währenddessen bleiben vorhandene Werte lesbar. Bei einem technischen Fehler den letzten Stand kennzeichnen und Wiederholung anbieten. Bei fehlender Figur keine alten Daten zeigen.
- **[G03](../docs/adr/0001-foundation.md) · Sprache.** Beim ersten Öffnen führt eine englische Browsersprache einschließlich regionaler Varianten zur englischen Ansicht. Sonst startet sie auf Deutsch. Der sichtbare Sprachwechsel erhält die fachlichen Werte. Ladehinweis, Fehlermeldungen, Wiederholung und Werte sind in beiden Sprachen verständlich.
- **[G05](../docs/adr/0001-foundation.md) · Darstellung.** Die erste Ansicht übernimmt den relevanten Ausschnitt aus Mondwacht. Sie startet im dunklen Modus mit Dunkelblau, Gold und Türkis. Der helle Modus verwendet warme, helle Flächen mit grünen Akzenten. Der Schalter „Dunkelmodus“ („Dark mode“) zeigt im aktiven Zustand den Mond (`dark`), sonst die Sonne (`light`). Die Symbole wechseln animiert an derselben Stelle. Bei reduzierter Bewegung entfällt die Animation. Storybook verwendet Miras Porträt, die Landschaft und im breiten Entwurf die Ganzkörperillustration. Name, Stufe und maximale TP bleiben auch ohne Bild verständlich. Bedienelemente haben sichtbaren Tastaturfokus.

## Testing Decisions

**T01 · Abnahmegrenze.** Playwright prüft die für Spieler sichtbare Ausgabe über die echte Strecke aus Browser, Vue, manuell gepflegtem Fetch-Client, FastAPI und PostgreSQL. Die Abnahme umfasst alle Tabellenzeilen. Die Tests ersetzen keine Antwort auf dieser Strecke und hängen weder von internen Komponentennamen noch von einer bestimmten Zahl an Datenbankabfragen ab.

| ID | Prüfung | Beobachtbares Ergebnis |
|---|---|---|
| T02 | Leere isolierte Datenbank migrieren, Mira laden und öffnen. | Kopf, Dreiergruppe und A1–A6 entsprechen der Lösung. |
| T03 | RK, Initiative, Bewegung und Stärke in PostgreSQL ändern. | Nach dem Öffnen erscheinen 18, −2, 25 Fuß und Stärke 9 mit −1. |
| T04 | Maximum auf 47 setzen und neu öffnen. | Nur 47 erscheint als TP-Angabe, ohne Balken. |
| T05 | API mit PostgreSQL prüfen. | ID03 gilt. Aktuelle TP und private Felder fehlen. |
| T05a | OpenAPI gegen den Referenzstand prüfen. | Änderungen an Feldern, Typen und Pflichtangaben werden sichtbar. |
| T05b | Fehlende oder falsch typisierte Felder an den Client übergeben. | Auch Fehler innerhalb von abilities führen zum Vertragsfehler. |
| T06 | Komponententests steuern den Feature-Port mit lokalen Testantworten. | Laden, fehlende Figur, technischer Fehler und ein erfolgreicher zweiter Versuch sind unterscheidbar. Bei einem Fehler erscheint kein fiktiver TP-Wert. |
| T07 | In App und Storybook je acht Kombinationen aus 320/1280 px, DE/EN und Hell/Dunkel prüfen. | Alle Werte bleiben ohne horizontales Scrollen lesbar. Touch, Tastatur und Fokus funktionieren. In Storybook wechseln Sonne und Mond am selben Platz, bei reduzierter Bewegung ohne Animation. |

**T08 · Aufteilung.** [QA/Q10](../instructions/quality.md) belegt die gespeicherten Werte über PostgreSQL. Die folgenden gezielten Prüfungen ergänzen die Abnahme gemäß QA2 und W04a.

| ID | Grenze | Erwartung |
|---|---|---|
| T09 | Use Case mit Fake und HTTP-Router ohne DB (BT2–BT3) | Feste ID auch bei umbenannter Figur, keine fremden Pfade oder Schreibmethoden, getrennte 404 und 503. |
| T10 | Isoliertes PostgreSQL (BT4, ADR 0002) | Nach dem Upgrade ist die Tabelle leer, nach dem Downgrade auf `base` entfernt. Der Seed erhält UUID und geänderte Werte. Pflichtfelder und Grenzen aus ID01a gelten auch für direkte Schreibzugriffe. Negative Initiativeboni, Bewegung 0 und Stärke 21 bleiben möglich. Laufzeitrolle liest freigegebene Spalten, Schreibzugriff und neue Spalten bleiben gesperrt. |
| T11 | Vue mit Fake und kontrollierter Zeit | Frische Daten bleiben beim Tabwechsel erhalten. Bei Aktualisierung und technischem Fehler bleibt der letzte Stand lesbar. Bei 404 verschwindet er. |
| T12 | Sprachwahl, synchrone Komponenten und isolierte Berechnungen | Regionale englische Sprachcodes starten englisch, sonst Deutsch. Einheit, Kürzel, Vorzeichen und Abrundung auch für negative Ergebnisse stimmen. |
| T13 | Fetch-Adapter | Ungültiges JSON bei Erfolg ist ein Vertragsfehler. Netzwerkfehler und Abbruch bleiben unterscheidbar. |
| T14 | QA4a und Browser | Öffentliche Imports und drei Bilder zulassen, tiefe Imports und andere Bilder sperren. App und Storybook zeigen dieselben Abstände und Ausrichtung. QA/Q10 setzt Testdaten vor jedem Fall zurück und prüft den unveränderten Seed separat. |

**G02 · Ausführung.** Im Entwicklungsbetrieb starten Frontend und BFF unabhängig über mise mit automatischem Neuladen und PostgreSQL in Compose. Storybook lässt sich separat mit lokalen Beispieldaten öffnen. Die Start- und Abnahmekriterien stehen in QA6. Vor W05 läuft dieselbe Browserabnahme zusätzlich gegen die drei Dienste im isolierten Compose-Projekt mit gebauten App-Images. Lokale, CI- und Staging-Ergebnisse werden getrennt dokumentiert.

## Out of Scope

- **O1** Bearbeiten, Heilen, Rasten, aktuelle TP, TP-Balken und Umschaltung oder Umrechnung der Entfernungseinheit. [Mondwacht/SB2–Mondwacht/SB6](../examples/mondwacht/README.md) bleiben historische Entwürfe.
- **O2** Konten, Anmeldung, Besitzprüfung für mehrere Nutzer und Zugriff auf echte Charakterdaten.
- **O3** Offline-Speicherung, Synchronisation, Konfliktauflösung und Installation als PWA.
- **O4** Vollständiger Charakterbogen, weitere Spielwerte, Inventar, Wiki, Notizen und Bilder-Upload.
- **O5** Aufbau der allgemeinen Prüfinfrastruktur, VPS-Bestellung und Staging-Deployment. Die entsprechenden Nachweise bleiben W04 und W05 zugeordnet.
- **O6** Session-Modus, Initiative-Tracker und Bloodied gehören zu F02/F03.

## Further Notes

**N1** W03 zeigt ausschließlich maximale TP. Aktuelle TP und Kampfzustände gehören zum späteren Spielbetrieb.

**N2** Der [OpenAPI-Vertrag](w03/openapi.json) beschreibt GET /api/character, die feste synthetische Figur und die Fehlerantworten.
