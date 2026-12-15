---
type: Specification
title: "W03 · Charakter und Trefferpunkte in der Spielansicht lesen"
description: "Spieler sehen Name, Stufe und Trefferpunkte des gespeicherten Charakters und erkennen auch dann den Spielstand, wenn die aktuellen Trefferpunkte unbekannt sind."
status: draft
scope:
  - "Lesende Spielansicht für einen synthetischen Charakter"
  - "Mobile und breite Darstellung in Deutsch und Englisch mit hellem und dunklem Modus"
  - "Abnahme vom Browser über den BFF bis PostgreSQL für vier TP-Zustände und den visuellen Hinweis Bloodied"
tags: [character, W03]
generated:
  by: "OpenAI Codex (GPT-6)"
  at: "2026-12-14T20:19:36+01:00"
sources:
  - id: D1
    resource: ../docs/product.md
    title: "Produkt · E1, E2, P07, P11 und P13"
  - id: D2
    resource: ../docs/adr/0001-foundation.md
    title: "Architektur · E6, E9, E12, G03–G05 und G06-D"
  - id: D3
    resource: ../docs/delivery.md
    title: "Entwicklungsplan · G01, G02 und W03–W05"
  - id: D4
    resource: ../docs/glossary.md
    title: "Glossar · Charakter, Spielstand, BFF und Port"
  - id: D6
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
    resource: ../bff/AGENTS.md
    title: "BFF · Schichten und Zugriff"
---

## Problem Statement

Am Spieltisch möchte ich mit einem Blick erkennen, welche Figur ich vor mir habe und wie viele Trefferpunkte (TP) ihr bleiben. Auf meinem Papierbogen kann der aktuelle Wert fehlen. Zeigt die App dann null oder volle TP, treffe ich Entscheidungen auf Grundlage eines erfundenen Spielstands. Auch eine fehlgeschlagene Abfrage muss von einer tatsächlich unbekannten Angabe unterscheidbar sein.

## Solution

Ich öffne die Spielansicht und sehe Name, Stufe sowie aktuelle und maximale TP. Die erste Version zeigt in einer isolierten Testumgebung Mira Thalwind auf Stufe 5. Nach erneutem Öffnen zeigt sie den in der Datenbank gespeicherten Stand.

| ID | Aktuelle TP | Maximale TP | Sichtbare Angabe | Balken | Bloodied sichtbar |
|---|---|---|---|---|---|
| SB2–SB3 | 31 | 42 | 31 / 42 | Anteilig gefüllt | Nein |
| SB4 | Unbekannt | 42 | Unbekannt / 42 bzw. Unknown / 42 | Ausgeblendet | Nein |
| SB5 | 0 | 42 | 0 / 42 | Sichtbar und leer | Ja |
| SB6 | 42 | 42 | 42 / 42 | Vollständig gefüllt | Nein |
| SB10 | 21 | 42 | 21 / 42 | Halb gefüllt | Nein |
| SB11 | 20 | 42 | 20 / 42 | Anteilig gefüllt | Ja |
| SB12 | 21 | 43 | 21 / 43 | Anteilig gefüllt | Ja |

Beim ersten Laden sehe ich einen Ladehinweis. Scheitert der Abruf, kann ich ihn erneut versuchen. Erst eine erfolgreiche Antwort mit ausdrücklich unbekannten aktuellen TP führt zu SB4.

## User Stories

1. **US01** Als Spieler möchte ich Name und Stufe zusammen sehen, damit ich meine Figur sofort erkenne.
2. **US02** Als Spieler möchte ich aktuelle und maximale TP als Zahlen lesen, damit ich den genauen Spielstand kenne.
3. **US03** Als Spieler möchte ich den verbleibenden Anteil zusätzlich am Balken erkennen, damit ich mich während der Runde schnell orientiere.
4. **US04** Als Spieler mit einem unvollständigen Papierbogen möchte ich fehlende aktuelle TP ausdrücklich erkennen, damit ich den Wert später klären kann.
5. **US05** Als Spieler möchte ich bei unbekannten aktuellen TP das bekannte Maximum sehen, damit mir die gesicherte Angabe erhalten bleibt.
6. **US06** Als Spieler möchte ich null verbleibende TP eindeutig erkennen, damit ich diesen Spielstand von einer fehlenden Angabe unterscheide.
7. **US07** Als Spieler möchte ich volle TP am Zahlenpaar und am Balken erkennen, damit ich die vollständige Auffüllung nachvollziehen kann.
8. **US08** Als Spieler möchte ich nach erneutem Öffnen den gespeicherten Wert sehen, damit ich Änderungen seit dem letzten Aufruf bemerke.
9. **US09** Als Spieler am Handy möchte ich die zentralen Werte ohne horizontales Scrollen lesen, damit ich am Tisch schnell darauf zugreifen kann.
10. **US10** Als Spieler am Rechner möchte ich dieselben Werte im breiten Layout sehen, damit ich mich mit derselben Figur vorbereiten kann.
11. **US11** Als Spieler möchte ich zwischen heller und dunkler Darstellung wechseln, damit ich die Werte bei unterschiedlicher Beleuchtung lesen kann.
12. **US12** Als Spieler möchte ich zwischen Deutsch und Englisch wechseln, damit ich die Begriffe meiner Gruppe verwenden kann und Name sowie Zahlen erhalten bleiben.
13. **US13** Als Spieler möchte ich sehen, ob die Ansicht noch lädt, damit ich eine langsame Verbindung erkenne.
14. **US14** Als Spieler möchte ich nach einem Verbindungsfehler den Abruf erneut starten, damit ich ohne Neustart weiterspielen kann.
15. **US15** Als Spieler möchte ich bei einer fehlenden Figur eine verständliche Meldung erhalten, damit ich keine fremden oder erfundenen Werte für meine eigenen halte.
16. **US16** Als Spieler möchte ich die Bedienelemente per Touch und Tastatur erreichen, damit ich Sprache, Darstellung und erneuten Abruf auf meinem Gerät bedienen kann.
17. **US17** Als Spieler möchte ich bei weniger als der Hälfte meiner maximalen TP den Hinweis Bloodied sehen, damit ich die Schwelle am Spieltisch ohne Kopfrechnen erkenne.

## Implementation Decisions

- **ID01 · Persistenz.** Eine Alembic-Migration legt die für das Lesen benötigte Struktur in PostgreSQL an. Die synthetische Figur wird getrennt von der Migration in die isolierte Umgebung geladen. Die Zuordnung zum Charakter bleibt unabhängig von dessen Anzeigenamen stabil.
- **ID02 · Leserecht.** Vor dem Kontensystem ist ausschließlich die synthetische Testfigur in der abgeschirmten Testumgebung lesbar. Keine allgemeine Freigabe beliebiger Charaktere. Die Antwort enthält nur die für W03 benötigten Angaben. Notizen und andere private Daten bleiben ausgeschlossen.
- **ID03 · Vertrag.** Die FastAPI-Leseoperation liefert bei Erfolg Name, Stufe, aktuelle und maximale TP. Die Angabe für aktuelle TP ist verpflichtend und darf ausdrücklich null im Sinne des JSON-Nullwerts sein. Die Zahl 0 bleibt ein eigener Wert. Ein fehlendes Pflichtfeld ist ein Vertragsfehler. Eine fehlende Figur oder ein technischer Fehler liefert keinen erfolgreichen Spielstand.
- **ID04 · BFF.** Die API übersetzt HTTP-Eingaben und Ergebnisse. Der Anwendungsfall liest über einen Port. Die Infrastruktur kapselt SQLAlchemy und Datenbankzugriffe. Fachliche Zustände bleiben unabhängig von HTTP und ORM.
- **G06-D · Client.** Wir pflegen TypeScript-DTOs und typisierte HTTP-Funktionen mit der nativen Fetch API von Hand nach dem OpenAPI-Vertrag. Der App-Adapter übersetzt Antworten und technische Fehler für den Feature-Port. Er erkennt zur Laufzeit, wenn das Pflichtfeld für aktuelle TP fehlt oder einen unzulässigen Typ hat. Das Feature verantwortet Fachtypen, Query-Fabrik und fachliche Fehlerbehandlung.
- **ID05 · Anzeige.** Eine asynchrone Vue-Komponente koordiniert Pinia Colada, initiales Laden, Fehler und erneuten Abruf. Die synchrone Spielansicht erhält die Anzeigedaten über Props. Es gibt keine zweite vollständige Charakterkopie im UI-Store. Ein erneuter Aufruf muss den aktuellen Datenbankstand abrufen können.
- **G07 · Bloodied.** Die Spielansicht zeigt den Hinweis ausschließlich bei bekannten aktuellen TP, wenn deren doppelter Wert kleiner als das Maximum ist. Der Vergleich erfolgt ohne Rundung. Der Hinweis ergänzt die TP-Anzeige und hat keine Regelauswirkungen. Er benötigt weder ein eigenes API-Feld noch einen Eintrag im Spielstand.
- **G03 · Sprache.** Beim ersten Öffnen führt eine englische Browsersprache einschließlich regionaler Varianten zur englischen Ansicht. Sonst startet sie auf Deutsch. Der sichtbare Sprachwechsel erhält die fachlichen Werte. Ladehinweis, Fehlermeldungen, Wiederholung und unbekannte TP sind in beiden Sprachen verständlich.
- **G05 · Darstellung.** Die erste Ansicht übernimmt den relevanten Ausschnitt aus Mondwacht. Sie startet im dunklen Modus mit Dunkelblau, Gold und Türkis. Der helle Modus verwendet warme, helle Flächen mit grünen Akzenten. Der Schalter „Dunkelmodus“ („Dark mode“) zeigt im aktiven Zustand den Mond (`dark`), sonst die Sonne (`light`). Die Symbole wechseln animiert an derselben Stelle. Bei reduzierter Bewegung entfällt die Animation. Storybook verwendet Miras Porträt, die Landschaft und im breiten Entwurf die Ganzkörperillustration. Name, Stufe und TP bleiben auch ohne Bild verständlich. Bedienelemente haben sichtbaren Tastaturfokus.

## Testing Decisions

**T01 · Abnahmegrenze.** Playwright prüft die für Spieler sichtbare Ausgabe über die echte Strecke aus Browser, Vue, manuell gepflegtem Fetch-Client, FastAPI und PostgreSQL. Die Abnahme umfasst alle Tabellenzeilen einschließlich der Bloodied-Grenzfälle. Die Tests ersetzen keine Antwort auf dieser Strecke und hängen weder von internen Komponentennamen noch von einer bestimmten Zahl an Datenbankabfragen ab.

| ID | Prüfung | Beobachtbares Ergebnis |
|---|---|---|
| T02 | Leere isolierte Datenbank migrieren, Mira laden und die Ansicht öffnen. | Name, Stufe, beide TP-Werte und der Balken stimmen mit SB2–SB3 überein. |
| T03 | Bei identischer Figur nur die aktuellen TP direkt in der Testdatenbank auf unbekannt, 0 und 42 setzen. Nach jeder Änderung neu öffnen. | SB4–SB6 stimmen jeweils mit der Tabelle überein. Name, Stufe und Maximum bleiben gleich. Die Fälle funktionieren unabhängig von ihrer Reihenfolge. |
| T03a | Die Spielansicht mit den Testständen SB10–SB12 erneut öffnen. | Bei 21/42 fehlt Bloodied. Bei 20/42 und 21/43 ist der Hinweis sichtbar. Die angezeigten Zahlen bleiben unverändert. |
| T04 | Als Gegenprobe einen abweichenden Wert wie 17 speichern und erneut öffnen. | 17 / 42 erscheint. Eine Erwartung von 31 / 42 würde scheitern. So fällt eine statische Anzeige der Beispielfigur auf. |
| T05 | API-Integration mit migriertem PostgreSQL prüfen. | Die Antwort hält den OpenAPI-Vertrag ein, einschließlich explizit unbekannter TP. Eine fehlende Figur liefert einen Fehler. Private Felder fehlen im Ergebnis. |
| T05a | Das OpenAPI-Schema des BFF automatisch mit dem Referenzstand vergleichen. | Eine Umbenennung des TP-Felds oder eine Änderung seiner Pflichtangabe oder Zulässigkeit von null wird sichtbar. Bei Abweichungen werden beide Seiten im selben Auftrag geprüft. |
| T05b | Dem Client eine Antwort mit fehlendem TP-Feld oder einem Text anstelle einer Zahl übergeben. | Beide Fälle führen zu einem Vertragsfehler. Nur ein expliziter JSON-Nullwert kennzeichnet unbekannte TP. Die Zahl 0 bleibt gültig. |
| T06 | Komponententests steuern den Feature-Port mit lokalen Testantworten. | Laden, fehlende Figur, technischer Fehler und ein erfolgreicher zweiter Versuch sind unterscheidbar. Bei einem Fehler erscheint kein fiktiver TP-Wert. |
| T07 | In Storybook und Browser die schmale und breite Darstellung sowie beide Modi und Sprachen vergleichen. Den Symbolwechsel mit und ohne reduzierte Bewegung prüfen. | Derselbe Spielstand bleibt lesbar. Sprach- und Moduswechsel verändern keine Werte. Mond und Sonne wechseln am selben Platz und respektieren die Bewegungseinstellung. Bei SB4 fehlt der Balken, bei SB5 ist er leer. Touch, Tastatur und Fokus funktionieren. |

**T08 · Aufteilung.** Die vollständige Zustandsmatrix wird auf Browser-Ebene abgenommen. API- und Komponententests sichern gezielt Vertrag, Fehler und Darstellung ab. Als Vorbild dienen die Mondwacht-Szenen SB2–SB6. Bisherige Prüfungen der HTML-Studie belegen nur das Verhalten der Vorschau. Ein App-E2E-Nachweis steht aus.

**G02 · Ausführung.** Im Entwicklungsbetrieb starten Frontend und BFF unabhängig über mise mit automatischem Neuladen und PostgreSQL in Compose. Storybook lässt sich separat mit lokalen Beispieldaten öffnen. Die Start- und Abnahmekriterien stehen in QA6. Vor W05 läuft dieselbe Browserabnahme zusätzlich gegen die drei Dienste im isolierten Compose-Projekt mit gebauten App-Images. Lokale, CI- und Staging-Ergebnisse werden getrennt dokumentiert.

## Out of Scope

- **O1** TP ändern, heilen, rasten, Werte ableiten oder einen Charakter bearbeiten. Die Plus- und Minustasten der HTML-Studie gehören nicht zur lesenden W03-Ansicht.
- **O2** Konten, Anmeldung, Besitzprüfung für mehrere Nutzer und Zugriff auf echte Charakterdaten.
- **O3** Offline-Speicherung, Synchronisation, Konfliktauflösung und Installation als PWA.
- **O4** Vollständiger Charakterbogen, weitere Spielwerte, Inventar, Wiki, Notizen und Bilder-Upload.
- **O5** Aufbau der allgemeinen Prüfinfrastruktur, VPS-Bestellung und Staging-Deployment. Die entsprechenden Nachweise bleiben W04 und W05 zugeordnet.

## Further Notes

**N1** W03 ist die bestehende Plan-ID. Dieser Entwurf beschreibt die Abnahme vor dem späteren Feature-Zuschnitt. Er erzeugt keine Tickets und dokumentiert keine erfolgte Implementierung.

**N2** Der Entwurf legt die Bedeutung der Antwort fest. Die genaue URL, die Auswahl der synthetischen Figur und das Fehlerformat bleiben beim technischen Zuschnitt zu konkretisieren.
