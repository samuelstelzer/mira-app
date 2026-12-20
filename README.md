# Mira

Mobile Charakterverwaltung für private D&D-Gruppen. Spieler können ihren Papiercharakter übernehmen, ihn online sichern und am Tisch auch bei Verbindungsabbrüchen weiterspielen.

**LA1 · Berechnete Übersicht** · Der [Builder](compendium/builder/) erzeugt drei synthetische Paketstände. Der Import erhält ältere Versionen. Das [Backend](backend/) liefert über [GET /api/character](specs/openapi.json) die Eingaben, Entscheidungen, Inventareinträge und aufgelösten Definitionen der fest konfigurierten Figur. Die Charakter-UUID bleibt intern. Der [Adapter](frontend/src/app/characterAdapter.ts) übersetzt die Antwort in fachliche Eingaben. Die Anwendungsschicht berechnet die Übersicht mit den Mechanics und verwendet das Ergebnis bei Sprachwechseln weiter.

**Referenzfigur** · Der lesende [Charakterbogen](ROADMAP.md) zeigt Mira Thalwind, Stufe 5 und 42 maximale TP. Es folgen RK 16, Initiative +3 und Bewegung 35 Fuß sowie die sechs Attribute mit Modifikatoren. Die englische Ansicht zeigt 35 ft. Aktuelle TP, Balken und Kampfzustände bleiben dem Session-Modus vorbehalten.

Bei englischer Browsersprache startet die Ansicht auf Englisch, sonst auf Deutsch. In der Kopfzeile lassen sich Sprache und Dunkelmodus wechseln. Die Ansicht startet dunkel. Der Mond zeigt den dunklen Modus, die Sonne den hellen. Bei einem fehlgeschlagenen Abruf kannst du den Charakterbogen erneut laden.

App und Storybook verwenden dasselbe [SCSS-Theme](frontend/src/app/theme.scss). Dort liegen Schriftstile, Abstände, Radien, Fokus und beide Farbpaletten. Verwende die CSS-Variablen im lokalen SCSS der Komponenten. Die [UI-Entscheidung E6h](docs/adr/README.md) beschreibt den Einsatz von Reka UI und Dart Sass.

Öffne nach L8 die [Theme-Übersicht in Storybook](http://127.0.0.1:6006/?path=/story/design-theme--overview) unter **Design → Theme → Übersicht**. Über die Kopfzeile kannst du Farben, Typografie, Abstände und Statusmeldungen in beiden Modi und Sprachen vergleichen.

## Planung

Die [Spezifikationen](specs/README.md) beschreiben Architektur, Regelsystem, Medien und das erste vertikale Feature F01 „Berechneten Charakterbogen anzeigen“. [ADR 0001–0009](docs/adr/README.md) beschreiben die Zielarchitektur mit Fastify, Drizzle und gemeinsamen TypeScript-Paketen sowie die Produktversionierung.

See [local setup](docs/development/start.md), [database operations](docs/development/database.md) and [quality checks](docs/development/quality.md).
