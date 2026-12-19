# Mira

Mobile Charakterverwaltung für private D&D-Gruppen. Spieler können ihren Papiercharakter übernehmen, ihn online sichern und am Tisch auch bei Verbindungsabbrüchen weiterspielen.

**Stand LA-K · Vorbereitung** · Vue und Storybook sind mit lokalen Beispielen prüfbar. Das [Backend](backend/) enthält die TypeScript-Prüfung der Importgrenzen. Es gibt noch keinen Server, keine Migrationen und keinen durchgängigen Abruf. Die folgenden Werte beschreiben die [W03-Referenz](specs/2026-12-14_W03_character-play-view.md).

**Prototyp W03** · Der lesende [Charakterbogen W03](docs/delivery.md) zeigt Mira Thalwind, Stufe 5 und 42 maximale TP. Es folgen RK 16, Initiative +3 und Bewegung 35 Fuß sowie die sechs Attribute mit Modifikatoren. Die englische Ansicht zeigt 35 ft. Aktuelle TP, Balken und Kampfzustände bleiben dem Session-Modus vorbehalten.

Bei englischer Browsersprache startet die Ansicht auf Englisch, sonst auf Deutsch. In der Kopfzeile lassen sich Sprache und Dunkelmodus wechseln. Die Ansicht startet dunkel. Der Mond zeigt den dunklen Modus, die Sonne den hellen. Bei einem fehlgeschlagenen Abruf kannst du den Charakterbogen erneut laden.

App und Storybook verwenden dasselbe [SCSS-Theme](frontend/src/app/theme.scss). Dort liegen Schriftstile, Abstände, Radien, Fokus und beide Farbpaletten. Verwende die CSS-Variablen im lokalen SCSS der Komponenten. Die [UI-Entscheidung E6h](docs/adr/0001-foundation.md) beschreibt den Einsatz von Reka UI und Dart Sass.

Öffne nach L8 die [Theme-Übersicht in Storybook](http://127.0.0.1:6006/?path=/story/design-theme--overview) unter **Design → Theme → Übersicht**. Über die Kopfzeile kannst du Farben, Typografie, Abstände und Statusmeldungen in beiden Modi und Sprachen vergleichen.

## Planung

Die [Spezifikationen](specs/README.md) beschreiben Architektur, Regelsystem, Medien und das erste vertikale Feature F01 „Berechneten Charakterbogen anzeigen“. [ADR 0001–0008](docs/adr/0001-foundation.md) beschreiben die Zielarchitektur mit Fastify, Drizzle und gemeinsamen TypeScript-Paketen.

## Lokales Setup

Führe die Befehle in `dnd/mira-app/` aus. Für den Workspace genügt mise. [mise.toml](mise.toml) legt Node und pnpm fest. Der [Katalog](pnpm-workspace.yaml) enthält alle direkten Paketversionen für die beiden Projekte. Nur für die getrennten Datenbankbefehle L2–L5 wird zusätzlich Docker Desktop mit laufender Linux-Engine und Compose benötigt.

Das lokale Compose-Projekt heißt `mira-app-local`. PostgreSQL verwendet das Volume `mira-app-local_data`. Bei einem Wechsel des Projektnamens übernimmt Compose vorhandene Volumes nicht automatisch. Vor L3 einen benötigten Altbestand bei gestoppter Datenbank in das leere Zielvolume übertragen und die Kopie prüfen.

| ID | Schritt |
|---|---|
| L1 | Nach Prüfung der Konfiguration einmal `mise trust mise.toml`, dann `mise install` ausführen. Einzelbefehle wie `mise exec -- pnpm --version` verwenden die Projektversionen. |
| L1a | `mise run setup` installiert beide Projekte mit `pnpm install --frozen-lockfile` aus dem [gemeinsamen Lockfile](pnpm-lock.yaml). |
| L2 | Für eine dauerhafte lokale Datenbank [die Vorlage](.env.example) als `.env` anlegen und drei verschiedene Passwörter für `mira_app` (`MIRA_DB_PASSWORD`), `mira_migrator` (`MIRA_DB_MIGRATOR_PASSWORD`) und `postgres` (`MIRA_DB_ADMIN_PASSWORD`) setzen. Alternativ die Variablen in der Shell setzen. Alle drei Passwörter beim nächsten Start beibehalten. |
| L3 | `mise run db:up` startet PostgreSQL unter `postgresql://127.0.0.1:55432/mira` mit dem BFF-Benutzernamen `mira_app` und wartet auf Bereitschaft. `MIRA_DB_PORT` überschreibt den Port. |
| L4 | `mise run db:check` zeigt Datenbank, Login `mira_migrator`, aktive Rolle `mira_owner` und Version. |
| L5 | `mise run db:down` stoppt das Compose-Projekt. Das Datenvolume bleibt erhalten. |

Die [Datenbankrollen](docs/adr/0002-database-roles.md) entstehen nur beim ersten Start mit leerem Volume. Bei einem alten Volume mit dem Benutzer `mira` vor dem Wechsel die Daten sichern und in ein frisch eingerichtetes Volume ohne alte Eigentümer und Berechtigungen übertragen. Eine Änderung der `.env` ändert keine bestehenden Rollen oder Passwörter.

### Frontend und Storybook starten

Nach L1a lassen sich beide Befehle unabhängig voneinander ausführen. Für die Spielansicht mit synthetischen Daten L8 verwenden.

| ID | Befehl | Ergebnis |
|---|---|---|
| L7 | `mise run frontend:dev` | [Vue](http://127.0.0.1:5173) mit Hot Reload. Der W03-Client kann ohne API keinen Spielstand laden. |
| L8 | `mise run storybook:dev` | [Storybook](http://127.0.0.1:6006) mit lokalen Szenen, ohne Datenbank. |

### Lokal prüfen

| ID | Befehl | Umfang |
|---|---|---|
| Q1–Q4 | `mise run frontend:check` | vue-tsc, ESLint, Importproben und Prettier |
| QA4a | `mise run frontend:build` | Statische Vue-Ausgabe mit den Mondwacht-Bildern |
| Q5 | `mise run storybook:build` | Statische Storybook-Ausgabe |
| Q6–Q8 | `mise run backend:check` | tsc, ESLint, typisierte Importproben und Prettier |
| Q9a | `mise run test:unit` | Vue-Tests mit Vitest |
| Q10a | `mise run test:stories` | Playwright startet Storybook auf Port 6006. Port freihalten und bei Bedarf vorher `mise exec -- pnpm --dir frontend exec playwright install chromium` ausführen. |

`mise run check` bündelt die obigen Prüfungen außer Q10a. Für alle genügt L1a mit den jeweiligen Browser-Voraussetzungen. Die [Prüfmatrix](instructions/quality.md) führt fehlende Nachweise getrennt.

**W03** · Die [Browserfälle](frontend/e2e/w03/) und der [OpenAPI-Vertrag](specs/w03/openapi.json) dokumentieren den alten Stand. Die App-Fälle sind von der Testsuche ausgenommen. Q9b für PostgreSQL und den neuen Vertrag sowie Q10 für Browser, Backend und PostgreSQL stehen noch aus. Der vollständige Leseweg folgt mit LA1.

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
