# Mira

Mobile Charakterverwaltung für private D&D-Gruppen. Spieler können ihren Papiercharakter übernehmen, ihn online sichern und am Tisch auch bei Verbindungsabbrüchen weiterspielen.

**Prototyp W03** · Der lesende [Charakterbogen W03](docs/delivery.md) zeigt Mira Thalwind, Stufe 5 und 42 maximale TP. Es folgen RK 16, Initiative +3 und Bewegung 35 Fuß sowie die sechs Attribute mit Modifikatoren. Die englische Ansicht zeigt 35 ft. Aktuelle TP, Balken und Kampfzustände bleiben dem Session-Modus vorbehalten.

Bei englischer Browsersprache startet die Ansicht auf Englisch, sonst auf Deutsch. In der Kopfzeile lassen sich Sprache und Dunkelmodus wechseln. Die Ansicht startet dunkel. Der Mond zeigt den dunklen Modus, die Sonne den hellen. Bei einem fehlgeschlagenen Abruf kannst du den Charakterbogen erneut laden.

App und Storybook verwenden dasselbe [SCSS-Theme](frontend/src/app/theme.scss). Dort liegen Schriftstile, Abstände, Radien, Fokus und beide Farbpaletten. Verwende die CSS-Variablen im lokalen SCSS der Komponenten. Die [UI-Entscheidung E6h](docs/adr/0001-foundation.md) beschreibt den Einsatz von Reka UI und Dart Sass.

Öffne nach L8 die [Theme-Übersicht in Storybook](http://127.0.0.1:6006/?path=/story/design-theme--overview) unter **Design → Theme → Übersicht**. Über die Kopfzeile kannst du Farben, Typografie, Abstände und Statusmeldungen in beiden Modi und Sprachen vergleichen.

## Planung

Die [Spezifikationen](specs/README.md) beschreiben Architektur, Regelsystem, Medien und das erste vertikale Feature F01 „Berechneten Charakterbogen anzeigen“. [ADR 0001–0008](docs/adr/0001-foundation.md) beschreiben die Zielarchitektur mit Fastify, Drizzle und gemeinsamen TypeScript-Paketen. Die folgenden Befehle gelten für den ausführbaren W03-Stand mit Python und FastAPI.

## Lokales Setup

Führe die Befehle in `dnd/mira-app/` aus. Voraussetzung sind mise und Docker Desktop mit laufender Linux-Engine und Compose. Die [mise-Konfiguration](mise.toml) legt Node, pnpm, Python und uv für dieses Projekt fest.

Das lokale Compose-Projekt heißt `mira-app-local`. PostgreSQL verwendet das Volume `mira-app-local_data`. Bei einem Wechsel des Projektnamens übernimmt Compose vorhandene Volumes nicht automatisch. Vor L3 einen benötigten Altbestand bei gestoppter Datenbank in das leere Zielvolume übertragen und die Kopie prüfen. Die automatisierten Tests verwenden eigene temporäre Projekte.

| ID | Schritt |
|---|---|
| L1 | Nach Prüfung der Konfiguration einmal `mise trust mise.toml`, dann `mise install` ausführen. Einzelbefehle wie `mise exec -- pnpm --version` verwenden die Projektversionen. |
| L1a | `mise run setup` installiert aus beiden Lockfiles in `frontend/node_modules` und `bff/.venv`. uv verwendet den Python-Interpreter aus mise. |
| L2 | Für eine dauerhafte lokale Datenbank [die Vorlage](.env.example) als `.env` anlegen und drei verschiedene Passwörter für `mira_app` (`MIRA_DB_PASSWORD`), `mira_migrator` (`MIRA_DB_MIGRATOR_PASSWORD`) und `postgres` (`MIRA_DB_ADMIN_PASSWORD`) setzen. Alternativ die Variablen in der Shell setzen. Alle drei Passwörter beim nächsten Start beibehalten. |
| L3 | `mise run db:up` startet PostgreSQL unter `postgresql://127.0.0.1:55432/mira` mit dem BFF-Benutzernamen `mira_app` und wartet auf Bereitschaft. `MIRA_DB_PORT` überschreibt den Port. |
| L4 | `mise run db:check` zeigt Datenbank, Login `mira_migrator`, aktive Rolle `mira_owner` und Version. |
| L5 | `mise run db:down` stoppt das Compose-Projekt. Das Datenvolume bleibt erhalten. |

Die [Datenbankrollen](docs/adr/0002-database-roles.md) entstehen nur beim ersten Start mit leerem Volume. Bei einem alten Volume mit dem Benutzer `mira` vor dem Wechsel die Daten sichern und in ein frisch eingerichtetes Volume ohne alte Eigentümer und Berechtigungen übertragen. Eine Änderung der `.env` ändert keine bestehenden Rollen oder Passwörter.

### Charakterbogen starten

**Wechsel von 0001–0004 oder `initial_overview`** · Die konsolidierte Initialmigration `initial_character_sheet` setzt eine leere Datenbank voraus. Für die früheren Revisionen gibt es keinen Upgrade-Pfad. Sichere benötigte Daten vor dem Wechsel. L5 behält das Volume. Für einen vollständigen Neustart mit ausschließlich entbehrlichen Testdaten löscht `docker compose down --volumes` in `dnd/mira-app/` das lokale Projekt einschließlich seines Datenvolumes. Starte danach bei L3.

Frontend und BFF gemeinsam aktualisieren. `GET /api/character` liefert den Initiativebonus als `initiativeBonus` (bisher `initiative`). Die UUID bleibt intern.

Nach L3 einmalig M1 und M2 ausführen. Anschließend L6 und L7 in getrennten Terminals starten. Die Datenbankwerte aus L2 werden nur für den BFF und die Datenbankwerkzeuge benötigt. Unter Windows muss der Docker-Desktop-Client im aktuellen PATH liegen.

| ID | Befehl | Ergebnis |
|---|---|---|
| M1 | `mise run db:migrate` | Alembic aktualisiert die Entwicklungsdatenbank. |
| M2 | `mise run db:seed` | Lädt Mira aus der Mondwacht-Vorlage, falls ihre feste UUID aus [mira.json](examples/mondwacht/mira.json) fehlt. Vorhandene Werte bleiben erhalten. |
| L6 | `mise run bff:dev` | FastAPI auf 127.0.0.1:8000 mit automatischem Neuladen. Unter Windows ersetzt der Entwicklungsstarter nur den Uvicorn-Prozess. |
| L7 | `mise run frontend:dev` | [Charakterbogen](http://127.0.0.1:5173) mit Hot Reload und Weiterleitung von `/api` an den BFF. |
| L8 | `mise run storybook:dev` | [Storybook](http://127.0.0.1:6006) mit lokalen Daten, unabhängig von L3, L6 und L7. |

### Lokal prüfen

| ID | Befehl | Umfang |
|---|---|---|
| Q1–Q4 | `mise run frontend:check` | Typen, ESLint mit Importgrenzen und Gegenproben und Prettier |
| Q5 | `mise run storybook:build` | Statische Storybook-Ausgabe |
| Q6–Q8 | `mise run bff:check` | Ruff, mypy und Import Linter |
| Q9a | `mise run test:unit` | Vitest und pytest ohne Datenbank |
| Q9b | `mise run test:integration` | Leere PostgreSQL-Datenbank, Migration, API, OpenAPI-Vergleich |
| Q10 | `mise run test:e2e` | Playwright über Vue, Fetch, FastAPI und PostgreSQL. Vor dem ersten Lauf `mise exec -- pnpm --dir frontend exec playwright install chromium` ausführen. |
| Q10a | `mise run test:stories` | Playwright startet Storybook auf Port 6006 und prüft die lokalen Szenen einschließlich Illustrationen. Port freihalten. Chromium wie in Q10 installieren. |

`mise run check` bündelt Q1–Q9b. Q10 und Q10a laufen separat. Q9b und Q10 benötigen Docker und starten pro Lauf eigene Compose-Projekte mit temporären Volumes. Die Entwicklungsserver müssen dafür nicht laufen.

Beide Browserprüfungen decken T07 mit je acht Kombinationen ab. Sie vergleichen den Charakterbogen bei 320 und 1280 Pixeln Breite in beiden Sprachen und beiden Modi. Die zusätzliche Abnahme gegen gebaute App-Images gemäß [G02](docs/delivery.md) steht vor W05 aus.

`GET /api/character` liefert ausschließlich die fest zugeordnete Beispielfigur. Der BFF meldet eine fehlende Figur mit 404 und `character_missing`, einen Datenbankfehler mit 503 und `unavailable`. Bei beabsichtigten Vertragsänderungen beide Seiten prüfen und die [OpenAPI-Referenz](bff/openapi.json) mit `mise exec -- uv run --directory bff python -m app.openapi` aktualisieren.

## Projektübersicht

| ID | Einstieg | Wofür |
|---|---|---|
| D1 | [Produkt und Abnahme](docs/product.md) | Nutzer, Umfang, Beispielszenarien und spätere Ausbaustufen |
| D2 | [Architekturentscheidungen](docs/adr/0001-foundation.md) | Stack, Verantwortlichkeiten und offene Entscheidungen |
| D3 | [Entwicklungsplan](docs/delivery.md) | Lieferreihenfolge, Infrastruktur und Regelpaket |
| D4 | [Glossar](docs/glossary.md) | Einheitliche Begriffe |
| D5 | [Agentenregeln](AGENTS.md) | Arbeitsweise und technische Anweisungen |
| D6 | [Mondwacht](examples/mondwacht/README.md) | Bestätigter Erstentwurf G05, Storyboards, Illustrationen und synthetische Beispielwerte |
| D7 | [Testanleitung](instructions/testing.md) und [Prüfmatrix](instructions/quality.md) | Testfälle auswählen, schreiben, prüfen und ausführen |
| D8 | [Spezifikationen](specs/README.md) | Liefergrenzen, fachliche Verträge, Abnahmen und offene Entscheidungen |

**Festgelegt**, **Vorschlag** und **Offen** unterscheiden Nutzerentscheidungen, Arbeitshypothesen und ausstehende Entscheidungen. Für Specs und ADRs gelten gemeinsame [Referenz-IDs](specs/README.md#referenz-ids).
