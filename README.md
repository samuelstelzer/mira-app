# Mira

Mobile Charakterverwaltung für private D&D-Gruppen. Spieler können ihren Papiercharakter übernehmen, ihn online sichern und am Tisch auch bei Verbindungsabbrüchen weiterspielen.

**Stand LA-K · Vorbereitung** · Vue und Storybook sind mit lokalen Beispielen prüfbar. Das [Backend](backend/) enthält die TypeScript-Prüfung der Importgrenzen. Der [Builder](compendium/builder/) erzeugt mit dem [Schemapaket](compendium/schema/) zwei synthetische Paketstände. Es gibt noch keinen Server, keine Migrationen und keinen durchgängigen Abruf. Die folgenden Werte beschreiben die [W03-Referenz](specs/2026-12-14_W03_character-play-view.md).

**Prototyp W03** · Der lesende [Charakterbogen W03](docs/delivery.md) zeigt Mira Thalwind, Stufe 5 und 42 maximale TP. Es folgen RK 16, Initiative +3 und Bewegung 35 Fuß sowie die sechs Attribute mit Modifikatoren. Die englische Ansicht zeigt 35 ft. Aktuelle TP, Balken und Kampfzustände bleiben dem Session-Modus vorbehalten.

Bei englischer Browsersprache startet die Ansicht auf Englisch, sonst auf Deutsch. In der Kopfzeile lassen sich Sprache und Dunkelmodus wechseln. Die Ansicht startet dunkel. Der Mond zeigt den dunklen Modus, die Sonne den hellen. Bei einem fehlgeschlagenen Abruf kannst du den Charakterbogen erneut laden.

App und Storybook verwenden dasselbe [SCSS-Theme](frontend/src/app/theme.scss). Dort liegen Schriftstile, Abstände, Radien, Fokus und beide Farbpaletten. Verwende die CSS-Variablen im lokalen SCSS der Komponenten. Die [UI-Entscheidung E6h](docs/adr/0001-foundation.md) beschreibt den Einsatz von Reka UI und Dart Sass.

Öffne nach L8 die [Theme-Übersicht in Storybook](http://127.0.0.1:6006/?path=/story/design-theme--overview) unter **Design → Theme → Übersicht**. Über die Kopfzeile kannst du Farben, Typografie, Abstände und Statusmeldungen in beiden Modi und Sprachen vergleichen.

## Planung

Die [Spezifikationen](specs/README.md) beschreiben Architektur, Regelsystem, Medien und das erste vertikale Feature F01 „Berechneten Charakterbogen anzeigen“. [ADR 0001–0008](docs/adr/0001-foundation.md) beschreiben die Zielarchitektur mit Fastify, Drizzle und gemeinsamen TypeScript-Paketen.

## Lokales Setup

Führe die Befehle in `dnd/mira-app/` aus. Für den Workspace genügt mise. [mise.toml](mise.toml) legt Node und pnpm fest. Der [Katalog](pnpm-workspace.yaml) enthält alle direkten Paketversionen im Workspace. Nur für die getrennten Datenbankbefehle L2–L5 wird zusätzlich Docker Desktop mit laufender Linux-Engine und Compose benötigt.

Das lokale Compose-Projekt heißt standardmäßig `mira-app-local`. PostgreSQL verwendet dann das Volume `mira-app-local_data`. Die [Datenbankrollen](docs/adr/0002-database-roles.md) entstehen nur beim ersten Start mit leerem Volume. Eine Änderung der `.env` ändert keine bestehenden Rollen oder Passwörter.

**Wechsel von W03 zu LA-K** · W03-Volumes enthalten keinen Importzugang und schalten die Rolle automatisch um. Das W03-Volume unverändert lassen und keine Datenverzeichnisse daraus übernehmen. Vor L3 für LA-K einen neuen `COMPOSE_PROJECT_NAME` und bei Parallelbetrieb einen freien `MIRA_DB_PORT` setzen. Den Projektnamen für L3–L5 beibehalten. So startet LA-K mit einem eigenen leeren Volume.

| ID | Schritt |
|---|---|
| L1 | Nach Prüfung der Konfiguration einmal `mise trust mise.toml`, dann `mise install` ausführen. Einzelbefehle wie `mise exec -- pnpm --version` verwenden die Projektversionen. |
| L1a | `mise run setup` installiert alle Workspace-Projekte mit `pnpm install --frozen-lockfile` aus dem [gemeinsamen Lockfile](pnpm-lock.yaml). |
| L2 | Für eine dauerhafte lokale Datenbank [die Vorlage](.env.example) als `.env` anlegen und vier verschiedene Passwörter für `mira_app` (`MIRA_DB_PASSWORD`), `mira_migrator` (`MIRA_DB_MIGRATOR_PASSWORD`), `mira_importer` (`MIRA_DB_IMPORTER_PASSWORD`) und `postgres` (`MIRA_DB_ADMIN_PASSWORD`) setzen. Alternativ die Variablen in der Shell setzen. Alle vier Passwörter beim nächsten Start beibehalten. |
| L3 | `mise run db:up` startet PostgreSQL unter `postgresql://127.0.0.1:55432/mira` mit dem BFF-Benutzernamen `mira_app` und wartet auf Bereitschaft. `MIRA_DB_PORT` überschreibt den Port. |
| L4 | `mise run db:check` aktiviert ausdrücklich `mira_owner` und zeigt Datenbank, Login `mira_migrator`, aktive Rolle `mira_owner` und Version. |
| L5 | `mise run db:down` stoppt das Compose-Projekt. Das Datenvolume bleibt erhalten. |

### Frontend und Storybook starten

Nach L1a lassen sich beide Befehle unabhängig voneinander ausführen. Für die Spielansicht mit synthetischen Daten L8 verwenden.

| ID | Befehl | Ergebnis |
|---|---|---|
| L7 | `mise run frontend:dev` | [Vue](http://127.0.0.1:5173) mit Hot Reload. Der W03-Client kann ohne API keinen Spielstand laden. |
| L8 | `mise run storybook:dev` | [Storybook](http://127.0.0.1:6006) mit lokalen Szenen, ohne Datenbank. |

### Synthetisches Regelpaket bauen

Nach L1a pro Aufruf genau einen Stand auswählen. Beide enthalten den Standardregelsatz 2024 mit GR01 und dem Standardwert 20. Der Builder prüft die Verweise innerhalb des ausgewählten Bestands.

**K1c · Schlüssel** Verwende für Namensraum, Typ und Eintragsschlüssel [kebab-case ohne UUID](specs/compendium/sources.md#q117--namensräume-je-regelsammlung). Jede Zaubergewährung eines Gegenstands braucht einen eigenen `key` in `camelCase`, etwa `moonBeam` oder `moonBeam2`. Das gemeinsame `ItemDataSchema` prüft die Schreibweise und die Eindeutigkeit je Gegenstand auch für eigenständige Daten.

| ID | Befehl und Quellen | Ausgabe unter `compendium/dist/` |
|---|---|---|
| K1a | `mise run builder:build A` mit [Stand A](compendium/sources/core/) | `core-A.json` und `core-A.sha256`. Moonbeam heißt „Silberlicht“. |
| K1b | `mise run builder:build B` mit [Teststand B](compendium/fixtures/b/sources/core/) | `core-B.json` und `core-B.sha256`. Moonbeam heißt „Mondschein“. Nur B enthält Glimmer. |

**K6 · Formatvertrag** · Das [feste Beispiel A](compendium/fixtures/core-a.json) und sein [separater Sollwert](compendium/fixtures/core-a.sha256) sind unabhängig vom Build verfügbar. [ADR 0005](docs/adr/0005-compendium.md#paketformat-in-la-k) beschreibt die Felder und die exakten Hash-Eingaben. Ein Build ändert weder Beispiel noch Sollwert.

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
| Q9a | `mise run test:unit` | Vue-Tests mit Vitest |
| Q9b | `mise run test:roles` | DB17–DB21 auf frischem PostgreSQL mit Docker Compose und PowerShell 7.4 oder neuer |
| Q10a | `mise run test:stories` | Playwright startet Storybook auf Port 6006. Port freihalten und bei Bedarf vorher `mise exec -- pnpm --dir frontend exec playwright install chromium` ausführen. |

`mise run check` bündelt die obigen Prüfungen außer Q9b und Q10a. Für Q9b genügt auch `pwsh -NoProfile -File db/test-roles.ps1` mit Docker Compose im Repo-Root. Der Lauf erzeugt eigene Testpasswörter, nutzt `.env.example`, einen zufälligen lokalen Port und ein eigenes Compose-Projekt. Er entfernt anschließend seine Container, sein Netzwerk und sein Volume. L1a und L2 sind dafür entbehrlich. Die [Prüfmatrix](instructions/quality.md) führt fehlende Nachweise getrennt.

**K2 · Einträge prüfen** · Importiere über `@mira/compendium-schema`. `isEntry(value)` prüft die Struktur und grenzt den Typ auf `Entry` ein. Unterstützt sind der Standardregelsatz mit Edition, GR01 mit numerischem `default`, Zauber mit deutschem Namen und Gegenstände mit Zaubergewährungen. Für eigenständige Gegenstandsdaten prüft `Value.Check(ItemDataSchema, data)` aus `typebox/value` dieselbe Form ohne Metadaten.

**K10 · Verweise** · `extractReferences` erhält den geprüften Eintrag oder die geprüften Gegenstandsdaten. Jeder Verweis enthält `targetId`, `expectedType` und `relationship`. Der Verbraucher prüft Verfügbarkeit und Zieltyp. Eine Vorlagen-ID bleibt außerhalb der fachlichen Daten gemäß [Q205](specs/compendium/sources.md). Das Backend verwendet den Paketexport bisher nur in der Importprobe. Der ESLint-Alias im Frontend dient ausschließlich der Prüfung verbotener Zugriffe.

**W03** · Die [Browserfälle](frontend/e2e/w03/) und der [OpenAPI-Vertrag](specs/w03/openapi.json) dokumentieren den alten Stand. Die App-Fälle sind von der Testsuche ausgenommen. Die übrigen Q9b-Prüfungen für Migrationen, Persistenz und den neuen Vertrag sowie Q10 für Browser, Backend und PostgreSQL stehen noch aus. Der vollständige Leseweg folgt mit LA1.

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
