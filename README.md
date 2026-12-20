# Mira

Mobile Charakterverwaltung für private D&D-Gruppen. Spieler können ihren Papiercharakter übernehmen, ihn online sichern und am Tisch auch bei Verbindungsabbrüchen weiterspielen.

**LA1 · Berechnete Übersicht** · Der [Builder](compendium/builder/) erzeugt drei synthetische Paketstände. Der Import erhält ältere Versionen. Das [Backend](backend/) liefert über [GET /api/character](specs/openapi.json) die Eingaben, Entscheidungen, Inventareinträge und aufgelösten Definitionen der fest konfigurierten Figur. Die Charakter-UUID bleibt intern. Der [Adapter](frontend/src/app/characterAdapter.ts) übersetzt die Antwort in fachliche Eingaben. Die Anwendungsschicht berechnet die Übersicht mit den Mechanics und verwendet das Ergebnis bei Sprachwechseln weiter.

**Referenzfigur** · Der lesende [Charakterbogen](docs/delivery.md) zeigt Mira Thalwind, Stufe 5 und 42 maximale TP. Es folgen RK 16, Initiative +3 und Bewegung 35 Fuß sowie die sechs Attribute mit Modifikatoren. Die englische Ansicht zeigt 35 ft. Aktuelle TP, Balken und Kampfzustände bleiben dem Session-Modus vorbehalten.

Bei englischer Browsersprache startet die Ansicht auf Englisch, sonst auf Deutsch. In der Kopfzeile lassen sich Sprache und Dunkelmodus wechseln. Die Ansicht startet dunkel. Der Mond zeigt den dunklen Modus, die Sonne den hellen. Bei einem fehlgeschlagenen Abruf kannst du den Charakterbogen erneut laden.

App und Storybook verwenden dasselbe [SCSS-Theme](frontend/src/app/theme.scss). Dort liegen Schriftstile, Abstände, Radien, Fokus und beide Farbpaletten. Verwende die CSS-Variablen im lokalen SCSS der Komponenten. Die [UI-Entscheidung E6h](docs/adr/0001-foundation.md) beschreibt den Einsatz von Reka UI und Dart Sass.

Öffne nach L8 die [Theme-Übersicht in Storybook](http://127.0.0.1:6006/?path=/story/design-theme--overview) unter **Design → Theme → Übersicht**. Über die Kopfzeile kannst du Farben, Typografie, Abstände und Statusmeldungen in beiden Modi und Sprachen vergleichen.

## Planung

Die [Spezifikationen](specs/README.md) beschreiben Architektur, Regelsystem, Medien und das erste vertikale Feature F01 „Berechneten Charakterbogen anzeigen“. [ADR 0001–0009](docs/adr/0001-foundation.md) beschreiben die Zielarchitektur mit Fastify, Drizzle und gemeinsamen TypeScript-Paketen sowie die Produktversionierung.

## Lokales Setup

Führe die Befehle in `dnd/mira-app/` aus. Für den Workspace genügt mise. [mise.toml](mise.toml) legt Node und pnpm fest. Der [Katalog](pnpm-workspace.yaml) enthält alle direkten Paketversionen im Workspace. Für die lokale Datenbank und die isolierten Q9b-Prüfungen wird zusätzlich Docker Desktop mit laufender Linux-Engine und Compose benötigt.

Das lokale Compose-Projekt heißt standardmäßig `mira-app-local`. PostgreSQL verwendet dann das Volume `mira-app-local_data`. Die [Datenbankrollen](docs/adr/0002-database-roles.md) entstehen nur beim ersten Start mit leerem Volume. Eine Änderung der `.env` ändert keine bestehenden Rollen oder Passwörter.

**Wechsel von W03 zu LA-K** · W03-Volumes enthalten keinen Importzugang und schalten die Rolle automatisch um. Das W03-Volume unverändert lassen und keine Datenverzeichnisse daraus übernehmen. Vor L3 für LA-K einen neuen `COMPOSE_PROJECT_NAME` und bei Parallelbetrieb einen freien `MIRA_DB_PORT` setzen. Den Projektnamen für L3–L5 beibehalten. So startet LA-K mit einem eigenen leeren Volume.

| ID | Schritt |
|---|---|
| L1 | Nach Prüfung der Konfiguration einmal `mise trust mise.toml`, dann `mise install` ausführen. Einzelbefehle wie `mise exec -- pnpm --version` verwenden die Projektversionen. |
| L1a | `mise run dependencies` installiert alle Workspace-Projekte mit `pnpm install --frozen-lockfile` aus dem [gemeinsamen Lockfile](pnpm-lock.yaml). |
| L2 | Für eine dauerhafte lokale Datenbank [die Vorlage](.env.example) als `.env` anlegen und vier verschiedene Passwörter für `mira_app` (`MIRA_DB_PASSWORD`), `mira_migrator` (`MIRA_DB_MIGRATOR_PASSWORD`), `mira_importer` (`MIRA_DB_IMPORTER_PASSWORD`) und `postgres` (`MIRA_DB_ADMIN_PASSWORD`) setzen. Alternativ die Variablen in der Shell setzen. Alle vier Passwörter beim nächsten Start beibehalten. |
| L3 | `mise run db:up` startet PostgreSQL unter `postgresql://127.0.0.1:55432/mira` mit dem BFF-Benutzernamen `mira_app` und wartet auf Bereitschaft. `MIRA_DB_PORT` überschreibt den Port. |
| L4 | `mise run db:check` aktiviert ausdrücklich `mira_owner` und zeigt Datenbank, Login `mira_migrator`, aktive Rolle `mira_owner` und Version. |
| L4a | Nach L1a und L4 in einer separaten Shell nur `MIRA_DB_MIGRATOR_PASSWORD` aus L2 und bei Bedarf denselben `MIRA_DB_PORT` wie in L3 setzen. `mise run db:migrate` wendet die geprüften Migrationen auf `mira` unter `127.0.0.1` an. Der Prozess liest keine `.env`. |
| L5 | `mise run db:down` stoppt das Compose-Projekt. Das Datenvolume bleibt erhalten. |

**L4b · Schema ändern** Nach Änderungen am [Drizzle-Schema](backend/infrastructure/database/schema.ts) mit `mise run db:generate` SQL erzeugen. Die [Migrationen](backend/infrastructure/database/migrations/) prüfen, Spaltenrechte explizit ergänzen und mit den Metadaten versionieren. Die [isolierte Rückmigration](backend/infrastructure/database/__tests__/rollback.sql) und Q9b mitführen. L4a setzt beim ersten Lauf eine leere Datenbank mit den Rollen aus L3 voraus. Der Befehl enthält keinen Reset und startet weder Import noch Seed.

**L4c · Ziel prüfen** Beim ersten Lauf verhindern auch Funktionen oder Typen in `public` die Migration. Bei Wiederholung müssen die Mira-Schemas und die fünf Basistabellen einschließlich Journal und ab `0002` die drei Kontexttabellen sowie ab `0003` beide Homebrew-Tabellen und ab `0004` die Tabellen `app.characters` und `app.items` vorhanden sein. Die Tabellen müssen `mira_owner` gehören. Zeitstempel und SQL-Hashes der Journalzeilen müssen in Reihenfolge zu den versionierten Migrationen passen. Ab `0001` muss die Installationsfunktion als `SECURITY DEFINER` unter `mira_owner` vorhanden sein. Ein leeres oder abweichendes Journal führt zum Abbruch. Auch nach einem abgebrochenen Erstlauf zuerst Ziel, Bestand und Migrationsdateien prüfen. Vorhandene Volumes erhalten.

### Frontend und Storybook starten

Für die App zuerst L4f und L6 ausführen. Storybook benötigt nur L1a. L6 und L7 in getrennten Shells starten. Bei abweichendem API-Port denselben Wert in `PORT` für L6 und `MIRA_API_PORT` für L7 verwenden. Der Vite-Proxy leitet `/api` an den lokalen BFF weiter.

| ID | Befehl | Ergebnis |
|---|---|---|
| L7 | `mise run frontend:dev` | [Vue](http://127.0.0.1:5173) mit Hot Reload. Lädt die berechnete Übersicht mit dem BFF aus L6. |
| L8 | `mise run storybook:dev` | [Storybook](http://127.0.0.1:6006) mit lokalen Szenen, ohne Datenbank. |

### Synthetisches Regelpaket bauen

Nach L1a pro Aufruf genau einen Stand auswählen. Alle drei enthalten den Standardregelsatz 2024 mit GR01 und dem Standardwert 20. Der Builder prüft die Verweise innerhalb des ausgewählten Bestands.

**K1c · Schlüssel** Verwende für Namensraum, Typ und Eintragsschlüssel [kebab-case ohne UUID](specs/compendium/sources.md#q117--namensräume-je-regelsammlung). Jede Zaubergewährung eines Gegenstands braucht einen eigenen `key` in `camelCase`, etwa `moonBeam` oder `moonBeam2`. Das gemeinsame `ItemDataSchema` prüft die Schreibweise und die Eindeutigkeit je Gegenstand auch für eigenständige Daten.

| ID | Befehl und Quellen | Ausgabe unter `compendium/dist/` |
|---|---|---|
| K1a | `mise run builder:build A` mit [Stand A](compendium/sources/core/) | `core-A.json` und `core-A.sha256`. Moonbeam heißt „Silberlicht“. |
| K1b | `mise run builder:build B` mit [Teststand B](compendium/fixtures/b/sources/core/) | `core-B.json` und `core-B.sha256`. Moonbeam heißt „Mondschein“. Nur B enthält Glimmer. |
| K1d | `mise run builder:build C` mit [Stand C](compendium/fixtures/c/sources/core/) | `core-C.json` und `core-C.sha256`. Enthält Herkunft, Klasse, Talent, Rüstungen und die vier Grundregeln für LA1. |

**K6 · Formatvertrag** · Das [feste Beispiel A](compendium/fixtures/core-a.json) und sein [separater Sollwert](compendium/fixtures/core-a.sha256) sind unabhängig vom Build verfügbar. [ADR 0005](docs/adr/0005-compendium.md#paketformat-in-la-k) beschreibt die Felder und die exakten Hash-Eingaben. Ein Build ändert weder Beispiel noch Sollwert.

### Regelpaket installieren

**L4d · Import als DB21** Nach L4a und K1a in einer separaten Shell nur `MIRA_DB_IMPORTER_PASSWORD` aus L2 und gegebenenfalls den Port aus L3 setzen. Im Repo-Root `mise run import-compendium compendium/dist/core-A.json` ausführen. Für B nach K1b den Pfad `compendium/dist/core-B.json` übergeben. Der Aufruf liest genau ein JSON-Artefakt und benötigt keine Quellen, Prüfsummendatei oder `.env`.

**L4e · Regelkontext als DB19** Nach L4d mit A die Shell aus L4a verwenden. `mise run db:seed` wählt für Miras feste synthetische Kontext-UUID `core` in Version A und Standard 2024. Der Seed legt im selben Schritt den synthetischen Schild mit Moonbeam an. Eine vorhandene Definition behält ihre Revision und wird erneut im Kontext geprüft. Ein optionales Argument bezeichnet die gewünschte Paketversion. Nach Installation von B führt `mise run db:seed B` bei bestehender Auswahl A zum Konflikt. Ein identischer Lauf prüft die Auswahl und belässt den Änderungsstand. Fehlende Pflichtziele brechen die Transaktion ab. Der Leseport verwendet ausschließlich DB20 (`MIRA_DB_PASSWORD`) und den Port aus L3.

**L4f · LA1 vorbereiten** Nach L4a in einem eigenen, frischen Compose-Projekt K1d ausführen. In der DB21-Shell aus L4d `mise run import-compendium compendium/dist/core-C.json` ausführen. In der DB19-Shell aus L4a mit `mise run db:seed-character T02` die Referenzfigur und ihren eigenen Kontext anlegen. A, B und der Schild-Seed L4e sind für LA1 entbehrlich. Andere Testfälle nur in getrennten Testumgebungen vorbereiten. Bestehende Datenbanken und Auswahlen erhalten.

**L6 · BFF starten** Nach L4f in einer eigenen Shell ausschließlich `MIRA_DB_PASSWORD` für DB20 und gegebenenfalls den Port aus L3 setzen. Mit `mise run backend:dev` den [Abruf](http://127.0.0.1:3000/api/character) starten. Der Start führt keine Migration, Installation oder Seed-Ausführung aus. Fehlende Figur (404), ungültiger Bestand (500) und nicht verfügbare Datenquelle (503) haben getrennte Fehlercodes.

**K7 · Wiederholung** Derselbe Stand mit identischen Bytes bleibt unverändert. Andere Bytes unter demselben Namensraum und derselben Version führen zum Versionskonflikt. In diesem Fall eine neue Version bauen. Bei Fehlerstatus den Ablauf stoppen. Der Import migriert nichts und trifft keine Paketauswahl.

### Lokal prüfen

| ID | Befehl | Umfang |
|---|---|---|
| Q1–Q4 | `mise run frontend:check` | vue-tsc, ESLint, Importproben und Prettier |
| QA4a | `mise run frontend:build` | Statische Vue-Ausgabe mit den Mondwacht-Bildern |
| Q5 | `mise run storybook:build` | Statische Storybook-Ausgabe |
| Q6–Q8 | `mise run backend:check` | tsc, ESLint, typisierte Importproben und Prettier |
| K2 | `mise run schema:test` | Vitest für Eintragsformen, eigenständige Gegenstandsdaten und typisierte Verweise |
| K1 | `mise run builder:test` | Vitest für Quellen, Manifest, Ziele, Inhalts-Hashes und reproduzierbare Artefakte einschließlich K6 |
| K10 | `mise run schema:check` und `mise run builder:check` | Je Paket tsc, ESLint, Importproben und Prettier |
| GM2 | `mise run creature:test`, `mise run character:test`, `mise run mechanics:check` | [Kreaturenregeln](mechanics/creature/), [Gesamtberechnung](mechanics/character/) samt Quellen, Reinheit und Importgrenzen |
| Q9a | `mise run test:unit` | Vue-Tests mit Vitest |
| Q9a-I | `mise run backend:test` | Vitest für das feste Beispiel A, Fehlerfälle, Installation, Regelkontext und Homebrew am Port sowie Charakterabruf, HTTP-Fehler und OpenAPI |
| Q9b | `mise run test:roles` | DB17–DB21 auf frischem PostgreSQL mit Docker Compose und PowerShell 7.4 oder neuer |
| Q9b-M | `mise run test:migration` | Nach L1a mit denselben Voraussetzungen wie Q9b. Vorwärts, Wiederholung, Rückweg und erneute Migration, SQL-Invarianten und Spaltenrechte mit echten Logins |
| Q9b-I | `mise run test:import` | Wie Q9b-M mit frischem PostgreSQL. Migriert, baut A, B und C jeweils zweimal und prüft den separaten Import einschließlich Wiederholung, Konflikt und Rollback. Prüft L4e und den DB20-Leseport vor und nach Installation von B. Der LA1-Teil prüft Charakter-Seed, Wiederholung, Konflikt, Rollback und Abruf über Fastify mit DB20. Die Schilde liefern „Silberlicht“ in A und „Mondschein“ in B. Glimmer ist nur in B verfügbar. |
| Q10 | `mise run test:e2e` | Gebaute App über Playwright, Fastify und PostgreSQL. Voraussetzungen wie Q9b und Chromium wie Q10a. Ports 13000 und 14173 freihalten. Optional einen einzelnen Fall angeben, etwa `mise run test:e2e E2`. |
| Q10a | `mise run test:stories` | Playwright startet Storybook auf Port 6006. Port freihalten und bei Bedarf vorher `mise exec -- pnpm --dir frontend exec playwright install chromium` ausführen. |

`mise run check` bündelt die obigen Prüfungen außer Q9b, Q9b-M, Q9b-I, Q10 und Q10a. Die Datenbankprüfungen erzeugen eigene Testpasswörter und nutzen `.env.example`, einen zufälligen lokalen Port und je ein eigenes Compose-Projekt. Sie entfernen anschließend ihre Container, ihr Netzwerk und ihr Volume. L2 entfällt. Für die Rollenprobe allein genügt auch `pwsh -NoProfile -File db/test-roles.ps1` mit Docker Compose im Repo-Root ohne L1a. Die [Prüfmatrix](instructions/quality.md) führt fehlende Nachweise getrennt.

**Q10 · Isolation** Für T02, E1, E2, E3, STR9, T03, T04, missing und T14 jeweils ein neues Compose-Projekt verwenden. Der [Testaufbau](frontend/e2e/test-app.ps1) migriert, importiert C und bereitet den Fall vor. Erst danach starten die Webserver. Der BFF liest ausschließlich über DB20. Nach dem Neuladen vergleicht der Test die gespeicherten Zeilen einschließlich `xmin` mit dem Ausgangszustand. Die lokale Datenbank aus L3 bleibt unberührt.

**K2 · Einträge prüfen** · Importiere über `@mira/compendium-schema`. `isEntry(value)` prüft die Struktur und grenzt den Typ auf `Entry` ein. Stand C ergänzt GR01 um GR04, GR05 und GR06 sowie Spezies, Hintergrund, Klasse, Talent, Rüstungsformeln und Ausrüstungsboni. A und B verwenden weiter GR01 allein. Für eigenständige Gegenstandsdaten prüft `Value.Check(ItemDataSchema, data)` aus `typebox/value` dieselbe Form ohne Metadaten.

**K10 · Verweise** · `extractReferences` erhält den geprüften Eintrag oder die geprüften Gegenstandsdaten. Bei Paketeinträgen vor `isEntry` und `extractReferences` die Felder `contentHash` und `schemaVersion` abtrennen. Jeder Verweis enthält `targetId`, `expectedType` und `relationship`. Der Verbraucher prüft Verfügbarkeit und Zieltyp. Eine Vorlagen-ID bleibt außerhalb der fachlichen Daten gemäß [Q205](specs/compendium/sources.md). Im Backend dürfen der [Artefaktadapter](backend/infrastructure/compendium/artifact.ts) und der [Homebrew-Adapter](backend/infrastructure/compendium/homebrew.ts) über den öffentlichen Paketnamen zugreifen. Der ESLint-Alias im Frontend dient ausschließlich der Prüfung verbotener Zugriffe.

**W03** · Die [Browserfälle](frontend/e2e/w03/) und der [OpenAPI-Vertrag](specs/w03/openapi.json) dokumentieren den alten Stand. Die App-Fälle sind von der Testsuche ausgenommen. Die [aktive Browserprüfung](frontend/e2e/app.spec.ts) verwendet fachliche Eingaben und prüft die sichtbaren Vergleichswerte.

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
